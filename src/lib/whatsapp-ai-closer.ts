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
    | 'BOOK_INSPECTION'
    | 'OTHER';
  replyText: string;
  extractedName?: string;
  extractedLocation?: string;
  extractedBeamType?: 'flat' | 'tbeam';
  extractedRooms?: Array<{ name: string; length: number; width: number }>;
  extractedAreaSqm?: number;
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
  context: ThreadLeadContext,
  rates: Record<string, number>
): {
  intent: AiCloserOutput['intent'];
  extractedName?: string;
  extractedLocation?: string;
  extractedBeamType?: 'flat' | 'tbeam';
  extractedRooms?: Array<{ name: string; length: number; width: number }>;
  extractedAreaSqm?: number;
  replyText: string;
} {
  const lower = message.toLowerCase();
  const perSqm = calculatePerSqmPricing(rates);

  // Detect beam type preference
  let extractedBeamType: 'flat' | 'tbeam' | undefined;
  if (/\bt[\s-]?beam|\bzero\s*formwork|\binverted\s*t/i.test(lower)) {
    extractedBeamType = 'tbeam';
  } else if (/\bflat\s*beam|\bflat\b/i.test(lower)) {
    extractedBeamType = 'flat';
  }

  // Detect Kenyan town
  let extractedLocation: string | undefined;
  for (const town of KNOWN_KENYA_TOWNS) {
    if (new RegExp(`\\b${town.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(message)) {
      extractedLocation = town;
      break;
    }
  }

  // Detect name ("my name is X", "I am X", "I'm X", "name: X")
  let extractedName: string | undefined;
  const nameMatch = message.match(
    /(?:my name is|i am|i'm|this is|name\s*[:=-])\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i
  );
  if (nameMatch?.[1]) {
    const candidate = nameMatch[1].trim();
    if (!/building|looking|asking|interested|calling|from|in/i.test(candidate)) {
      extractedName = candidate;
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
      extractedName,
      extractedLocation,
      extractedBeamType,
      extractedRooms: extractedRooms.length > 0 ? extractedRooms : undefined,
      extractedAreaSqm,
      replyText: 'Thank you! I have prepared your official SilaPrecast & EcoSlabs quotation below.',
    };
  }

  const flatSupply = Math.round(perSqm.flat.clientQuoteSupplyPerSqm).toLocaleString('en-KE');
  const flatComplete = Math.round(perSqm.flat.clientCompleteSlabPerSqm).toLocaleString('en-KE');
  const tbeamSupply = Math.round(perSqm.tbeam.clientQuoteSupplyPerSqm).toLocaleString('en-KE');
  const tbeamComplete = Math.round(perSqm.tbeam.clientCompleteSlabPerSqm).toLocaleString('en-KE');

  if (/\bcabro|paving|wall\s*panel|perimeter|fenc|turnkey|brc|hollow\s*block/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `*SilaPrecast & EcoSlabs* supplies a complete range of BS-standard precast concrete products:\n\n` +
        `• *Prestressed T-Beams & Hollow Blocks* — Zero formwork, spans up to 6.5m+\n` +
        `• *Flat Precast Beams & Blocks* — No trappers, fewer props, level ceiling\n` +
        `• *Turnkey EcoSlab Packages* — Beams, Blocks, BRC Mesh A142, Cement, Sand & Ballast\n` +
        `• *Heavy-Duty Concrete Cabros* (60mm/80mm, 35–50 MPa) & *Precast Wall Panels*\n\n` +
        `Share your *area (m²)* or *room dimensions (e.g. 4x5m, 3.5x4m)* and town to receive your *official PDF quote* immediately! 🏗️`,
    };
  }

  if (/\bdeposit|payment|pay|terms|delivery|transport|lorry|truck|days|how long|duration/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Here is how ordering & delivery works with *SilaPrecast & EcoSlabs*:\n\n` +
        `• *Terms:* 50% deposit to begin casting/allocation, 50% balance prior to dispatch.\n` +
        `• *Speed:* Typical residential slabs are installed in just *1–2 days*!\n` +
        `• *Delivery:* We dispatch from our Ruiru yard nationwide; transport is arranged based on your slab tonnage & town.\n\n` +
        `Send your *slab size (m² or room dimensions)* & *town* and I will generate your official PDF quote with exact tonnage right now!`,
    };
  }

  if (/\bdifference|compare|better|t-?beam.*flat|flat.*t-?beam|solid\s*slab|strong|strength/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Great question! Both systems save up to *30%–40%* vs. solid concrete slabs and meet *BS 8110* strength standards:\n\n` +
        `• *Flat Precast Beams* (~KES ${flatSupply}/m² supply): Most budget-friendly! Uses light propping (no trappers, far fewer props), ideal for spans up to 4.0m with a smooth ceiling ready for direct plaster.\n` +
        `• *Prestressed T-Beams* (~KES ${tbeamSupply}/m² supply): *ZERO formwork & zero props*, spans up to 6.5m+, fastest installation & superior sound/vibration proofing.\n\n` +
        `Share your *room sizes* (e.g. *4x5m, 3.5x4m*) or *total m²* + town and I will calculate your exact PDF quote!`,
    };
  }

  if (/\bprice|cost|how much|bei|ngapi|quote|quotation|rate|sqm|square/i.test(lower)) {
    return {
      intent: 'PRICE_INQUIRY',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Hi${extractedName || context.clientName ? ` ${extractedName || context.clientName}` : ''}! With SilaPrecast & EcoSlabs you save up to 40% compared to solid concrete slabs:\n\n` +
        `1️⃣ *Flat Precast Beams* (No trappers · Fewer props · Level ceiling):\n` +
        `• Beams & Blocks supply: ~KES ${flatSupply}/m² (Beams KES ${rates.beamFlatRate}/m · Blocks KES ${rates.blockFlatRate})\n` +
        `• Complete slab est.: ~KES ${flatComplete}/m²\n\n` +
        `2️⃣ *Prestressed T-Beams* (ZERO formwork · Spans up to 6.5m+):\n` +
        `• Beams & Blocks supply: ~KES ${tbeamSupply}/m² (Beams KES ${rates.beamTbeamRate}/m · Blocks KES ${rates.blockTbeamRate})\n` +
        `• Complete slab est.: ~KES ${tbeamComplete}/m²\n\n` +
        `To send your *official PDF quote right now*, just reply with:\n` +
        `• Your slab area (e.g. *120 sqm*) OR room dimensions (e.g. *4x5m, 3.5x4m*)\n` +
        `• Your town & preferred system (*Flat Beam* or *T-Beam*) 🏗️`,
    };
  }

  if (/\binspect|visit|site|engineer|fundi|location|where|office|ruiru/i.test(lower)) {
    return {
      intent: 'BOOK_INSPECTION',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Our factory yard & office is in *Ruiru, behind Rubis Petrol Station*, and we deliver across Kiambu, Nairobi, Kangundo Rd, Thika, Nyeri, Meru, Embu, Isiolo, Nakuru & nationwide.\n\n` +
        `We also arrange site measurements & technical supervision! Share your *site location* and *slab size (m² or room dimensions)* so I can prepare your free official PDF quote right away.`,
    };
  }

  return {
    intent: /\bhi\b|\bhello\b|\bhey\b|\bhabari\b|\bmambo\b|\bgood\s*(morning|afternoon|evening)/i.test(lower)
      ? 'GREETING'
      : 'PRODUCT_INFO',
    extractedName,
    extractedLocation,
    extractedBeamType,
    replyText:
      `Welcome to *SilaPrecast & EcoSlabs* 🏗️ — Kenya's BS-standard precast beam & block slab specialists (save up to 40% vs. conventional solid slabs!).\n\n` +
      `We supply:\n` +
      `• *Prestressed T-Beams* — Zero formwork, spans up to 6.5m+\n` +
      `• *Flat Precast Beams* — No trappers, fewer props, level ceiling\n` +
      `• *Hollow Infill Blocks, BRC Mesh, Cabros & Precast Wall Panels*\n\n` +
      `Want an *instant official PDF quote*? Just send your *total slab area (e.g. 120 sqm)* or *room dimensions (e.g. 4x5m, 3x4m)* and your town!`,
  };
}

async function callGeminiCloser(
  message: string,
  history: WhatsAppChatTurn[],
  context: ThreadLeadContext,
  rates: Record<string, number>
): Promise<{
  intent: AiCloserOutput['intent'];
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

  const recentHistoryText = history
    .slice(-8)
    .map((h) => `${h.direction === 'inbound' ? 'CLIENT' : 'SILAPRECAST'}: ${h.text}`)
    .join('\n');

  const systemPrompt = `You are the senior Kenyan sales & structural quoting assistant for **SilaPrecast & EcoSlabs** on WhatsApp.
Speak naturally, warmly, concisely, and professionally like a top Kenyan construction advisor (understand English, Swahili, and Sheng).

COMPANY & PRODUCT CATALOG (LIVE PRICES):
1. Prestressed Inverted T-Beams (150mm, C50/60, BS 8110):
   - Unit Rate: KES ${rates.beamTbeamRate}/linear metre | T-Beam Hollow Block (150mm): KES ${rates.blockTbeamRate}/pc
   - Precast Supply (Beams + Blocks, single beams): ~KES ${flatSupply ? tbeamSupply.toLocaleString() : '3,440'}/m²
   - Complete Installed Slab Estimate (incl. 50mm topping concrete, BRC & labour): ~KES ${tbeamComplete.toLocaleString()}/m²
   - Key Advantages: ZERO formwork, zero trappers, zero deck props, self-supporting up to 6.5m+ spans, sound & vibration proof.
2. Prestressed Flat Precast Beams (150mm):
   - Unit Rate: KES ${rates.beamFlatRate}/linear metre | Flat Hollow Block (120mm): KES ${rates.blockFlatRate}/pc
   - Precast Supply (Beams + Blocks, single beams): ~KES ${flatSupply.toLocaleString()}/m²
   - Complete Installed Slab Estimate (incl. topping concrete, BRC, light props & labour): ~KES ${flatComplete.toLocaleString()}/m²
   - Key Advantages: Light propping only — NO trappers & far fewer props than solid slabs, smooth level ceiling ready for direct plaster, best for residential spans up to 4.0m.
3. Other Products: Turnkey EcoSlab Packages (Beams + Blocks + BRC Mesh A142 + Cement + Sand + Ballast), BRC Mesh & steel props, Heavy-Duty Concrete Cabros (60mm/80mm, 35-50 MPa), Precast Wall Panels (100-150mm).
4. Company Details:
   - Head Office & Yard: Ruiru, behind Rubis Petrol Station, Kiambu.
   - Phone/WhatsApp: +254 185 218 251 | Email: sales@silaprecast.co.ke | Instant Calculator: https://silaprecast.co.ke
   - Savings: Up to 30%–40% cheaper than conventional solid concrete slabs (~KES 6,350/m²), installed in 1–2 days, BS standard.
   - Terms: 50% deposit before casting, balance before dispatch. Transport is arranged & paid by client based on tonnage & distance. Technical supervisor available.

STRICT RULES:
- NEVER mention internal factory buy rates, Promax wholesale rates, profit margins %, or internal VAT deductions.
- Keep WhatsApp replies crisp (under 110 words), easy to read on a phone, using simple WhatsApp *bold* and short bullets.
- ALWAYS guide interested clients toward sharing their **slab measurements** (either total m² like "120 sqm" OR room dimensions like "4m x 5m, 3.5m x 4m") + town + Flat vs T-Beam so we can generate and send their official PDF quotation immediately.
- If the client provides measurements in feet (e.g. 12ft by 15ft or 1200 sq ft), convert them accurately to meters (1 ft = 0.3048 m, 1 sq ft = 0.092903 m²).
- If valid room dimensions OR total square meters are provided in the latest message, extract them cleanly into JSON so our backend immediately generates, saves, and attaches their official PDF quote!

KNOWN LEAD DETAILS SO FAR:
- Name: ${context.clientName || 'Unknown'}
- Location: ${context.location || 'Unknown'}
- Preferred System: ${context.beamType || 'Not chosen yet'}

RECENT CONVERSATION:
${recentHistoryText || '(New conversation)'}

LATEST CLIENT MESSAGE:
"${message}"

Return ONLY valid JSON matching this exact schema (no markdown code fences):
{
  "intent": "GREETING" | "PRODUCT_INFO" | "PRICE_INQUIRY" | "PROVIDE_MEASUREMENTS" | "BOOK_INSPECTION" | "OTHER",
  "extractedName": string or null,
  "extractedLocation": string or null,
  "extractedBeamType": "flat" | "tbeam" | null,
  "extractedRooms": [{"name": "Room 1", "length": number_in_meters, "width": number_in_meters}] or null,
  "extractedAreaSqm": number_in_sqm or null,
  "replyText": "Your crisp, helpful WhatsApp message to the client"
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
              temperature: 0.35,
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

      if (parsed && typeof parsed.replyText === 'string') {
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

        return {
          intent: parsed.intent || (rooms?.length || area ? 'PROVIDE_MEASUREMENTS' : 'OTHER'),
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
          replyText: parsed.replyText.trim(),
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

  // 1. Run Gemini structured sales closer (with automatic deterministic fallback)
  let analysis = await callGeminiCloser(args.message, args.history, args.context, rates);
  let usedFallback = false;

  if (!analysis) {
    usedFallback = true;
    analysis = regexFallbackAnalyze(args.message, args.context, rates);
  }

  const finalName = analysis.extractedName || args.context.clientName || 'Valued Client';
  const finalLocation = analysis.extractedLocation || args.context.location;
  const finalBeamType: 'flat' | 'tbeam' =
    analysis.extractedBeamType || args.context.beamType || args.defaultBeamType || 'flat';

  const hasMeasurements =
    (analysis.extractedRooms && analysis.extractedRooms.length > 0) ||
    (analysis.extractedAreaSqm && analysis.extractedAreaSqm >= 5);

  let savedQuote: SavedWhatsAppQuote | undefined;
  let finalReply = analysis.replyText;

  if (hasMeasurements && args.autoSaveQuote !== false) {
    savedQuote = await createAndSaveWhatsAppQuote({
      phone: args.context.phone,
      clientName: finalName,
      location: finalLocation,
      beamType: finalBeamType,
      rooms: analysis.extractedRooms,
      areaSqm: analysis.extractedAreaSqm,
      rates,
      isSimulation: args.isSimulation,
      leadSource: args.context.leadSource,
    });

    const sysLabel =
      finalBeamType === 'tbeam'
        ? 'Prestressed T-Beams (Zero Formwork)'
        : 'Flat Precast Beams (No Trappers · Fewer Props)';
    const perSqmRate =
      savedQuote.totalArea > 0 ? Math.round(savedQuote.grandTotal / savedQuote.totalArea) : 0;

    finalReply =
      `Here is your official *SilaPrecast & EcoSlabs* quotation${finalName !== 'Valued Client' ? `, ${finalName}` : ''}! 🏗️\n\n` +
      `• *Ref:* ${savedQuote.invoiceNumber}\n` +
      `• *System:* ${sysLabel}\n` +
      `• *Slab Area:* ${savedQuote.totalArea.toFixed(2)} m²${finalLocation ? ` (${finalLocation})` : ''}\n` +
      `• *Precast Beams:* ${savedQuote.totalBeamsM.toFixed(2)} m\n` +
      `• *Hollow Blocks:* ${savedQuote.totalBlocks.toLocaleString()} pcs\n` +
      `• *Est. Tonnage:* ${savedQuote.totalTonnage.toFixed(2)} Tonnes\n` +
      `• *Total (Beams & Blocks):* *KES ${savedQuote.grandTotal.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}* (~KES ${perSqmRate.toLocaleString()}/m²)\n\n` +
      `📄 *Download Official Quote PDF:* ${savedQuote.pdfUrl}\n\n` +
      `Would you also like us to compare with *${finalBeamType === 'tbeam' ? 'Flat Precast Beams' : 'Zero-Formwork T-Beams'}* or schedule a free site measurement?`;
  }

  return {
    intent: analysis.intent,
    replyText: finalReply,
    extractedName: analysis.extractedName,
    extractedLocation: analysis.extractedLocation,
    extractedBeamType: analysis.extractedBeamType,
    extractedRooms: analysis.extractedRooms,
    extractedAreaSqm: analysis.extractedAreaSqm,
    usedFallback,
    savedQuote,
  };
}
