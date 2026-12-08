/**
 * @fileoverview SilaPrecast & EcoSlabs WhatsApp AI Sales Closer & Automatic Quote Engine.
 *
 * Understands all SilaPrecast & EcoSlabs products, live Firestore pricing,
 * Kenyan English / Swahili inquiries, extracts slab measurements (rooms or m²),
 * automatically creates & saves official Projects + Quotes in Firebase,
 * builds a non-overlapping PDF quote, and alerts Simon via Resend email.
 *
 * SECURITY: Never exposes Promax factory buy rates, internal profit margins, or VAT to clients.
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  getDoc,
  collection,
  addDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { DEFAULTS, calculateProjectTotals, type Room } from './calculator';
import { calculatePerSqmPricing } from './per-sqm-pricing';
import { generateQuotePdfDetails, type QuoteCalculationResult } from './pdf-generator';
import { buildLeadAlertEmail } from './email-templates';

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
  authDomain: 'si-latech.firebaseapp.com',
  projectId: 'si-latech',
};

function getServerDb() {
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  return getFirestore(app);
}

export interface WhatsAppChatTurn {
  direction: 'inbound' | 'outbound';
  sender: 'client' | 'ai' | 'admin' | 'phone';
  text: string;
  timestamp?: string;
}

export interface ThreadLeadContext {
  phone: string;
  clientName?: string;
  location?: string;
  beamType?: 'flat' | 'tbeam';
  leadSource?: string;
  pendingAreaSqm?: number;
  pendingRooms?: Array<{ name: string; length: number; width: number }>;
}

export interface SavedWhatsAppQuote {
  projectId: string;
  quoteId: string;
  invoiceNumber: string;
  beamType: 'flat' | 'tbeam';
  totalArea: number;
  totalBlocks: number;
  totalBeamsM: number;
  totalTonnage: number;
  grandTotal: number;
  pdfFilename: string;
  pdfUrl: string;
  pdfBuffer: Buffer;
}

export interface AiCloserOutput {
  intent:
    | 'GREETING'
    | 'PRODUCT_INFO'
    | 'PRICE_INQUIRY'
    | 'PROVIDE_MEASUREMENTS'
    | 'SHARE_HOUSE_PLAN'
    | 'BOOK_INSPECTION'
    | 'UNKNOWN';
  shouldReply: boolean;
  confidence: 'high' | 'medium' | 'low';
  skipReason?: string;
  hasPreviousConversation: boolean;
  replyText: string;
  extractedName?: string;
  extractedLocation?: string;
  extractedBeamType?: 'flat' | 'tbeam';
  extractedRooms?: Array<{ name: string; length: number; width: number }>;
  extractedAreaSqm?: number;
  bothSystemsComparison?: {
    areaSqm: number;
    flatSupplyPerSqm: number;
    flatSupplyTotal: number;
    flatCompletePerSqm: number;
    flatCompleteTotal: number;
    tbeamSupplyPerSqm: number;
    tbeamSupplyTotal: number;
    tbeamCompletePerSqm: number;
    tbeamCompleteTotal: number;
  };
  usedFallback?: boolean;
  savedQuote?: SavedWhatsAppQuote;
}

export async function loadLivePricingRates(): Promise<Record<string, number>> {
  const defaults: Record<string, number> = {
    beamFlatRate: 520,
    beamTbeamRate: 1200,
    blockFlatRate: 85,
    blockTbeamRate: 100,
    promaxTbeamBuyRate: 900,
    promaxFlatBuyRate: 500,
    cementRate: 800,
    sandRate: 3000,
    ballastRate: 3200,
    brcRate: 25000,
    propRate: 500,
    profitMarginPercentage: 15,
  };

  try {
    const db = getServerDb();
    const snap = await getDoc(doc(db, 'settings', 'pricing'));
    if (snap.exists()) {
      const data = snap.data() as Record<string, any>;
      for (const k of Object.keys(defaults)) {
        if (data[k] !== undefined && !Number.isNaN(Number(data[k]))) {
          defaults[k] = Number(data[k]);
        }
      }
    }
  } catch {
    // fall back cleanly to defaults
  }

  return defaults;
}

const KNOWN_KENYA_TOWNS = [
  'Ruiru', 'Kiambu', 'Thika', 'Juja', 'Kamulu', 'Ruai', 'Joska', 'Malaa', 'Utawala',
  'Nairobi', 'Kikuyu', 'Limuru', 'Karen', 'Ngong', 'Ongata Rongai', 'Rongai', 'Kitengela',
  'Syokimau', 'Athi River', 'Machakos', 'Nyeri', 'Karatina', 'Meru', 'Embu', 'Isiolo',
  'Nanyuki', 'Nyahururu', 'Nakuru', 'Naivasha', 'Muranga', "Murang'a", 'Kenol', 'Kirinyaga',
  'Kerugoya', 'Mombasa', 'Kilifi', 'Malindi', 'Kisumu', 'Eldoret', 'Kakamega', 'Kisii',
];

function regexFallbackAnalyze(
  message: string,
  history: WhatsAppChatTurn[],
  context: ThreadLeadContext,
  rates: Record<string, number>
): {
  intent: AiCloserOutput['intent'];
  shouldReply: boolean;
  confidence: 'high' | 'medium' | 'low';
  skipReason?: string;
  extractedName?: string;
  extractedLocation?: string;
  extractedBeamType?: 'flat' | 'tbeam';
  extractedRooms?: Array<{ name: string; length: number; width: number }>;
  extractedAreaSqm?: number;
  replyText: string;
} {
  const lower = message.trim().toLowerCase();
  const hasPreviousConversation = history.length > 0;
  const perSqm = calculatePerSqmPricing(rates);

  // Rule 2: Leave voice notes, pure acknowledgements in an ongoing chat, or unclear non-construction messages alone
  if (/^\[client sent a voice note\]/i.test(message.trim())) {
    return {
      intent: 'UNKNOWN',
      shouldReply: false,
      confidence: 'low',
      skipReason: 'Client sent a voice note — left for human review instead of guessing.',
      replyText: '',
    };
  }

  if (
    hasPreviousConversation &&
    /^(ok|okay|k|sawa|sawa sawa|asante|thanks|thank you|noted|poa|alright|cool|sure|yes|no|👍|🙏|👌|\.+)$/i.test(
      lower
    )
  ) {
    return {
      intent: 'UNKNOWN',
      shouldReply: false,
      confidence: 'low',
      skipReason: 'Short acknowledgement in an existing conversation — left silent to avoid generic chatter.',
      replyText: '',
    };
  }

  // Detect beam type preference
  let extractedBeamType: 'flat' | 'tbeam' | undefined;
  if (/\bt[\s-]?beam|\bzero\s*formwork|\binverted\s*t/i.test(lower)) {
    extractedBeamType = 'tbeam';
  } else if (/\bflat\s*beam|\bflat\b/i.test(lower)) {
    extractedBeamType = 'flat';
  }

  // Detect Kenyan town (also parse structured "Site Location: ..." line, ignoring generic "Kenya")
  let extractedLocation: string | undefined;
  const locLineMatch = message.match(/site\s*location\s*[:=-][ \t]*([^\r\n]+)/i);
  if (locLineMatch?.[1]) {
    const locCandidate = locLineMatch[1].trim();
    if (locCandidate && !/^kenya$/i.test(locCandidate)) {
      extractedLocation = locCandidate;
    }
  }
  if (!extractedLocation) {
    for (const town of KNOWN_KENYA_TOWNS) {
      if (new RegExp(`\\b${town.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(message)) {
        extractedLocation = town;
        break;
      }
    }
  }

  // Detect name (structured "Client Name: ..." first, then natural phrasing — horizontal spaces only so newlines never bleed!)
  let extractedName: string | undefined;
  const formNameMatch = message.match(/client\s*name\s*[:=-][ \t]*([A-Za-z][A-Za-z.'-]*(?:[ \t]+[A-Za-z][A-Za-z.'-]*){0,2})/i);
  if (formNameMatch?.[1]) {
    extractedName = formNameMatch[1].trim();
  } else {
    const nameMatch = message.match(
      /(?:my name is|i am|i'm|this is|name\s*[:=-])[ \t]+([A-Za-z][a-z]+(?:[ \t]+[A-Za-z][a-z]+)?)/i
    );
    if (nameMatch?.[1]) {
      const candidate = nameMatch[1].trim();
      if (!/building|looking|asking|interested|calling|from|in|phone|number|site/i.test(candidate)) {
        extractedName = candidate;
      }
    }
  }

  // Detect room dimensions: e.g. "4x5", "4.5m by 3.2m", "12ft x 15ft"
  const roomMatches = Array.from(
    message.matchAll(
      /(\d+(?:\.\d+)?)\s*(m|meters|metres|ft|feet|')?\s*(?:x|×|by|\*)\s*(\d+(?:\.\d+)?)\s*(m|meters|metres|ft|feet|')?/gi
    )
  );
  const extractedRooms: Array<{ name: string; length: number; width: number }> = [];
  roomMatches.forEach((m, idx) => {
    let a = parseFloat(m[1]);
    let b = parseFloat(m[3]);
    const isFeet = /ft|feet|'/i.test(m[2] || '') || /ft|feet|'/i.test(m[4] || '');
    if (isFeet) {
      a = Number((a * 0.3048).toFixed(2));
      b = Number((b * 0.3048).toFixed(2));
    }
    if (a >= 0.5 && a <= 40 && b >= 0.5 && b <= 40) {
      extractedRooms.push({ name: `Room ${idx + 1}`, length: a, width: b });
    }
  });

  // Detect total area in m² / sqm / sqft
  let extractedAreaSqm: number | undefined;
  if (extractedRooms.length === 0) {
    const areaMatch = message.match(
      /(\d+(?:\.\d+)?)\s*(sqm|sq\.?\s*m|m2|m²|square\s*met(?:er|re)s?|sqft|sq\.?\s*ft|square\s*feet)/i
    );
    if (areaMatch) {
      let area = parseFloat(areaMatch[1]);
      if (/ft|feet/i.test(areaMatch[2])) {
        area = Number((area * 0.092903).toFixed(2));
      }
      if (area >= 5 && area <= 10000) {
        extractedAreaSqm = area;
      }
    }
  }

  if (extractedRooms.length > 0 || extractedAreaSqm) {
    return {
      intent: 'PROVIDE_MEASUREMENTS',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      extractedRooms: extractedRooms.length > 0 ? extractedRooms : undefined,
      extractedAreaSqm,
      replyText: 'Thank you! I have prepared your official SilaPrecast & EcoSlabs quotation below.',
    };
  }

  // Rule 3: Client shared a house plan / floor plan / BoQ photo or PDF
  if (
    /^\[client sent a (photo\/plan|document)/i.test(message.trim()) ||
    /\b(house\s*plan|floor\s*plan|ramani|boq|bq|blueprint|drawing|architectural)\b/i.test(lower)
  ) {
    return {
      intent: 'SHARE_HOUSE_PLAN',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Thank you${extractedName || context.clientName ? ` ${extractedName || context.clientName}` : ''}! We have received your house plan / enquiry. 📐\n\n` +
        `Our technical team will review the beam spans and bearing walls accurately. If you already know the *total house area in square metres (e.g. 120 sqm)* and your *site town*, share them here and I will send your instant *Flat Beam vs. Prestressed T-Beam* estimate + official PDF right away!`,
    };
  }

  const flatSupply = Math.round(perSqm.flat.clientQuoteSupplyPerSqm).toLocaleString('en-KE');
  const flatComplete = Math.round(perSqm.flat.clientCompleteSlabPerSqm).toLocaleString('en-KE');
  const tbeamSupply = Math.round(perSqm.tbeam.clientQuoteSupplyPerSqm).toLocaleString('en-KE');
  const tbeamComplete = Math.round(perSqm.tbeam.clientCompleteSlabPerSqm).toLocaleString('en-KE');

  // Structured Site Inspection & Quotation Request (e.g. from silaprecast.co.ke website form)
  if (/site\s*inspection\s*&\s*quotation\s*request|schedule\s+an\s+engineer\s+site\s+inspection/i.test(lower)) {
    const greetName = extractedName || context.clientName;
    const locNote = extractedLocation
      ? `in *${extractedLocation}*`
      : `— which *town / area* is your site located in?`;
    return {
      intent: 'BOOK_INSPECTION',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Hi${greetName ? ` ${greetName}` : ''}! Thank you for your *Site Inspection & Quotation Request* with *SilaPrecast & EcoSlabs* 🏗️\n\n` +
        `Our technical team has noted your request ${locNote}\n\n` +
        `To prepare your exact quotation before our engineer visits, please share:\n` +
        `1️⃣ Your *house plan (photo/PDF)* OR *total slab area in m²* (e.g. *120 sqm*)\n` +
        `2️⃣ Which system you are considering: *Flat Precast Beams* (~KES ${flatSupply}/m², best for spans up to 4m) or *Prestressed T-Beams* (~KES ${tbeamSupply}/m², zero formwork for spans up to 6.5m+)\n` +
        (!extractedLocation ? `3️⃣ Your *exact site town* & preferred inspection day` : `3️⃣ Your preferred day for the site inspection`),
    };
  }

  // Rule 6: Deep Kenyan construction & SilaPrecast system terminology (no generic answers)
  if (/\b(koroga|topping|screed|brc|a142|chuma|ring\s*beam|bearing|starter\s*bar|props?|trappers?|soffit|plaster|span|c50|bs\s*8110|structural|load|weight|tonnage)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Here are the exact *SilaPrecast & EcoSlabs* technical system specs (BS 8110):\n\n` +
        `• *Prestressed T-Beams (150mm, C50/60):* Zero formwork, zero trappers, zero deck props; self-supporting up to *6.5m+ spans*; requires 100–150mm wall/ring-beam bearing.\n` +
        `• *Flat Precast Beams (150mm):* Light temporary propping only (no trappers, ~70% fewer props); ideal up to *4.0m spans* with a smooth level soffit ready for direct plaster.\n` +
        `• *Hollow Infill Blocks:* 120mm (Flat) / 150mm (T-Beam) at ~7.5 blocks/m² for sound & heat insulation and lower dead weight.\n` +
        `• *Composite Topping (Koroga):* 50mm structural concrete (1:2:4 mix) + *BRC Mesh A142* cast monolithically over beams & blocks.\n\n` +
        `Please share your *house plan* (photo/PDF) or *total square metres (m²)* so I can calculate both *Flat Beam* & *T-Beam* costs for your site!`,
    };
  }

  if (/\bcabro|paving|wall\s*panel|perimeter|fenc|turnkey|hollow\s*block|precast|beam|slab|ecoslab/i.test(lower) && !/\bprice|cost|how much|bei|ngapi|quote|quotation|rate|sqm|square/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `*SilaPrecast & EcoSlabs* supplies BS-standard precast systems directly from our Ruiru yard:\n\n` +
        `• *Prestressed T-Beams & 150mm Hollow Blocks* — Zero formwork, spans up to 6.5m+\n` +
        `• *Flat Precast Beams & 120mm Hollow Blocks* — No trappers, fewer props, level soffit\n` +
        `• *Turnkey EcoSlab Supply* — Beams, Blocks, BRC Mesh A142, Cement, Sand & Ballast\n` +
        `• *Concrete Cabros* (60mm/80mm, 35–50 MPa) & *Precast Wall Panels*\n\n` +
        `Please share your *house plan* (photo/PDF) or your *house square metres (e.g. 120 sqm)* + town and I will calculate both *Flat Beam* and *T-Beam* prices immediately! 🏗️`,
    };
  }

  if (/\bdeposit|payment|pay|terms|delivery|transport|lorry|truck|days|how long|duration/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Here is how ordering & delivery works at *SilaPrecast & EcoSlabs*:\n\n` +
        `• *Payment Terms:* 50% deposit to start casting/allocation, 50% balance prior to dispatch.\n` +
        `• *Installation Speed:* Typical residential slabs are laid in *1–2 days* (no 28-day formwork delay).\n` +
        `• *Delivery:* Dispatched from our Ruiru yard nationwide; transport is based on exact slab tonnage & town.\n\n` +
        `Share your *house plan* or *total house square metres (m²)* + *town* so I can give you both *Flat Beam* & *T-Beam* totals and tonnage right now!`,
    };
  }

  if (/\bdifference|compare|better|t-?beam.*flat|flat.*t-?beam|solid\s*slab|strong|strength/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Both systems save up to *30%–40%* vs. conventional solid slabs and meet *BS 8110* standards:\n\n` +
        `• *Flat Precast Beams* (~KES ${flatSupply}/m² supply · ~KES ${flatComplete}/m² complete): Best budget option! Light propping only (no trappers), spans up to 4.0m, smooth ceiling ready for direct plaster.\n` +
        `• *Prestressed T-Beams* (~KES ${tbeamSupply}/m² supply · ~KES ${tbeamComplete}/m² complete): *ZERO formwork & zero deck props*, spans up to 6.5m+, fastest installation & superior soundproofing.\n\n` +
        `Send your *house plan* or *house square metres (m²)* and I will multiply both rates live and send your official PDF quote!`,
    };
  }

  if (/\bprice|cost|how much|bei|ngapi|quote|quotation|rate|sqm|square|gharama|budget/i.test(lower)) {
    return {
      intent: 'PRICE_INQUIRY',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `${hasPreviousConversation ? 'Here are our latest live per-m² rates' : `Hi${extractedName || context.clientName ? ` ${extractedName || context.clientName}` : ''}! Here are our latest *SilaPrecast & EcoSlabs* live rates`} (save up to 40% vs. solid concrete slabs):\n\n` +
        `1️⃣ *Flat Precast Beams* (No trappers · Fewer props · Level ceiling):\n` +
        `• Beams & Blocks supply: *~KES ${flatSupply}/m²* (Beams KES ${rates.beamFlatRate}/m · Blocks KES ${rates.blockFlatRate})\n` +
        `• Complete slab est.: ~KES ${flatComplete}/m²\n\n` +
        `2️⃣ *Prestressed T-Beams* (ZERO formwork · Spans up to 6.5m+):\n` +
        `• Beams & Blocks supply: *~KES ${tbeamSupply}/m²* (Beams KES ${rates.beamTbeamRate}/m · Blocks KES ${rates.blockTbeamRate})\n` +
        `• Complete slab est.: ~KES ${tbeamComplete}/m²\n\n` +
        `📐 Please share your *house plan* (photo/PDF) OR your *house square metres (e.g. 120 sqm)* + town so I can calculate *both Flat Beam & T-Beam* totals and prepare your official PDF quote!`,
    };
  }

  if (/\binspect|visit|site|engineer|fundi|location|where|office|ruiru/i.test(lower)) {
    return {
      intent: 'BOOK_INSPECTION',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Our factory yard & office is in *Ruiru, behind Rubis Petrol Station*, delivering across Kiambu, Nairobi, Kangundo Rd, Thika, Nyeri, Meru, Embu, Isiolo, Nakuru & nationwide.\n\n` +
        `We also arrange site measurements & technical supervision! Please share your *house plan* (or *total m²*) and *site town* so I can prepare your free Flat Beam & T-Beam quotation right away.`,
    };
  }

  // Rule 7 + Rule 2: Only send welcome greeting on a brand-new conversation; if there's already a conversation OR we don't clearly understand, leave it alone!
  if (
    !hasPreviousConversation &&
    /\b(hi|hello|hey|habari|mambo|niaje|sasa|good\s*(morning|afternoon|evening)|saw your|slab ad|interested)\b/i.test(
      lower
    )
  ) {
    return {
      intent: 'GREETING',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Welcome to *SilaPrecast & EcoSlabs* 🏗️ — Kenya's BS-standard precast beam & block slab specialists (save up to 40% vs. solid concrete slabs!).\n\n` +
        `We supply:\n` +
        `• *Prestressed T-Beams* (~KES ${tbeamSupply}/m²) — Zero formwork, spans up to 6.5m+\n` +
        `• *Flat Precast Beams* (~KES ${flatSupply}/m²) — No trappers, fewer props, level ceiling\n` +
        `• *Hollow Blocks, BRC Mesh A142, Cabros & Precast Wall Panels*\n\n` +
        `📐 To get an instant quote for *both Flat Beam & T-Beam*, please share your *house plan* (photo/PDF) or your *house square metres (e.g. 120 sqm)* and town!`,
    };
  }

  // Rule 2: Did NOT clearly understand the request -> LEAVE IT LIKE THAT (do not send generic text!)
  return {
    intent: 'UNKNOWN',
    shouldReply: false,
    confidence: 'low',
    skipReason: hasPreviousConversation
      ? 'Follow-up message requires human judgement — left silent for Simon to reply.'
      : 'Message intent is unclear or outside standard precast quoting — left silent instead of sending generic reply.',
    extractedName,
    extractedLocation,
    extractedBeamType,
    replyText: '',
  };
}

async function callGeminiCloser(
  message: string,
  history: WhatsAppChatTurn[],
  context: ThreadLeadContext,
  rates: Record<string, number>
): Promise<{
  intent: AiCloserOutput['intent'];
  shouldReply: boolean;
  confidence: 'high' | 'medium' | 'low';
  skipReason?: string;
  extractedName?: string;
  extractedLocation?: string;
  extractedBeamType?: 'flat' | 'tbeam';
  extractedRooms?: Array<{ name: string; length: number; width: number }>;
  extractedAreaSqm?: number;
  replyText: string;
} | null> {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY || '').trim();
  if (!apiKey) return null;

  const perSqm = calculatePerSqmPricing(rates);
  const flatSupply = Math.round(perSqm.flat.clientQuoteSupplyPerSqm);
  const flatComplete = Math.round(perSqm.flat.clientCompleteSlabPerSqm);
  const tbeamSupply = Math.round(perSqm.tbeam.clientQuoteSupplyPerSqm);
  const tbeamComplete = Math.round(perSqm.tbeam.clientCompleteSlabPerSqm);
  const hasPreviousConversation = history.length > 0;

  const recentHistoryText = history
    .slice(-14)
    .map((h) => `${h.direction === 'inbound' ? 'CLIENT' : h.sender === 'phone' ? 'SIMON (PHONE)' : 'SILAPRECAST'}: ${h.text}`)
    .join('\n');

  const systemPrompt = `You are the senior Kenyan structural sales & quoting specialist for **SilaPrecast & EcoSlabs** on WhatsApp.
Speak naturally, concisely, and accurately like a real Kenyan precast concrete engineer/advisor (fluent in English, Swahili, Sheng, and Kenyan site language).

LIVE SYSTEM PRICING (ALWAYS PULLED FROM FIRESTORE settings/pricing — SINGLE BEAMS ONLY):
1. Prestressed Inverted T-Beams (150mm, C50/60, BS 8110):
   - Unit Rate: KES ${rates.beamTbeamRate}/linear metre | 150mm T-Beam Hollow Block: KES ${rates.blockTbeamRate}/pc (~7.5 blocks/m²)
   - Precast Supply (Beams + Blocks, single beams): ~KES ${tbeamSupply.toLocaleString()}/m²
   - Complete Installed Slab Estimate (incl. 50mm koroga topping, BRC A142 & labour): ~KES ${tbeamComplete.toLocaleString()}/m²
   - Technical Specs: ZERO formwork, zero trappers, zero deck props; spans up to 6.5m+; 100–150mm wall/ring-beam bearing; superior sound & vibration insulation.
2. Prestressed Flat Precast Beams (150mm):
   - Unit Rate: KES ${rates.beamFlatRate}/linear metre | 120mm Flat Hollow Block: KES ${rates.blockFlatRate}/pc (~7.5 blocks/m²)
   - Precast Supply (Beams + Blocks, single beams): ~KES ${flatSupply.toLocaleString()}/m²
   - Complete Installed Slab Estimate (incl. 50mm koroga topping, BRC A142, light props & labour): ~KES ${flatComplete.toLocaleString()}/m²
   - Technical Specs: Light temporary propping only (NO trappers, ~70% fewer props than solid slabs); spans up to 4.0m; smooth level soffit ready for direct plastering.
3. Composite Slab Assembly & Other Products:
   - 50mm structural concrete topping (koroga, 1:2:4 mix — cement, river sand, ballast) + BRC Mesh A142 cast monolithically over beams & blocks.
   - Turnkey EcoSlab Packages, Concrete Cabros (60mm/80mm, 35–50 MPa), Precast Wall Panels (100–150mm).
4. Company & Commercial Terms:
   - Factory Yard & Office: Ruiru, behind Rubis Petrol Station, Kiambu (nationwide delivery; transport based on tonnage & town).
   - Phone/WhatsApp: +254 185 218 251 | Website Calculator: https://silaprecast.co.ke
   - Savings: Up to 30%–40% cheaper than solid concrete slabs (~KES 6,350/m²), installed in 1–2 days.
   - Payment Terms: 50% deposit to begin casting/allocation, 50% balance prior to dispatch.

NON-NEGOTIABLE ARCHITECTURE RULES:
1. CHECK CONVERSATION HISTORY FIRST: Has previous conversation = ${hasPreviousConversation ? 'YES — DO NOT repeat generic welcome greetings; continue naturally from prior messages!' : 'NO (brand new conversation)'}.
2. REPLY ONLY IF YOU TRULY UNDERSTAND: If the message is ambiguous, personal, a voice note, a short acknowledgement ("ok", "sawa", "asante", "thanks") in an ongoing chat, a payment/delivery dispute, or outside clear SilaPrecast product/quoting scope, set "shouldReply": false, "confidence": "low", "replyText": "", and explain why in "skipReason". NEVER send generic filler!
3. ALWAYS ASK FOR THE HOUSE PLAN: When quoting or answering inquiries without measurements yet, ask the customer to share their **house plan (photo/PDF)** OR their **total house square metres (m²)** so we can calculate **BOTH Flat Precast Beam and Prestressed T-Beam** totals using our live rates.
4. USE SPECIFIC CONSTRUCTION LANGUAGE: Understand Kenyan site terms (koroga, chuma, BRC A142, ring beam, bearing, trappers, props, soffit, plaster, span, lintel, ramani/plan, BoQ/BQ, fundi) and give specific SilaPrecast component answers — zero generic fluff.
5. NEVER mention internal factory buy rates, Promax wholesale rates, profit margins %, or internal VAT deductions.
6. EXTRACT MEASUREMENTS ACCURATELY: Convert feet to metres (1 ft = 0.3048 m, 1 sq ft = 0.092903 m²) and extract rooms or total m² into JSON so our backend multiplies live per-m² prices for BOTH Flat Beam & T-Beam and saves the official Project + Quote PDF.

KNOWN LEAD DETAILS:
- Name: ${context.clientName || 'Unknown'}
- Location: ${context.location || 'Unknown'}
- Preferred System: ${context.beamType || 'Not chosen yet'}

PREVIOUS CONVERSATION HISTORY:
${recentHistoryText || '(None — first message)'}

LATEST CLIENT MESSAGE:
"${message}"

Return ONLY valid JSON (no markdown fences):
{
  "intent": "GREETING" | "PRODUCT_INFO" | "PRICE_INQUIRY" | "PROVIDE_MEASUREMENTS" | "SHARE_HOUSE_PLAN" | "BOOK_INSPECTION" | "UNKNOWN",
  "shouldReply": true or false,
  "confidence": "high" | "medium" | "low",
  "skipReason": string or null,
  "extractedName": string or null,
  "extractedLocation": string or null,
  "extractedBeamType": "flat" | "tbeam" | null,
  "extractedRooms": [{"name": "Room 1", "length": number_in_meters, "width": number_in_meters}] or null,
  "extractedAreaSqm": number_in_sqm or null,
  "replyText": "Your crisp, domain-specific WhatsApp reply (or empty string if shouldReply is false)"
}`;

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: systemPrompt }] }],
            generationConfig: {
              temperature: 0.3,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!res.ok) continue;
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = JSON.parse(cleaned);

      if (parsed && typeof parsed.shouldReply === 'boolean') {
        const rooms = Array.isArray(parsed.extractedRooms)
          ? parsed.extractedRooms
              .map((r: any, idx: number) => ({
                name: String(r?.name || `Room ${idx + 1}`),
                length: Number(r?.length || 0),
                width: Number(r?.width || 0),
              }))
              .filter((r: any) => r.length >= 0.5 && r.length <= 50 && r.width >= 0.5 && r.width <= 50)
          : undefined;

        const area =
          parsed.extractedAreaSqm && Number(parsed.extractedAreaSqm) >= 5
            ? Number(parsed.extractedAreaSqm)
            : undefined;

        const shouldReply =
          parsed.shouldReply &&
          parsed.confidence !== 'low' &&
          (Boolean(parsed.replyText?.trim()) || Boolean(rooms?.length) || Boolean(area));

        return {
          intent: parsed.intent || (rooms?.length || area ? 'PROVIDE_MEASUREMENTS' : 'UNKNOWN'),
          shouldReply,
          confidence:
            parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'low'
              ? parsed.confidence
              : shouldReply
              ? 'medium'
              : 'low',
          skipReason: parsed.skipReason ? String(parsed.skipReason).trim() : undefined,
          extractedName: parsed.extractedName ? String(parsed.extractedName).trim() : undefined,
          extractedLocation: parsed.extractedLocation
            ? String(parsed.extractedLocation).trim()
            : undefined,
          extractedBeamType:
            parsed.extractedBeamType === 'tbeam' || parsed.extractedBeamType === 'flat'
              ? parsed.extractedBeamType
              : undefined,
          extractedRooms: rooms && rooms.length > 0 ? rooms : undefined,
          extractedAreaSqm: area,
          replyText: shouldReply ? String(parsed.replyText || '').trim() : '',
        };
      }
    } catch {
      continue;
    }
  }

  return null;
}

async function sendQuoteEmailAlertSilently(args: {
  clientName: string;
  phone: string;
  location?: string;
  beamType: 'flat' | 'tbeam';
  slabArea: number;
  totalBlocks: number;
  totalBeamsM: number;
  grandTotal: number;
  invoiceNumber: string;
  leadSource?: string;
}) {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (!resendKey) return;

  try {
    const db = getServerDb();
    let toList = ['simonmaina4927@gmail.com'];
    try {
      const emailSnap = await getDoc(doc(db, 'settings', 'email'));
      if (emailSnap.exists() && emailSnap.data()?.salesAlertEmail) {
        const parsed = String(emailSnap.data()?.salesAlertEmail)
          .split(',')
          .map((s) => s.trim())
          .filter((s) => s.includes('@'));
        if (parsed.length > 0) toList = parsed;
      }
    } catch {
      // keep fallback
    }

    const built = buildLeadAlertEmail({
      kind: 'quote',
      clientName: args.clientName,
      clientPhone: args.phone,
      location: args.location || 'Via WhatsApp AI',
      projectName: `WhatsApp Quote — ${args.clientName}`,
      beamSystem: args.beamType === 'tbeam' ? 'Prestressed T-Beam (Single Beams)' : 'Flat Precast Beam',
      slabArea: args.slabArea,
      totalBlocks: args.totalBlocks,
      totalBeamsM: args.totalBeamsM,
      estimatedTotalKes: args.grandTotal,
      invoiceNumber: args.invoiceNumber,
      leadSource:
        args.leadSource === 'meta_whatsapp_ad'
          ? 'Meta Click-to-WhatsApp Ad (Closed by WhatsApp AI)'
          : 'WhatsApp AI Closer',
      notes: 'Automatically calculated, saved to Projects & Quotes, and generated as PDF via WhatsApp AI.',
    });

    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'SilaPrecast & EcoSlabs <sales@silaprecast.co.ke>',
        to: toList,
        reply_to: 'sales@silaprecast.co.ke',
        subject: built.subject,
        html: built.html,
        text: built.text,
      }),
    });
  } catch {
    // non-fatal
  }
}

/**
 * Generates an official SilaPrecast & EcoSlabs Quote PDF, saves BOTH a Project and
 * a Quote record in Firestore so they appear immediately in /admin, and returns
 * the PDF buffer + download URL ready to send on WhatsApp.
 */
export async function createAndSaveWhatsAppQuote(args: {
  phone: string;
  clientName: string;
  location?: string;
  beamType: 'flat' | 'tbeam';
  rooms?: Array<{ name: string; length: number; width: number }>;
  areaSqm?: number;
  rates: Record<string, number>;
  isSimulation?: boolean;
  leadSource?: string;
}): Promise<SavedWhatsAppQuote> {
  const db = getServerDb();
  const isTBeam = args.beamType === 'tbeam';

  let calcRooms: Room[] = [];
  if (args.rooms && args.rooms.length > 0) {
    calcRooms = args.rooms.map((r, idx) => ({
      id: `wa-rm-${idx + 1}`,
      name: r.name || `Room ${idx + 1}`,
      length: Number(r.length),
      width: Number(r.width),
      beamType: args.beamType,
      singleBeamOnly: true,
    }));
  } else {
    const safeArea = Math.max(5, Number(args.areaSqm) || 50);
    const side = Number(Math.sqrt(safeArea).toFixed(4));
    calcRooms = [
      {
        id: 'wa-area-1',
        name: `Project Area (${safeArea} m²)`,
        length: side,
        width: side,
        beamType: args.beamType,
        singleBeamOnly: true,
      },
    ];
  }

  const invoiceNumber = `SILA-WA-${String(Date.now()).slice(-6)}`;
  const clientInfo = {
    clientName: args.clientName || 'WhatsApp Client',
    clientContact: args.phone,
    projectLocation: args.location || '',
    projectName: args.location
      ? `${args.clientName || 'WhatsApp Client'} — ${args.location}`
      : `WhatsApp Quote — ${args.clientName || args.phone}`,
    beamType: args.beamType,
    beamFlatRate: args.rates.beamFlatRate,
    beamTbeamRate: args.rates.beamTbeamRate,
    blockFlatRate: args.rates.blockFlatRate,
    blockTbeamRate: args.rates.blockTbeamRate,
    profitMarginPercentage: args.rates.profitMarginPercentage,
    singleBeamsOnly: true,
    invoiceNumber,
  };

  const pdfRes: QuoteCalculationResult = await generateQuotePdfDetails(clientInfo, calcRooms);

  const settingsPayload = {
    ...DEFAULTS,
    beamType: args.beamType,
    beamFlatRate: args.rates.beamFlatRate,
    beamTbeamRate: args.rates.beamTbeamRate,
    blockFlatRate: args.rates.blockFlatRate,
    blockTbeamRate: args.rates.blockTbeamRate,
    profitMode: 'percentage' as const,
    profitMarginPercentage: args.rates.profitMarginPercentage,
    singleBeamsOnly: true,
    forceSingleBeams: true,
  };

  const fullCalcTotals = calculateProjectTotals(calcRooms, settingsPayload);
  const cleanCalcTotals = JSON.parse(
    JSON.stringify({
      ...fullCalcTotals,
      totalArea: pdfRes.totals.totalArea,
      totalBlocks: pdfRes.totals.totalBlocks,
      totalActualBeamLength: pdfRes.totals.totalActualBeamLength,
      totalInvoiceBeamLength: pdfRes.totals.totalInvoiceBeamLength,
      beamsTonnage: pdfRes.totals.beamsTonnage,
      blocksTonnage: pdfRes.totals.blocksTonnage,
      totalTonnage: pdfRes.totals.totalTonnage,
      beamType: args.beamType,
      precastGrandTotal: Number(pdfRes.totals.grandTotal.toFixed(2)),
    })
  );

  // 1. Save Project automatically in Firestore (`projects`)
  const projDocRef = await addDoc(collection(db, 'projects'), {
    name: clientInfo.projectName,
    clientName: clientInfo.clientName,
    clientContact: args.phone,
    projectLocation: args.location || '',
    rooms: calcRooms,
    settings: settingsPayload,
    lintelLength: 0,
    buildingBlocks: [],
    displayUnit: 'm',
    costEstimationEnabled: true,
    pricingRates: args.rates,
    calculatedTotals: cleanCalcTotals,
    totals: {
      totalArea: pdfRes.totals.totalArea,
      totalBlocks: pdfRes.totals.totalBlocks,
      totalActualBeamLength: pdfRes.totals.totalActualBeamLength,
      totalInvoiceBeamLength: pdfRes.totals.totalInvoiceBeamLength,
      beamsTonnage: pdfRes.totals.beamsTonnage,
      blocksTonnage: pdfRes.totals.blocksTonnage,
      totalTonnage: pdfRes.totals.totalTonnage,
      beamType: args.beamType,
      beamPrice: pdfRes.totals.beamPricePerMeter,
      blockPrice: pdfRes.totals.blockPrice,
      totalProjectCost: Number(pdfRes.totals.grandTotal.toFixed(2)),
    },
    profit: Number((fullCalcTotals.totalProjectProfit || 0).toFixed(2)),
    status: 'pending',
    leadSource: args.isSimulation
      ? 'whatsapp_ai_simulator'
      : args.leadSource || 'whatsapp_ai',
    notes: `Auto-generated via WhatsApp AI Closer${args.leadSource === 'meta_whatsapp_ad' ? ' (from Meta Click-to-WhatsApp Ad)' : ''} (${isTBeam ? 'Prestressed T-Beam' : 'Flat Precast Beam'}, Single Beams Only). Ref: ${invoiceNumber}`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Save Official Quote automatically in Firestore (`quotes`)
  const quoteDocRef = await addDoc(collection(db, 'quotes'), {
    invoiceNumber,
    projectId: projDocRef.id,
    projectName: clientInfo.projectName,
    clientName: clientInfo.clientName,
    clientContact: args.phone,
    projectLocation: args.location || '',
    grandTotal: Number(pdfRes.totals.grandTotal.toFixed(2)),
    beamSystem: isTBeam ? 'T-BEAM (SINGLE BEAMS)' : 'FLAT BEAM',
    beamType: args.beamType,
    pricingRates: args.rates,
    profitMarginPercentage: args.rates.profitMarginPercentage,
    rooms: calcRooms,
    totals: {
      totalArea: pdfRes.totals.totalArea,
      totalBlocks: pdfRes.totals.totalBlocks,
      totalActualBeamLength: pdfRes.totals.totalActualBeamLength,
      totalInvoiceBeamLength: pdfRes.totals.totalInvoiceBeamLength,
      beamsTonnage: pdfRes.totals.beamsTonnage,
      blocksTonnage: pdfRes.totals.blocksTonnage,
      totalTonnage: pdfRes.totals.totalTonnage,
      beamType: args.beamType,
      beamPrice: pdfRes.totals.beamPricePerMeter,
      blockPrice: pdfRes.totals.blockPrice,
      totalProjectCost: Number(pdfRes.totals.grandTotal.toFixed(2)),
    },
    leadSource: args.isSimulation
      ? 'whatsapp_ai_simulator'
      : args.leadSource || 'whatsapp_ai',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const pdfUrl = `https://silaprecast.co.ke/api/whatsapp/quote-pdf?quoteId=${quoteDocRef.id}`;
  const safeClient = (args.clientName || 'Client').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 28);
  const pdfFilename = `SilaPrecast-Quote-${safeClient}-${invoiceNumber}.pdf`;

  await updateDoc(doc(db, 'quotes', quoteDocRef.id), {
    pdfUrl,
    pdfFilename,
  }).catch(() => {});

  if (!args.isSimulation) {
    sendQuoteEmailAlertSilently({
      clientName: clientInfo.clientName,
      phone: args.phone,
      location: args.location,
      beamType: args.beamType,
      slabArea: pdfRes.totals.totalArea,
      totalBlocks: pdfRes.totals.totalBlocks,
      totalBeamsM: pdfRes.totals.totalInvoiceBeamLength,
      grandTotal: pdfRes.totals.grandTotal,
      invoiceNumber,
      leadSource: args.leadSource,
    }).catch(() => {});
  }

  return {
    projectId: projDocRef.id,
    quoteId: quoteDocRef.id,
    invoiceNumber,
    beamType: args.beamType,
    totalArea: pdfRes.totals.totalArea,
    totalBlocks: pdfRes.totals.totalBlocks,
    totalBeamsM: pdfRes.totals.totalInvoiceBeamLength,
    totalTonnage: pdfRes.totals.totalTonnage,
    grandTotal: Number(pdfRes.totals.grandTotal.toFixed(2)),
    pdfFilename,
    pdfUrl,
    pdfBuffer: pdfRes.buffer,
  };
}

/**
 * Full AI Closer turn: understands products, answers questions, asks for measurements,
 * and once measurements are given, automatically saves Project + Quote & builds PDF!
 */
export async function runWhatsAppAiCloser(args: {
  message: string;
  history: WhatsAppChatTurn[];
  context: ThreadLeadContext;
  defaultBeamType?: 'flat' | 'tbeam';
  autoSaveQuote?: boolean;
  isSimulation?: boolean;
}): Promise<AiCloserOutput> {
  const rates = await loadLivePricingRates();
  const perSqm = calculatePerSqmPricing(rates);
  const hasPreviousConversation = args.history.length > 0;

  // 1. Run Gemini structured sales closer (with automatic deterministic fallback)
  let analysis = await callGeminiCloser(args.message, args.history, args.context, rates);
  let usedFallback = false;

  if (!analysis) {
    usedFallback = true;
    analysis = regexFallbackAnalyze(args.message, args.history, args.context, rates);
  }

  const finalName = analysis.extractedName || args.context.clientName || 'Valued Client';
  const finalLocation = analysis.extractedLocation || args.context.location;
  const explicitBeamChoice: 'flat' | 'tbeam' | undefined =
    analysis.extractedBeamType || args.context.beamType;

  // Check measurements in current message OR remembered from previous turn when client now picks Flat vs T-Beam!
  const currentRooms =
    analysis.extractedRooms && analysis.extractedRooms.length > 0
      ? analysis.extractedRooms
      : undefined;
  const currentArea =
    analysis.extractedAreaSqm && analysis.extractedAreaSqm >= 5
      ? analysis.extractedAreaSqm
      : undefined;
  const hasCurrentMeasurements = Boolean(currentRooms || currentArea);

  const effectiveRooms = currentRooms || (explicitBeamChoice ? args.context.pendingRooms : undefined);
  const effectiveArea = currentArea || (explicitBeamChoice ? args.context.pendingAreaSqm : undefined);
  const hasMeasurementsToPrice = Boolean(effectiveRooms || effectiveArea);

  let savedQuote: SavedWhatsAppQuote | undefined;
  let bothSystemsComparison: AiCloserOutput['bothSystemsComparison'];
  let finalReply = analysis.replyText;

  if (hasMeasurementsToPrice) {
    const areaSqm =
      effectiveRooms && effectiveRooms.length > 0
        ? effectiveRooms.reduce((sum, r) => sum + Number(r.length) * Number(r.width), 0)
        : Number(effectiveArea || 0);

    const flatSupplyPerSqm = Math.round(perSqm.flat.clientQuoteSupplyPerSqm);
    const flatCompletePerSqm = Math.round(perSqm.flat.clientCompleteSlabPerSqm);
    const tbeamSupplyPerSqm = Math.round(perSqm.tbeam.clientQuoteSupplyPerSqm);
    const tbeamCompletePerSqm = Math.round(perSqm.tbeam.clientCompleteSlabPerSqm);

    bothSystemsComparison = {
      areaSqm: Number(areaSqm.toFixed(2)),
      flatSupplyPerSqm,
      flatSupplyTotal: Math.round(areaSqm * flatSupplyPerSqm),
      flatCompletePerSqm,
      flatCompleteTotal: Math.round(areaSqm * flatCompletePerSqm),
      tbeamSupplyPerSqm,
      tbeamSupplyTotal: Math.round(areaSqm * tbeamSupplyPerSqm),
      tbeamCompletePerSqm,
      tbeamCompleteTotal: Math.round(areaSqm * tbeamCompletePerSqm),
    };

    // CASE A: Client gave measurements WITHOUT choosing Flat Beam or T-Beam yet -> show BOTH live totals and ASK which system they want before generating PDF!
    if (!explicitBeamChoice) {
      finalReply =
        `Thank you${finalName !== 'Valued Client' ? `, ${finalName}` : ''}! Here is your live *SilaPrecast & EcoSlabs* estimate for *${areaSqm.toFixed(1)} m²*${finalLocation ? ` (${finalLocation})` : ''}: 🏗️\n\n` +
        `1️⃣ *Flat Precast Beams* (Budget-friendly · No trappers · Spans up to 4.0m · Level ceiling):\n` +
        `• Beams & Blocks supply (~KES ${flatSupplyPerSqm.toLocaleString()}/m²): *~KES ${bothSystemsComparison.flatSupplyTotal.toLocaleString()}*\n` +
        `• Complete slab est. (~KES ${flatCompletePerSqm.toLocaleString()}/m²): ~KES ${bothSystemsComparison.flatCompleteTotal.toLocaleString()}\n\n` +
        `2️⃣ *Prestressed T-Beams* (ZERO formwork · Zero props · Spans up to 6.5m+):\n` +
        `• Beams & Blocks supply (~KES ${tbeamSupplyPerSqm.toLocaleString()}/m²): *~KES ${bothSystemsComparison.tbeamSupplyTotal.toLocaleString()}*\n` +
        `• Complete slab est. (~KES ${tbeamCompletePerSqm.toLocaleString()}/m²): ~KES ${bothSystemsComparison.tbeamCompleteTotal.toLocaleString()}\n\n` +
        `Which system would you like me to prepare your *official PDF quotation* for — *Flat Precast Beams* or *Prestressed T-Beams*?` +
        `${!finalLocation ? ' Also let me know your *site town*.' : ''}\n` +
        `📐 You can also send your *house plan (photo/PDF)* so our engineers verify exact room spans!`;
    } else {
      // CASE B: Client explicitly chose Flat Beam OR T-Beam -> save Project + Quote & send the exact matching Official PDF!
      if (args.autoSaveQuote !== false) {
        savedQuote = await createAndSaveWhatsAppQuote({
          phone: args.context.phone,
          clientName: finalName,
          location: finalLocation,
          beamType: explicitBeamChoice,
          rooms: effectiveRooms,
          areaSqm: effectiveArea,
          rates,
          isSimulation: args.isSimulation,
          leadSource: args.context.leadSource,
        });
      }

      const displayArea = savedQuote ? savedQuote.totalArea : areaSqm;
      const chosenLabel =
        explicitBeamChoice === 'tbeam'
          ? 'Prestressed T-Beams (Zero Formwork)'
          : 'Flat Precast Beams (No Trappers · Fewer Props)';
      const exactTotalFormatted = savedQuote
        ? savedQuote.grandTotal.toLocaleString('en-KE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })
        : Math.round(
            displayArea *
              (explicitBeamChoice === 'tbeam' ? tbeamSupplyPerSqm : flatSupplyPerSqm)
          ).toLocaleString('en-KE');
      const otherLabel =
        explicitBeamChoice === 'tbeam' ? 'Flat Precast Beams' : 'Prestressed T-Beams';
      const otherSupplyEst = Math.round(
        displayArea * (explicitBeamChoice === 'tbeam' ? flatSupplyPerSqm : tbeamSupplyPerSqm)
      );

      finalReply =
        `Here is your official *SilaPrecast & EcoSlabs* quotation${finalName !== 'Valued Client' ? `, ${finalName}` : ''}! 🏗️\n\n` +
        (savedQuote ? `• *Ref:* ${savedQuote.invoiceNumber}\n` : '') +
        `• *Selected System:* ${chosenLabel}\n` +
        `• *Slab Area:* ${displayArea.toFixed(1)} m²${finalLocation ? ` (${finalLocation})` : ''}\n` +
        (savedQuote
          ? `• *Precast Beams:* ${savedQuote.totalBeamsM.toFixed(1)} m\n` +
            `• *Hollow Blocks:* ${savedQuote.totalBlocks.toLocaleString()} pcs\n` +
            `• *Est. Tonnage:* ${savedQuote.totalTonnage.toFixed(2)} Tonnes\n`
          : '') +
        `• *Official Supply Total (Beams & Blocks):* *KES ${exactTotalFormatted}*\n` +
        `_(For comparison, ${otherLabel} supply for ${displayArea.toFixed(1)} m² is ~KES ${otherSupplyEst.toLocaleString()})_\n\n` +
        (savedQuote ? `📄 *Download Official Quote PDF:* ${savedQuote.pdfUrl}\n\n` : '') +
        `📐 Share your *house plan (photo/PDF)* whenever ready so our engineers confirm exact room spans & schedule your site visit!`;
    }
  }

  return {
    intent: hasCurrentMeasurements ? 'PROVIDE_MEASUREMENTS' : analysis.intent,
    shouldReply: hasMeasurementsToPrice ? true : analysis.shouldReply,
    confidence: hasMeasurementsToPrice ? 'high' : analysis.confidence,
    skipReason: hasMeasurementsToPrice ? undefined : analysis.skipReason,
    hasPreviousConversation,
    replyText: hasMeasurementsToPrice || analysis.shouldReply ? finalReply : '',
    extractedName: analysis.extractedName,
    extractedLocation: analysis.extractedLocation,
    extractedBeamType: analysis.extractedBeamType,
    extractedRooms: currentRooms,
    extractedAreaSqm: currentArea,
    bothSystemsComparison,
    usedFallback,
    savedQuote,
  };
}
