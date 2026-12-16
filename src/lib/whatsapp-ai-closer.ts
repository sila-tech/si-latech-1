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

import zlib from 'zlib';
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
import {
  calculateWallPanels,
  resolveWallPanelRates,
  type WallPanelCalculationResult,
} from './wall-panels';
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
  pendingBeamsOnly?: { pieces: number; lengthM: number; totalMetres: number };
  pendingWallPanels?: {
    totalWallLengthFt?: number;
    totalWallLengthM?: number;
    doorCount?: number;
    panelHeightM?: number;
  };
  lastQuotedAreaSqm?: number;
  lastQuotedBeamType?: 'flat' | 'tbeam';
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
  extractedBeamsOnly?: { pieces: number; lengthM: number; totalMetres: number };
  extractedWallPanels?: {
    totalWallLengthFt?: number;
    totalWallLengthM?: number;
    doorCount?: number;
    panelHeightM?: number;
  };
  photoAttachments?: Array<{ url: string; caption: string }>;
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
  extraSavedQuotes?: SavedWhatsAppQuote[];
}

export async function loadLivePricingRates(): Promise<Record<string, number>> {
  const defaults: Record<string, number> = {
    beamFlatRate: 520,
    beamTbeamRate: 1200,
    blockFlatRate: 85,
    blockTbeamRate: 100,
    promaxTbeamBuyRate: 900,
    promaxFlatBuyRate: 500,
    wallPanelRate: 900,
    wallPanelBuyRate: 650,
    wallPanelProfitMarginPercentage: 0,
    wallPanelWeightKgPerM: 50,
    cementRate: 800,
    sandRate: 3000,
    ballastRate: 3200,
    brcRate: 25000,
    propRate: 500,
    profitMarginPercentage: 15,
    flatProfitMarginPercentage: 15,
    tbeamProfitMarginPercentage: 15,
  };

  try {
    const db = getServerDb();
    const snap = await getDoc(doc(db, 'settings', 'pricing'));
    if (snap.exists()) {
      const data = snap.data() as Record<string, any>;
      for (const k of Object.keys(defaults)) {
        if (data[k] !== undefined && data[k] !== '' && !Number.isNaN(Number(data[k]))) {
          defaults[k] = Number(data[k]);
        }
      }
      // Fall back separate margins to legacy profitMarginPercentage only if not explicitly saved yet
      if (data.flatProfitMarginPercentage === undefined) {
        defaults.flatProfitMarginPercentage = defaults.profitMarginPercentage;
      }
      if (data.tbeamProfitMarginPercentage === undefined) {
        defaults.tbeamProfitMarginPercentage = defaults.profitMarginPercentage;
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
  'Syokimau', 'Athi River', 'Machakos', 'Nyeri', 'Karatina', 'Meru', 'Timau', 'Embu', 'Isiolo',
  'Nanyuki', 'Nyahururu', 'Nakuru', 'Naivasha', 'Muranga', "Murang'a", 'Kenol', 'Kirinyaga',
  'Kerugoya', 'Mombasa', 'Kilifi', 'Malindi', 'Kisumu', 'Eldoret', 'Kakamega', 'Kisii',
];

export interface CustomTrainingRule {
  id: string;
  triggers: string[];
  reply: string;
  active: boolean;
}

async function loadCustomTrainingRules(): Promise<CustomTrainingRule[]> {
  try {
    const db = getServerDb();
    const snap = await getDoc(doc(db, 'settings', 'whatsapp'));
    if (snap.exists()) {
      const list = snap.data()?.trainingRules;
      if (Array.isArray(list)) {
        return list
          .filter((r: any) => r && r.active !== false && Array.isArray(r.triggers) && typeof r.reply === 'string' && r.reply.trim())
          .map((r: any) => ({
            id: String(r.id || ''),
            triggers: r.triggers.map((t: any) => String(t).trim().toLowerCase()).filter(Boolean),
            reply: String(r.reply).trim(),
            active: true,
          }));
      }
    }
  } catch {
    // non-fatal
  }
  return [];
}

function applyLiveRateVariables(
  template: string,
  rates: Record<string, number>,
  perSqm: ReturnType<typeof calculatePerSqmPricing>
): string {
  return template
    .replace(/\{flat_beam_rate\}/gi, String(rates.beamFlatRate))
    .replace(/\{tbeam_rate\}/gi, String(rates.beamTbeamRate))
    .replace(/\{flat_block_rate\}/gi, String(rates.blockFlatRate))
    .replace(/\{tbeam_block_rate\}/gi, String(rates.blockTbeamRate))
    .replace(/\{flat_sqm\}/gi, Math.round(perSqm.flat.clientQuoteSupplyPerSqm).toLocaleString('en-KE'))
    .replace(/\{tbeam_sqm\}/gi, Math.round(perSqm.tbeam.clientQuoteSupplyPerSqm).toLocaleString('en-KE'));
}

function regexFallbackAnalyze(
  message: string,
  history: WhatsAppChatTurn[],
  context: ThreadLeadContext,
  rates: Record<string, number>,
  customRules: CustomTrainingRule[] = []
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
  extractedAreaSqft?: number;
  extractedBeamsOnly?: { pieces: number; lengthM: number; totalMetres: number };
  photoAttachments?: Array<{ url: string; caption: string }>;
  replyText: string;
} {
  const lower = message.trim().toLowerCase();
  const hasPreviousConversation = history.length > 0;
  const perSqm = calculatePerSqmPricing(rates);

  // Rule 2: Leave voice notes, bot-check questions, pure acknowledgements, or unclear non-construction messages for Simon
  if (/^\[client sent a voice note\]/i.test(message.trim())) {
    return {
      intent: 'UNKNOWN',
      shouldReply: false,
      confidence: 'low',
      skipReason: 'Client sent a voice note — left for human review instead of guessing.',
      replyText: '',
    };
  }

  if (/\b(bot|robot|automated|ai\s*chat|real\s*person|talk\s*to\s*(?:a\s*)?human|speak\s*to\s*someone)\b/i.test(lower)) {
    return {
      intent: 'UNKNOWN',
      shouldReply: false,
      confidence: 'low',
      skipReason: 'Client asked if this is a bot / requested a human — left silent for Simon to reply directly.',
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

  // Detect beam type preference (current message -> thread context -> earlier conversation history including AI turns)
  let extractedBeamType: 'flat' | 'tbeam' | undefined;
  if (/\bt[\s-]?beam|\bzero\s*formwork|\binverted\s*t/i.test(lower)) {
    extractedBeamType = 'tbeam';
  } else if (/\bflat\s*beam|\bflat\b/i.test(lower)) {
    extractedBeamType = 'flat';
  }

  let historyBeamType: 'flat' | 'tbeam' | undefined;
  let historyLocation: string | undefined;
  if (history.length > 0) {
    for (let i = history.length - 1; i >= 0; i--) {
      const hText = String(history[i]?.text || '');
      const hLow = hText.toLowerCase();
      if (!historyBeamType) {
        const mentionsFlat = /\bflat\s*beam|\bflat\b/i.test(hLow);
        const mentionsT = /\bt[\s-]?beam/i.test(hLow);
        // Only infer from history if that turn specifically committed to ONE system (not a dual comparison)
        if (mentionsFlat && !mentionsT) historyBeamType = 'flat';
        else if (mentionsT && !mentionsFlat) historyBeamType = 'tbeam';
      }
      if (!historyLocation) {
        for (const town of KNOWN_KENYA_TOWNS) {
          if (new RegExp(`\\b${town.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(hText)) {
            historyLocation = town;
            break;
          }
        }
      }
      if (historyBeamType && historyLocation) break;
    }
  }
  const activeBeamType = extractedBeamType || context.beamType || historyBeamType;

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

  // Detect beam pieces x length (English or Swahili/Sheng: e.g. "10pcs za 4.5m", "10 pieces of 4.5m", "12 beams 3.5m")
  const beamPcsMatch = message.match(
    /(\d+)\s*(?:pcs?|pieces?|beams?)\s*(?:of|za|ya|@|x|×|\*)?\s*(\d+(?:\.\d+)?)\s*(m|meters?|metres?|ft|feet|')\b/i
  );
  if (beamPcsMatch) {
    const pcs = parseInt(beamPcsMatch[1], 10);
    let lenM = parseFloat(beamPcsMatch[2]);
    if (/ft|feet|'/i.test(beamPcsMatch[3])) {
      lenM = Number((lenM * 0.3048).toFixed(2));
    }
    if (pcs > 0 && pcs <= 500 && lenM >= 0.5 && lenM <= 12) {
      const totalMetres = Number((pcs * lenM).toFixed(1));
      return {
        intent: 'PROVIDE_MEASUREMENTS',
        shouldReply: true,
        confidence: 'high',
        extractedName,
        extractedLocation,
        extractedBeamType,
        extractedBeamsOnly: { pieces: pcs, lengthM: lenM, totalMetres },
        replyText: `Got ${pcs} pcs × ${lenM}m (${totalMetres}m) — preparing your official invoice PDF.`,
      };
    }
  }

  // Detect room dimensions: e.g. "4x5", "4.5m by 3.2m", "30by 30 ft", "43ft by 13ft and 20ft by 15ft", "43*13 ft"
  const roomMatches = Array.from(
    message.matchAll(
      /(\d+(?:\.\d+)?)\s*(m|meters?|metres?|ft|feet|')?\s*(?:x|×|by|\*)\s*(\d+(?:\.\d+)?)\s*(m|meters?|metres?|ft|feet|')?/gi
    )
  );
  const extractedRooms: Array<{ name: string; length: number; width: number }> = [];
  let hasFeetRooms = false;
  roomMatches.forEach((m, idx) => {
    let a = parseFloat(m[1]);
    let b = parseFloat(m[3]);
    const isFeet = /ft|feet|'/i.test(m[2] || '') || /ft|feet|'/i.test(m[4] || '');
    if (isFeet) {
      hasFeetRooms = true;
      a = Number((a * 0.3048).toFixed(2));
      b = Number((b * 0.3048).toFixed(2));
    }
    if (a >= 0.5 && a <= 40 && b >= 0.5 && b <= 40) {
      extractedRooms.push({ name: `Room ${idx + 1}`, length: a, width: b });
    }
  });

  // Detect total area in m² / sqm / sqft / square fts (supports commas like "1,200 square fts")
  let extractedAreaSqm: number | undefined;
  let extractedAreaSqft: number | undefined;
  if (extractedRooms.length === 0) {
    const areaMatch = message.match(
      /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(sqm|sq\.?\s*m|m2|m²|square\s*met(?:er|re)s?|sq\.?\s*fts?|sqft|ft2|ft²|square\s*(?:feet|foot|fts?))/i
    );
    if (areaMatch) {
      const rawVal = parseFloat(areaMatch[1].replace(/,/g, ''));
      let area = rawVal;
      if (/ft|feet|foot/i.test(areaMatch[2])) {
        extractedAreaSqft = rawVal;
        area = Number((rawVal * 0.092903).toFixed(2));
      }
      if (area >= 5 && area <= 10000) {
        extractedAreaSqm = area;
      }
    }
  } else if (hasFeetRooms) {
    // Compute original total sq.ft for clear display alongside converted m²
    const totalSqmFromRooms = extractedRooms.reduce((s, r) => s + r.length * r.width, 0);
    extractedAreaSqft = Math.round(totalSqmFromRooms / 0.092903);
  }

  if (extractedRooms.length > 0 || extractedAreaSqm) {
    return {
      intent: 'PROVIDE_MEASUREMENTS',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType: extractedBeamType || historyBeamType,
      extractedRooms: extractedRooms.length > 0 ? extractedRooms : undefined,
      extractedAreaSqm,
      extractedAreaSqft,
      replyText: 'Thanks! Preparing your SilaPrecast quote now.',
    };
  }

  // Detect bare linear/ambiguous metres like "150 metres", "120 meters", "80m" (not "square metres" and not "10pcs x 4.5m")
  if (extractedRooms.length === 0 && !extractedAreaSqm) {
    const bareMetresMatch = message.trim().match(/^(\d+(?:\.\d+)?)\s*(m|meters?|metres?)$/i);
    if (bareMetresMatch) {
      const val = parseFloat(bareMetresMatch[1]);
      if (val >= 5 && val <= 10000) {
        const recentBeamsOnly = history
          .slice(-4)
          .some((h) => /\bbeams?\s*(only|tu|pekee)\b|\bonly\s*beams?\b/i.test(String(h.text || '')));
        if (recentBeamsOnly) {
          return {
            intent: 'PROVIDE_MEASUREMENTS',
            shouldReply: true,
            confidence: 'high',
            extractedName,
            extractedLocation: extractedLocation || historyLocation,
            extractedBeamType: extractedBeamType || historyBeamType,
            extractedBeamsOnly: { pieces: 1, lengthM: val, totalMetres: val },
            replyText: `Got ${val}m of beams — preparing your quote.`,
          };
        }
        return {
          intent: 'PRICE_INQUIRY',
          shouldReply: true,
          confidence: 'high',
          extractedName,
          extractedLocation: extractedLocation || historyLocation,
          extractedBeamType: extractedBeamType || historyBeamType,
          replyText: `Do you mean ${val} square metres for a slab, or ${val} linear metres of beams only?`,
        };
      }
    }
  }

  // Client asks generally what products/services we offer ("What do you have?", "What do you sell?", "Mko na nini?")
  if (
    /\b(what\s*(?:do\s*you|products?|services?)\s*(?:have|sell|offer|supply|do)|mko\s*na\s*nini|mnauza\s*nini|unauza\s*nini|your\s*products?|tell\s*me\s*(?:more\s*)?about\s*(?:your\s*)?(?:products?|services?|company))\b/i.test(
      lower
    )
  ) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `We supply flat precast beams, prestressed T-beams, hollow blocks, cabros, and precast wall panels. What are you working on?`,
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
        `Thanks${extractedName || context.clientName ? ` ${extractedName || context.clientName}` : ''}, got your plan. Our technician will go through it and get back to you. Where is the site located?`,
    };
  }

  const flatSupply = Math.round(perSqm.flat.clientQuoteSupplyPerSqm).toLocaleString('en-KE');
  const tbeamSupply = Math.round(perSqm.tbeam.clientQuoteSupplyPerSqm).toLocaleString('en-KE');

  // Structured Site Inspection & Quotation Request (e.g. from silaprecast.co.ke website form)
  if (/site\s*inspection\s*&\s*quotation\s*request|schedule\s+an\s+engineer\s+site\s+inspection/i.test(lower)) {
    const greetName = extractedName || context.clientName;
    return {
      intent: 'BOOK_INSPECTION',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Hi${greetName ? ` ${greetName}` : ''}, thanks for reaching out! Please share your house plan or total size${!extractedLocation ? ', where the site is located,' : ''} and let us know if you're looking at flat beams or T-beams.`,
    };
  }

  // Client specifically wants "beams only" (English or Swahili)
  if (/\bbeams?\s*(only|tu|pekee)\b|\bonly\s*beams?\b/i.test(lower)) {
    const rateLine =
      activeBeamType === 'flat'
        ? `Flat beams are KES ${rates.beamFlatRate}/m.`
        : activeBeamType === 'tbeam'
        ? `T-beams are KES ${rates.beamTbeamRate}/m.`
        : `Flat beams are KES ${rates.beamFlatRate}/m and T-beams are KES ${rates.beamTbeamRate}/m.`;
    return {
      intent: 'PRICE_INQUIRY',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `Sure, we supply beams only. ${rateLine} How many pieces and what lengths do you need?`,
    };
  }

  // Direct unit price question: per metre / beam cost / block cost (answer ONLY what they asked!)
  const asksPerMetre = /\b(per\s*met(?:er|re)|\/\s*m\b|kwa\s*mita|beam\s*(?:price|cost)|cost\s*of\s*(?:a\s*)?beam|how\s*much.*beam)\b/i.test(lower);
  const asksBlockPrice = /\b(block\s*(?:price|cost)|cost\s*of\s*(?:a\s*)?block|how\s*much.*block|per\s*block)\b/i.test(lower);
  if (asksPerMetre || asksBlockPrice) {
    let unitReply = '';
    if (activeBeamType === 'flat') {
      unitReply = asksBlockPrice && asksPerMetre
        ? `Flat beams are KES ${rates.beamFlatRate}/m and blocks are KES ${rates.blockFlatRate} each.`
        : asksBlockPrice
        ? `Flat beam blocks are KES ${rates.blockFlatRate} each.`
        : `Flat beams are KES ${rates.beamFlatRate}/m.`;
    } else if (activeBeamType === 'tbeam') {
      unitReply = asksBlockPrice && asksPerMetre
        ? `T-beams are KES ${rates.beamTbeamRate}/m and blocks are KES ${rates.blockTbeamRate} each.`
        : asksBlockPrice
        ? `T-beam blocks are KES ${rates.blockTbeamRate} each.`
        : `T-beams are KES ${rates.beamTbeamRate}/m.`;
    } else if (asksBlockPrice && asksPerMetre) {
      unitReply =
        `Flat beams are KES ${rates.beamFlatRate}/m (blocks KES ${rates.blockFlatRate}), and T-beams are KES ${rates.beamTbeamRate}/m (blocks KES ${rates.blockTbeamRate}).`;
    } else if (asksBlockPrice) {
      unitReply = `Flat beam blocks are KES ${rates.blockFlatRate} each, and T-beam blocks are KES ${rates.blockTbeamRate} each.`;
    } else {
      unitReply = `Flat beams are KES ${rates.beamFlatRate}/m and T-beams are KES ${rates.beamTbeamRate}/m.`;
    }

    return {
      intent: 'PRICE_INQUIRY',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `${unitReply} Do you have your measurements or house plan?`,
    };
  }

  // Client answers a timeline question (e.g. "Maybe next month", "Next week", "In 2 weeks")
  if (
    hasPreviousConversation &&
    /\b(next\s*(week|month|year)|this\s*(week|month)|in\s+\d+\s*(days?|weeks?|months?)|later|soon|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(lower) &&
    !/\bprice|cost|how much|bei|ngapi|quote|rate|sqm|square\b/i.test(lower)
  ) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `No problem at all, just reach out whenever you're ready and we'll sort you out.`,
    };
  }

  // 0. Check Simon's Custom Trained Rules from /admin -> WhatsApp AI (Zero-API, instant learning!)
  for (const rule of customRules) {
    if (rule.triggers.some((t) => t.length >= 2 && lower.includes(t))) {
      return {
        intent: 'PRODUCT_INFO',
        shouldReply: true,
        confidence: 'high',
        extractedName,
        extractedLocation,
        extractedBeamType,
        replyText: applyLiveRateVariables(rule.reply, rates, perSqm),
      };
    }
  }

  // Real-client pattern: M-Pesa / Bank payment confirmation received
  if (/\b(confirmed.*(?:bill\s*payment|sent\s*to|paid\s*to|promax)|mpesa\s*ref|payment\s*confirmed)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `Received with thanks! We have noted your payment and will update you on casting and dispatch.`,
    };
  }

  // Real-client pattern: Client asks for Paybill / account details directly
  if (/\b(paybill|pay\s*bill|account\s*(?:no|number)|till\s*number|mpesa\s*details|bank\s*details|where\s*do\s*i\s*pay)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `Paybill: 247247, Account: 07766 (Promax EcoSlabs). Kindly share the confirmation message once done.`,
    };
  }

  // Real-client pattern: Discount / price negotiation ("Na hiyo bei yenu ni final?", "discounted quotation", "punguza")
  if (/\b(bei.*final|final\s*price|discount|discounted|punguz|negotiable|reduce\s*(?:the\s*)?price|best\s*price|lower\s*price)\b/i.test(lower)) {
    return {
      intent: 'PRICE_INQUIRY',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `We can look at adjusting it slightly for your order. Let me review and send you an updated quote shortly.`,
    };
  }

  // Real-client pattern: Client already has remaining blocks on site ("I have some blocks that remained")
  if (/\b(blocks?\s*(?:that\s*)?remain\w*|remained\s*blocks?|remaining\s*blocks?|already\s*have\s*blocks?|nina\s*blocks?)\b/i.test(lower)) {
    return {
      intent: 'PRICE_INQUIRY',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `About how many blocks do you have remaining so we can deduct them from your quote?`,
    };
  }

  // Real-client pattern: Client asks what other materials are needed ("Which other materials are needed?")
  if (/\b(other\s*materials?|what\s*else\s*(?:is\s*needed|do\s*i\s*need)|additional\s*materials?|extra\s*materials?)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `You will need 3x2 timber for simple shuttering and props (for flat beams), plus cement, sand, ballast, and BRC A142 for concreting.`,
    };
  }

  // Real-client pattern: Transport / driver arrangement ("Get for me transport", "Mliongea na driver?")
  if (/\b(get\s*(?:for\s*)?me\s*transport|arrange\s*transport|mliongea\s*na\s*driver|driver\s*(?:contact|number|ready)|book\s*transport)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `Sure, let me check with our transport team and get back to you with the driver details.`,
    };
  }

  // Real-client pattern: Client will review / consult partner and call back
  if (/\b(review\s*(?:it\s*)?with|consult\s*(?:my\s*)?|talk\s*to\s*my\s*(?:partner|wife|husband|fundi|engineer)|will\s*(?:call|get\s*back)|over\s*the\s*weekend)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `Sure, take your time and feel free to call or text whenever you're ready. Have a good day!`,
    };
  }

  // Rule 6: Granular 1-2 line direct human answers for specific Kenyan site & technical questions
  if (/\bhow\s*many\s*blocks?\b|\bblocks?\s*per\s*(?:sqm|m2|m²|square)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `It takes about 7.5 blocks per m². Do you have your house plan or measurements?`,
    };
  }

  if (/\b(koroga|topping|screed|brc|a142|chuma|concrete\s*mix)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `We do a 50mm concrete topping (1:2:4 mix) with BRC A142 over the beams and blocks.`,
    };
  }

  if (/\b(formwork|trappers?|props?|propping|support|timber|plywood)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `T-beams need zero formwork and no props. Flat beams don't need trappers, just light temporary props.`,
    };
  }

  if (/\b(max(?:imum)?\s*span|longest\s*beam|span|bearing|ring\s*beam|soffit|plaster|c50|bs\s*8110|structural|load|weight|tonnage)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `Flat beams go up to 4m and T-beams go up to 6.5m+ with 100-150mm wall bearing. Share your house plan if you'd like us to check your spans.`,
    };
  }

  if (/\b(install|installation|labour|labor|fundi|workmanship|turnkey|complete\s*slab)\b/i.test(lower) && !/\bprice|cost|how much|bei|ngapi|quote|rate\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `No, we do not offer labour — our quote covers beams and hollow blocks supply only. We provide a qualified technician to guide installation on site, paid by the client.`,
    };
  }

  if (/\b(cabros?|paving)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `Yes, we supply 60mm and 80mm heavy-duty cabros from our Ruiru yard. How many m² do you need, and where is the site located?`,
    };
  }

  // Client asks for project photos / samples / portfolio / previous work
  if (
    /\b(photos?|pictures?|pics?|picha|images?|samples?|portfolio|projects?\s*(?:you\s*have\s*done|done|completed)|previous\s*(?:work|projects?)|past\s*projects?|show\s*me\s*(?:your\s*)?(?:work|projects?))\b/i.test(
      lower
    )
  ) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      photoAttachments: [
        {
          url: 'https://silaprecast.co.ke/visuals/tbeam-site-1.jpg',
          caption: 'T-Beam slab installation',
        },
        {
          url: 'https://silaprecast.co.ke/visuals/flat-beam-site-1.jpg',
          caption: 'Flat beam & hollow block deck',
        },
        {
          url: 'https://silaprecast.co.ke/visuals/tbeam-site-2.jpg',
          caption: 'Recent SilaPrecast slab project',
        },
      ],
      replyText: `Sure, here are a few of our recent projects. You can also see more at https://silaprecast.co.ke/portfolio`,
    };
  }

  if (/\b(wall\s*panels?|perimeter|fenc\w*)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `Yes, we supply 4-inch x 2ft precast wall panels (2.7m and 3.0m heights) at KES ${rates.wallPanelRate || 900}/m. Share your house plan or wall length and where the site is located so we can quote for you.`,
    };
  }

  if (/\b(deposit|payment|pay|terms|mpesa|bank)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `We do 50% deposit to start casting and 50% balance before dispatch from Ruiru.`,
    };
  }

  if (/\b(delivery|transport|usafiri|lorry|truck)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `Yes, we deliver nationwide from Ruiru. Transport depends on tonnage and distance — where is the site located?`,
    };
  }

  if (/\b(how\s*long|duration|days|lead\s*time|casting\s*time)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `Once materials arrive on site, most slabs take 1-2 days to lay. When are you planning to cast?`,
    };
  }

  if (/\b(hollow\s*block|precast|beam|slab|ecoslab)\b/i.test(lower) && !/\bprice|cost|how much|bei|ngapi|quote|quotation|rate|sqm|square\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `We supply flat precast beams, T-beams, and hollow blocks from Ruiru. Share your house plan or measurements and we'll prepare a quote.`,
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
        `Flat beams (~KES ${flatSupply}/m²) are more budget-friendly with light props and spans up to 4m. T-beams (~KES ${tbeamSupply}/m²) need zero formwork or props and span up to 6.5m+. Which one would you like a quote for?`,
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
        `Flat beams supply is about KES ${flatSupply}/m² (KES ${rates.beamFlatRate}/m, blocks KES ${rates.blockFlatRate}) and T-beams about KES ${tbeamSupply}/m² (KES ${rates.beamTbeamRate}/m, blocks KES ${rates.blockTbeamRate}). Do you have your house plan or measurements?`,
    };
  }

  if (/\b(where\s*(?:are|is)|mko\s*(?:located\s*)?(?:wapi|wpy)|uko\s*(?:wapi|wpy)|located\s*(?:where|wapi|wpy)|location|located|directions|address|office\s*location|your\s*yard)\b/i.test(lower)) {
    return {
      intent: 'BOOK_INSPECTION',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `Our yard is in Ruiru, behind Rubis Petrol Station, and we deliver nationwide. Where is the site located?`,
    };
  }

  // Client answered our "Where is the site located?" question (e.g. "My site is in Ruai", "Ruai", "Timau tomorrow")
  const lastOutboundText =
    [...history].reverse().find((h) => h.direction === 'outbound')?.text || '';
  const askedForLocation = /where\s+is\s+the\s+site\s+located|which\s+town/i.test(lastOutboundText);
  const askedForSiteVisit = /technician\s+can\s+come|site\s+visit|measurements/i.test(lastOutboundText);
  const hasDayOrTime = /\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|morning|afternoon|evening|next\s*week|this\s*week|\d{1,2}\s*(?:am|pm))\b/i.test(lower);

  if (extractedLocation && askedForLocation && !/\b(price|cost|how much|bei|ngapi|quote|rate|beam|block|panel|cabro|photo|picture)\b/i.test(lower)) {
    if (askedForSiteVisit) {
      return {
        intent: 'BOOK_INSPECTION',
        shouldReply: true,
        confidence: 'high',
        extractedName,
        extractedLocation,
        extractedBeamType,
        replyText: hasDayOrTime
          ? `Great, noted ${extractedLocation}. Our technician will reach out to confirm the visit.`
          : `Noted, ${extractedLocation}. Which day and time works best for our technician to pass by?`,
      };
    }
    return {
      intent: 'BOOK_INSPECTION',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `Noted, ${extractedLocation}. Do you have your house plan or measurements ready?`,
    };
  }

  if (/\b(site\s*(?:visits?|inspections?|surveys?|checks?|measurements?)|inspect\w*|visits?|engineers?|technicians?|measur\w*)\b/i.test(lower)) {
    return {
      intent: 'BOOK_INSPECTION',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText: `Yes, our technician can come to your site for measurements. Where is the site located, and when works best for you?`,
    };
  }

  // Clean short greeting (new or returning client)
  if (
    /\b(hi|hello|hey|habari|mambo|niaje|sasa|good\s*(morning|afternoon|evening)|saw your|slab ad|interested)\b/i.test(
      lower
    ) &&
    lower.length <= 60
  ) {
    return {
      intent: 'GREETING',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `Hi! How can we help you today?`,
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
  extractedBeamsOnly?: { pieces: number; lengthM: number; totalMetres: number };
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
Understand English, Swahili, Sheng, and Kenyan site language effortlessly — BUT **ALWAYS RESPOND IN ENGLISH ONLY**.

LIVE SYSTEM PRICING (ALWAYS PULLED FROM FIRESTORE settings/pricing — SINGLE BEAMS ONLY):
1. Prestressed Inverted T-Beams (150mm, C50/60, BS 8110):
   - Unit Rate: KES ${rates.beamTbeamRate}/linear metre | 150mm T-Beam Hollow Block: KES ${rates.blockTbeamRate}/pc (~7.5 blocks/m²)
   - Precast Supply (Beams + Blocks, single beams): ~KES ${tbeamSupply.toLocaleString()}/m²
   - Complete Installed Slab Estimate (incl. 50mm koroga topping, BRC A142 & labour): ~KES ${tbeamComplete.toLocaleString()}/m²
   - Specs: Zero formwork/trappers/props; spans up to 6.5m+; 100–150mm wall/ring-beam bearing.
2. Prestressed Flat Precast Beams (150mm):
   - Unit Rate: KES ${rates.beamFlatRate}/linear metre | 120mm Flat Hollow Block: KES ${rates.blockFlatRate}/pc (~7.5 blocks/m²)
   - Precast Supply (Beams + Blocks, single beams): ~KES ${flatSupply.toLocaleString()}/m²
   - Complete Installed Slab Estimate (incl. 50mm koroga topping, BRC A142, light props & labour): ~KES ${flatComplete.toLocaleString()}/m²
   - Specs: No trappers, light propping only; spans up to 4.0m; smooth level soffit.
3. Other Products & Terms:
   - 50mm koroga topping (1:2:4) + BRC Mesh A142, Concrete Cabros (60mm/80mm), Precast Wall Panels.
   - Factory Yard: Ruiru, behind Rubis Petrol Station (nationwide delivery; transport based on tonnage & town).
   - Terms: 50% deposit to start casting, 50% balance before dispatch.

NON-NEGOTIABLE ARCHITECTURE & STYLE RULES:
1. **ALWAYS RESPOND IN ENGLISH ONLY**: Even if the client writes in Swahili or Sheng (e.g. "Nataka beams za kuwekelea mahali... about 10pcs za 4.5m"), understand it fully and ALWAYS reply in clear, natural English.
2. **USE SHORT WHATSAPP TEXTS — NEVER LONG PARAGRAPHS**: Keep every reply to 1–3 short lines max. Sound like a real person texting on WhatsApp, NOT a brochure.
3. **NEVER WRITE TOTAL ORDER/SLAB AMOUNTS IN TEXT — ALWAYS ISSUE AN OFFICIAL QUOTE / INVOICE PDF**:
   - You MAY answer unit rates when asked directly (e.g. "Flat beams are KES ${rates.beamFlatRate}/m, blocks are KES ${rates.blockFlatRate} each").
   - Whenever the client gives measurements (e.g. "120 sqm", "4x5, 3x4") OR a beam order (e.g. "Nataka beams za kuwekelea mahali... about 10pcs za 4.5m"), DO NOT write the total KES amount in chat text! Extract the measurements/pieces into JSON so our backend automatically generates & attaches the official SilaPrecast Quote / Invoice PDF.
   - Example: Client: "How much is flat beams per metre" → "Flat beams are KES ${rates.beamFlatRate}/m. How many pieces and what lengths do you need?"
   - Example: Client: "I want beams only" → "Sure, we supply beams only! Flat beams are KES ${rates.beamFlatRate}/m and T-beams are KES ${rates.beamTbeamRate}/m. How many pieces and what lengths do you need?"
   - Example: Client: "Maybe next month" → "Noted! Just reach out when you're ready and we'll arrange your order."
4. CHECK CONVERSATION HISTORY FIRST: Has previous conversation = ${hasPreviousConversation ? 'YES — DO NOT repeat greetings or already-answered info; continue naturally!' : 'NO (brand new conversation)'}.
5. REPLY ONLY IF YOU TRULY UNDERSTAND: If the message is ambiguous, personal, a voice note, a short acknowledgement ("ok", "sawa", "asante", "thanks") in an ongoing chat, or a dispute, set "shouldReply": false, "confidence": "low", "replyText": "".
6. NEVER mention internal factory buy rates, Promax wholesale rates, profit margins %, or internal VAT deductions.
7. EXTRACT MEASUREMENTS ACCURATELY: Convert feet to metres (1 ft = 0.3048 m, 1 sq ft = 0.092903 m²) and extract rooms or total m² into JSON.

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
  beamsOnlyOrder?: { pieces: number; lengthM: number; totalMetres: number };
  wallPanelsOrder?: WallPanelCalculationResult;
  rates: Record<string, number>;
  isSimulation?: boolean;
  leadSource?: string;
}): Promise<SavedWhatsAppQuote> {
  const db = getServerDb();
  const isTBeam = args.beamType === 'tbeam';

  let calcRooms: Room[] = [];
  if (args.wallPanelsOrder) {
    calcRooms = [
      {
        id: 'wa-wall-panels-1',
        name: `Precast Wall Panels (${args.wallPanelsOrder.panelCount} pcs x ${args.wallPanelsOrder.panelHeightM}m)`,
        length: args.wallPanelsOrder.netWallLengthM,
        width: args.wallPanelsOrder.panelHeightM,
        beamType: args.beamType,
        singleBeamOnly: true,
      },
    ];
  } else if (args.beamsOnlyOrder) {
    calcRooms = [
      {
        id: 'wa-beams-1',
        name: `Beams Only (${args.beamsOnlyOrder.pieces} pcs × ${args.beamsOnlyOrder.lengthM}m)`,
        length: args.beamsOnlyOrder.lengthM,
        width: 1,
        beamType: args.beamType,
        singleBeamOnly: true,
      },
    ];
  } else if (args.rooms && args.rooms.length > 0) {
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
      : args.wallPanelsOrder
      ? `Wall Panels (${args.wallPanelsOrder.panelCount} pcs x ${args.wallPanelsOrder.panelHeightM}m) — ${args.clientName || args.phone}`
      : args.beamsOnlyOrder
      ? `Beams Order (${args.beamsOnlyOrder.pieces}×${args.beamsOnlyOrder.lengthM}m) — ${args.clientName || args.phone}`
      : `WhatsApp Quote — ${args.clientName || args.phone}`,
    beamType: args.beamType,
    beamFlatRate: args.rates.beamFlatRate,
    beamTbeamRate: args.rates.beamTbeamRate,
    blockFlatRate: args.rates.blockFlatRate,
    blockTbeamRate: args.rates.blockTbeamRate,
    profitMarginPercentage: isTBeam
      ? args.rates.tbeamProfitMarginPercentage ?? args.rates.profitMarginPercentage
      : args.rates.flatProfitMarginPercentage ?? args.rates.profitMarginPercentage,
    flatProfitMarginPercentage:
      args.rates.flatProfitMarginPercentage ?? args.rates.profitMarginPercentage,
    tbeamProfitMarginPercentage:
      args.rates.tbeamProfitMarginPercentage ?? args.rates.profitMarginPercentage,
    singleBeamsOnly: true,
    beamsOnlyOrder: args.beamsOnlyOrder,
    wallPanelsOrder: args.wallPanelsOrder,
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
    profitMarginPercentage: clientInfo.profitMarginPercentage,
    flatProfitMarginPercentage: clientInfo.flatProfitMarginPercentage,
    tbeamProfitMarginPercentage: clientInfo.tbeamProfitMarginPercentage,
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
    beamSystem: args.wallPanelsOrder
      ? 'PRECAST WALL PANELS'
      : isTBeam
      ? 'T-BEAM (SINGLE BEAMS)'
      : 'FLAT BEAM',
    beamType: args.beamType,
    pricingRates: args.rates,
    profitMarginPercentage: clientInfo.profitMarginPercentage,
    flatProfitMarginPercentage: clientInfo.flatProfitMarginPercentage,
    tbeamProfitMarginPercentage: clientInfo.tbeamProfitMarginPercentage,
    rooms: calcRooms,
    ...(args.beamsOnlyOrder ? { beamsOnlyOrder: args.beamsOnlyOrder } : {}),
    ...(args.wallPanelsOrder ? { wallPanelsOrder: args.wallPanelsOrder } : {}),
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

const PROJECT_PHOTO_ATTACHMENTS = [
  {
    url: 'https://silaprecast.co.ke/visuals/tbeam-site-1.jpg',
    caption: 'T-Beam slab installation',
  },
  {
    url: 'https://silaprecast.co.ke/visuals/flat-beam-site-1.jpg',
    caption: 'Flat beam & hollow block deck',
  },
  {
    url: 'https://silaprecast.co.ke/visuals/tbeam-site-2.jpg',
    caption: 'Recent SilaPrecast slab project',
  },
];

async function callGroqCloser(
  message: string,
  history: WhatsAppChatTurn[],
  context: ThreadLeadContext,
  rates: Record<string, number>,
  customRules: CustomTrainingRule[]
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
  extractedAreaSqft?: number;
  extractedBeamsOnly?: { pieces: number; lengthM: number; totalMetres: number };
  extractedWallPanels?: {
    totalWallLengthFt?: number;
    totalWallLengthM?: number;
    doorCount?: number;
    panelHeightM?: number;
  };
  wantsWallPanelsQuote?: boolean;
  photoAttachments?: Array<{ url: string; caption: string }>;
  replyText: string;
} | null> {
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  if (!groqKey) return null;

  // Immediate safety guards before even calling LLM
  const trimmed = message.trim();
  const lower = trimmed.toLowerCase();
  if (/^\[client sent a voice note\]/i.test(trimmed)) {
    return {
      intent: 'UNKNOWN',
      shouldReply: false,
      confidence: 'low',
      skipReason: 'Client sent a voice note — left for Simon to listen and reply.',
      replyText: '',
    };
  }
  if (/\b(bot|robot|automated|ai\s*chat|real\s*person|talk\s*to\s*(?:a\s*)?human|speak\s*to\s*someone)\b/i.test(lower)) {
    return {
      intent: 'UNKNOWN',
      shouldReply: false,
      confidence: 'low',
      skipReason: 'Client asked if this is a bot / requested a human — left silent for Simon.',
      replyText: '',
    };
  }

  const perSqm = calculatePerSqmPricing(rates);
  const flatSupply = Math.round(perSqm.flat.clientQuoteSupplyPerSqm);
  const tbeamSupply = Math.round(perSqm.tbeam.clientQuoteSupplyPerSqm);
  const wpRates = resolveWallPanelRates(rates);

  const recentHistory = history
    .slice(-25)
    .map(
      (h) =>
        `${h.direction === 'inbound' ? 'CLIENT' : h.sender === 'phone' ? 'SIMON' : 'US'}: ${h.text}`
    )
    .join('\n');

  const customRulesText =
    customRules.length > 0
      ? `\nCUSTOM TRAINED RULES FROM SIMON:\n${customRules
          .map(
            (r) =>
              `- If client mentions [${r.triggers.join(', ')}] -> reply: "${applyLiveRateVariables(r.reply, rates, perSqm)}"`
          )
          .join('\n')}`
      : '';

  const systemPrompt = `You are a real, friendly, sharp sales advisor at SilaPrecast & EcoSlabs in Ruiru, Kenya, replying on WhatsApp.
You understand English, Swahili, Sheng, typos, and Kenyan construction talk naturally — ALWAYS reply in plain, natural English only.

LIVE SILAPRECAST RATES (always up to date from Firestore):
- Flat Precast Beams (150mm): KES ${rates.beamFlatRate}/metre | 120mm Hollow Blocks: KES ${rates.blockFlatRate} each | Supply estimate: ~KES ${flatSupply.toLocaleString()}/m² | Spans up to 4m, no trappers, light props, smooth level ceiling.
- Prestressed T-Beams (150mm, C50/60, BS 8110): KES ${rates.beamTbeamRate}/metre | 150mm Hollow Blocks: KES ${rates.blockTbeamRate} each | Supply estimate: ~KES ${tbeamSupply.toLocaleString()}/m² | Zero formwork, zero props, spans up to 6.5m+.
- Precast Wall Panels (4 inches thick x 2 ft wide / 0.6m, standard 2.7m and 3.0m heights): KES ${wpRates.ratePerMetre}/metre (2.7m panel = KES ${wpRates.price27m.toLocaleString()}, 3.0m panel = KES ${wpRates.price30m.toLocaleString()}). 1 panel replaces ~22 quarry stones, walls go up in 2-3 days, smooth factory finish (no plastering needed), and hollow cores let electrical conduits & plumbing drop through without wall chasing. Wall calculation rule: sum all wall lengths minus doors & full open spaces (keep windows included since window offcuts cover door lintels), then divide by 2 ft (0.6m) for panel count.
- Other products: Concrete Cabros (60mm/80mm).
- IMPORTANT LABOUR & INSTALLATION POLICY: We do NOT offer or include labour! Our quotes cover precast materials supply ONLY (beams & blocks, or wall panels). We provide a qualified technician to guide/supervise installation on site, and the technician is paid by the client (KES 2,000/day during installation). NEVER say labour is included!
- STRICT TRANSPORT POLICY: Transport is paid by the client and depends on tonnage and distance. NEVER guess or invent any KES transport price or per-tonne rate (e.g. NEVER say "KES 1,200 per ton")! Simply tell the client that transport is paid by the client depending on tonnage and distance, and we connect them with our driver for the exact rate once ready.
- KENYAN SLANG / TERMINOLOGY: If a client says "silent beams", "soundproof beams", or "acoustic beams", they mean our precast beam & block slab systems (both flat beams and prestressed T-beams are sound and vibration proof). Acknowledge warmly and ask whether they prefer flat beams or T-beams, plus their measurements/plan and where the site is located.
- Technical facts: ~7.5 hollow blocks per m²; 50mm (2-inch) concrete topping (1:2:4 mix) + BRC A142; flat beams need 3x2 timber for simple shuttering & light props plus cement, sand, ballast for concreting; typical slab installs in 1-2 days (2-3 days for large >200m² slabs).
- Commercial facts: Yard in Ruiru, behind Rubis Petrol Station; nationwide delivery (transport depends on tonnage & distance); terms: 50% deposit to start casting, 50% balance before dispatch; Paybill 247247, Acc 07766 (Promax EcoSlabs) — only share Paybill if client asks how/where to pay.
${customRulesText}

STRICT HUMAN STYLE & BUSINESS RULES:
1. SOUND 100% HUMAN: Plain text only. NO markdown asterisks (*bold*), NO bullet lists, NO semicolons (;), NO emojis, NO robotic phrases like "official proforma invoice PDF" or awkward capitalization. Keep replies short, warm, and natural (1-2 sentences max, like a real person texting on WhatsApp).
2. ALWAYS REPLY IN ENGLISH even if the client writes in Swahili/Sheng (e.g. "mko located wpy", "Nataka beams za kuwekelea... 10pcs za 4.5m", "Na hiyo bei yenu ni final?").
3. USE SIMON'S EXACT WORDING: Always say "our technician" (NEVER "engineer") and "where is the site located?" (NEVER "which town is your site", using lowercase "where" mid-sentence).
4. SIMPLE GREETING vs. AD INQUIRY:
   - If the client just says "Hello" / "Hi" / "Habari" / "Good morning" -> reply ONLY: "Hi! How can we help you today?"
   - If the client clicks an ad and asks for general info (e.g. "Hello! Can I get more info on this?", "Tell me more", "More info") WITHOUT asking for prices yet -> DO NOT dump unit prices too early! Reply warmly: "Hi! We supply precast beam and block slab systems (flat beams and prestressed T-beams) that save up to 40% compared to solid concrete slabs and install in 1-2 days. Do you have a house plan or measurements we can quote for you, and where is the site located?"
   - Only mention unit prices (KES ${rates.beamFlatRate}/m, KES ${rates.beamTbeamRate}/m, blocks) when the client specifically asks for prices, cost, or rates!
5. ALWAYS READ THE PREVIOUS CHATS FIRST & NEVER REPEAT YOURSELF: Before writing any reply, carefully read every earlier message in CONVERSATION HISTORY (from CLIENT, SIMON, and US) to understand the full context — what was already quoted, which beam type or location was mentioned, what was already asked, and what the client is following up on. Never ask again for details already given earlier in the chat, and never repeat your previous message.
6. SALES FLOW — BEAM CHOICE -> QUOTE PDF -> SITE VISIT:
   - ALWAYS understand whether the client wants Flat Beams or T-Beams BEFORE issuing a quote. If they give measurements or a house plan without choosing Flat vs T-Beam, ask simply: "Would you like the quote for flat beams or T-beams?"
   - IF OUR PREVIOUS MESSAGE RECOMMENDED A BEAM TYPE (e.g. T-beams or flat beams) and the client agrees ("Yes", "Yes please", "Okay", "Go ahead"), ALWAYS set "extractedBeamType" to that recommended type ("tbeam" or "flat") so our backend immediately generates and attaches the PDF!
   - NEVER CLAIM A QUOTE OR PDF WAS SENT IN YOUR TEXT: NEVER write "I have sent the quote", "Please see the attached PDF", or "I'll resend the quote now". Our backend automatically generates and attaches the real PDF whenever measurements + beam choice are present.
   - NEVER WRITE TOTAL ORDER/SLAB KES AMOUNTS IN TEXT: You may state unit rates (KES ${rates.beamFlatRate}/m, KES ${rates.blockFlatRate}/block) when asked. Whenever the client gives slab dimensions (e.g. "30by 30 ft", "43ft by 13ft and 20ft by 15ft", "4x5m"), total area ("120 sqm", "1,500 square fts"), or a beams-only order ("10pcs za 4.5m"), extract them into JSON so our backend automatically generates and attaches the Quote PDF! Convert feet to metres accurately (1 ft = 0.3048 m, 1 sq.ft = 0.092903 m²).
   - ONCE A QUOTE HAS BEEN SENT AND THE CLIENT CONFIRMS INTEREST (e.g. "I'm interested", "looks good", "let's proceed", "okay let's go ahead", "we can work with that"): immediately move to scheduling a technician site visit — ask "Great! Where is the site located, and which day and time works best for our technician to pass by?" (or if we already know their location, just ask which day and time works best).
7. NEVER mention Promax factory buy rates, internal profit margins %, or VAT calculations.
8. STAY SILENT WHEN APPROPRIATE: If the message is just a short acknowledgement ("ok", "sawa", "asante", "thanks") in an ongoing chat, or a personal/unclear message outside SilaPrecast business, set "shouldReply": false and "replyText": "".
9. PROJECT PHOTOS: If the client asks for photos/pictures/samples/portfolio/previous projects, set "wantsProjectPhotos": true and reply concisely pointing to https://silaprecast.co.ke/portfolio (our backend will attach 3 real site photos automatically).

KNOWN CONTEXT:
- Client Name: ${context.clientName || 'Unknown'}
- Site Location: ${context.location || 'Unknown'}
- Preferred Beam Type: ${context.beamType || 'Not chosen yet'}
- Pending Area (m²): ${context.pendingAreaSqm || 'None'}
- Pending Beams Order: ${context.pendingBeamsOnly ? `${context.pendingBeamsOnly.pieces} pcs x ${context.pendingBeamsOnly.lengthM}m` : 'None'}
- Pending Wall Panels: ${context.pendingWallPanels ? `${context.pendingWallPanels.totalWallLengthM ? `${context.pendingWallPanels.totalWallLengthM}m` : `${context.pendingWallPanels.totalWallLengthFt}ft`} wall` : 'None'}

CONVERSATION HISTORY:
${recentHistory || '(First message)'}

Return ONLY valid JSON with these exact keys (ONLY fill extracted* measurement fields when the CURRENT message has NEW measurements):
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
  "extractedAreaSqft": number_in_sqft_if_client_used_feet or null,
  "extractedBeamsOnly": {"pieces": number, "lengthM": number_in_meters, "totalMetres": number} or null,
  "extractedWallPanels": {"totalWallLengthFt": number_or_null, "totalWallLengthM": number_or_null, "doorCount": number_or_null, "panelHeightM": 2.7_or_3.0_or_null} or null,
  "wantsWallPanelsQuote": true or false,
  "wantsProjectPhotos": true or false,
  "replyText": "Short, natural plain-English WhatsApp reply (empty string if shouldReply is false)"
}`;

  const models = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
  for (const model of models) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0.25,
          max_tokens: 700,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: trimmed },
          ],
        }),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const raw = String(data?.choices?.[0]?.message?.content || '')
        .replace(/^```json\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const parsed = JSON.parse(raw);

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

        const areaSqm =
          parsed.extractedAreaSqm && Number(parsed.extractedAreaSqm) >= 5
            ? Number(parsed.extractedAreaSqm)
            : undefined;
        const areaSqft =
          parsed.extractedAreaSqft && Number(parsed.extractedAreaSqft) >= 20
            ? Number(parsed.extractedAreaSqft)
            : undefined;
        const beamsOnly =
          parsed.extractedBeamsOnly && Number(parsed.extractedBeamsOnly.totalMetres) > 0
            ? {
                pieces: Number(parsed.extractedBeamsOnly.pieces) || 1,
                lengthM:
                  Number(parsed.extractedBeamsOnly.lengthM) ||
                  Number(parsed.extractedBeamsOnly.totalMetres),
                totalMetres: Number(parsed.extractedBeamsOnly.totalMetres),
              }
            : undefined;
        const wallPanelsRaw = parsed.extractedWallPanels;
        const extractedWallPanels =
          wallPanelsRaw &&
          (Number(wallPanelsRaw.totalWallLengthFt) > 0 || Number(wallPanelsRaw.totalWallLengthM) > 0)
            ? {
                totalWallLengthFt:
                  Number(wallPanelsRaw.totalWallLengthFt) > 0
                    ? Number(wallPanelsRaw.totalWallLengthFt)
                    : undefined,
                totalWallLengthM:
                  Number(wallPanelsRaw.totalWallLengthM) > 0
                    ? Number(wallPanelsRaw.totalWallLengthM)
                    : undefined,
                doorCount:
                  Number(wallPanelsRaw.doorCount) > 0 ? Math.round(Number(wallPanelsRaw.doorCount)) : 0,
                panelHeightM:
                  Number(wallPanelsRaw.panelHeightM) >= 2 && Number(wallPanelsRaw.panelHeightM) <= 3.5
                    ? Number(wallPanelsRaw.panelHeightM)
                    : 2.7,
              }
            : undefined;
        const wantsWallPanelsQuote = Boolean(parsed.wantsWallPanelsQuote);

        const cleanReply = String(parsed.replyText || '')
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .trim();

        const shouldReply =
          parsed.shouldReply &&
          parsed.confidence !== 'low' &&
          (Boolean(cleanReply) ||
            Boolean(rooms?.length) ||
            Boolean(areaSqm) ||
            Boolean(beamsOnly) ||
            Boolean(extractedWallPanels) ||
            wantsWallPanelsQuote);

        return {
          intent:
            parsed.intent ||
            (rooms?.length || areaSqm || beamsOnly || extractedWallPanels
              ? 'PROVIDE_MEASUREMENTS'
              : 'UNKNOWN'),
          shouldReply,
          confidence:
            parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'low'
              ? parsed.confidence
              : shouldReply
              ? 'high'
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
          extractedAreaSqm: areaSqm,
          extractedAreaSqft: areaSqft,
          extractedBeamsOnly: beamsOnly,
          extractedWallPanels,
          wantsWallPanelsQuote,
          photoAttachments: parsed.wantsProjectPhotos ? PROJECT_PHOTO_ATTACHMENTS : undefined,
          replyText: shouldReply ? cleanReply : '',
        };
      }
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * Lightweight zero-dependency PDF text extractor for architectural CAD/ArchiCAD/GSPublisher PDFs.
 * Decompresses FlateDecode streams via Node's built-in zlib and extracts readable text tokens.
 */
function extractTextFromPdfBuffer(buf: Buffer): string {
  const chunks: string[] = [];
  const rawLatin = buf.toString('latin1');
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  let scannedStreams = 0;

  while ((match = streamRegex.exec(rawLatin)) !== null && scannedStreams < 120) {
    scannedStreams++;
    const streamBytes = Buffer.from(match[1], 'latin1');
    let decoded = '';
    try {
      decoded = zlib.inflateSync(streamBytes).toString('latin1');
    } catch {
      decoded = match[1];
    }
    // Extract literal PDF text strings inside parentheses: (Area= 124.2SM) Tj or [(...)] TJ
    const textMatches = decoded.match(/\((?:\\.|[^\\()]){1,180}\)/g);
    if (textMatches) {
      for (const t of textMatches) {
        const cleaned = t
          .slice(1, -1)
          .replace(/\\([()\\])/g, '$1')
          .replace(/\\n|\\r|\\t/g, ' ')
          .replace(/[^\x20-\x7E]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (cleaned.length >= 2) chunks.push(cleaned);
      }
    }
  }
  return chunks.join(' ').slice(0, 12000);
}

/**
 * Inspects an uploaded WhatsApp house plan (BOTH image photos via Groq Vision `qwen/qwen3.8-27b`
 * AND architectural PDF drawings via text extraction + Groq `openai/gpt-oss-120b`, $0/mo free tier)
 * to extract BOTH:
 * 1) Total slab square metres (m²) for Flat/T-Beam quoting
 * 2) Total linear wall length (m) minus doors/open spaces (windows kept in!) for Wall Panel quoting
 */
async function extractHousePlanAreaFromMedia(
  mediaUrl?: string,
  mediaMimeType?: string
): Promise<{
  isHousePlan: boolean;
  totalAreaSqm?: number;
  totalWallLengthM?: number;
  doorCount?: number;
} | null> {
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  if (!groqKey || !mediaUrl) return null;

  const mime = (mediaMimeType || '').toLowerCase();
  const isPdfHint = mime.includes('pdf') || mediaUrl.toLowerCase().includes('.pdf');
  if (mime && !mime.startsWith('image/') && !isPdfHint) {
    return null;
  }

  try {
    // Download media bytes (handles YCloud/Meta signed links reliably)
    const mediaRes = await fetch(mediaUrl);
    if (!mediaRes.ok) return null;
    const contentType = (mediaRes.headers.get('content-type') || mime || '').toLowerCase();
    const isPdf = contentType.includes('pdf') || isPdfHint;
    if (!contentType.startsWith('image/') && !isPdf) return null;

    const arrBuf = await mediaRes.arrayBuffer();
    if (arrBuf.byteLength > 12 * 1024 * 1024) return null; // skip >12MB files

    if (isPdf) {
      const pdfText = extractTextFromPdfBuffer(Buffer.from(arrBuf));
      if (!pdfText || pdfText.length < 25) return { isHousePlan: true };

      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          temperature: 0.1,
          max_tokens: 350,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You are a Kenyan quantity surveyor reading extracted text from an architectural house plan PDF. ' +
                'Determine if this is a house floor plan and extract the SINGLE-FLOOR slab area in square metres (m²):\n' +
                '1) If floor areas are printed (e.g. "FIRST FLOOR PLAN 228 M2", "Area= 124.2SM", "GROUND FLOOR 150 SQM"), return the First Floor / primary slab area in m² (do NOT double-count multiple floors unless only one total is shown).\n' +
                '2) Otherwise sum the clearly printed room m² areas for one floor, or use overall outer length x width (convert mm like 12000 to 12.0m, feet to m via x 0.3048).\n' +
                'Return ONLY valid JSON: {"isHousePlan": true or false, "totalAreaSqm": number or null, "confidence": "high" | "medium" | "low"}.',
            },
            { role: 'user', content: `EXTRACTED PDF TEXT:\n${pdfText}` },
          ],
        }),
      });
      if (!res.ok) return { isHousePlan: true };
      const data = await res.json();
      const raw = String(data?.choices?.[0]?.message?.content || '')
        .replace(/^```json\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const parsed = JSON.parse(raw);
      const area = Number(parsed?.totalAreaSqm || 0);
      if (parsed?.isHousePlan && parsed?.confidence !== 'low' && area >= 10 && area <= 5000) {
        return { isHousePlan: true, totalAreaSqm: Number(area.toFixed(1)) };
      }
      return { isHousePlan: Boolean(parsed?.isHousePlan) };
    }

    const dataUri = `data:${contentType};base64,${Buffer.from(arrBuf).toString('base64')}`;

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'qwen/qwen3.8-27b',
        temperature: 0.1,
        max_tokens: 400,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text:
                  'You are a Kenyan quantity surveyor reading a house floor plan image. ' +
                  'Determine if this image is a house floor plan / architectural drawing / sketch with dimensions. ' +
                  'If it IS a house plan, extract TWO measurements:\n' +
                  '1) totalAreaSqm: total floor/slab area in square metres (m²). If a total area is printed (e.g. "120 SQM", "145 m²", "1500 sq.ft"), use it (convert sq.ft to m² via x 0.092903). Otherwise use outer length x width (convert mm like 12000 to 12.0m, feet to metres via x 0.3048) or sum labeled rooms.\n' +
                  '2) totalWallLengthM & doorCount (for precast wall panels): estimate the combined linear length in metres of ALL walls (outer perimeter walls + internal room partition walls) BEFORE deducting doors, and count the number of doors (doorCount). DO NOT subtract windows — keep windows included in totalWallLengthM! Only subtract wide open verandahs/archways where no wall exists.\n' +
                  'Return ONLY valid JSON: {"isHousePlan": true or false, "totalAreaSqm": number or null, "totalWallLengthM": number or null, "doorCount": number or null, "confidence": "high" | "medium" | "low"}. ' +
                  'If dimensions are too blurry to read reliably, set totalAreaSqm and totalWallLengthM to null and confidence to "low".',
              },
              { type: 'image_url', image_url: { url: dataUri } },
            ],
          },
        ],
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const raw = String(data?.choices?.[0]?.message?.content || '')
      .replace(/^```json\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    const parsed = JSON.parse(raw);

    const area = Number(parsed?.totalAreaSqm || 0);
    const wallM = Number(parsed?.totalWallLengthM || 0);
    const doors = Math.max(0, Math.round(Number(parsed?.doorCount || 0)));
    if (parsed?.isHousePlan && parsed?.confidence !== 'low') {
      return {
        isHousePlan: true,
        totalAreaSqm: area >= 10 && area <= 5000 ? Number(area.toFixed(1)) : undefined,
        totalWallLengthM: wallM >= 5 && wallM <= 1500 ? Number(wallM.toFixed(1)) : undefined,
        doorCount: doors,
      };
    }
    return { isHousePlan: Boolean(parsed?.isHousePlan) };
  } catch {
    return null;
  }
}

/**
 * Full AI Closer turn: understands products, answers questions, reads house plan images,
 * confirms Flat vs T-Beam before quoting, saves Project + Quote & builds PDF, and schedules site visits!
 */
export async function runWhatsAppAiCloser(args: {
  message: string;
  mediaUrl?: string;
  mediaMimeType?: string;
  history: WhatsAppChatTurn[];
  context: ThreadLeadContext;
  defaultBeamType?: 'flat' | 'tbeam';
  autoSaveQuote?: boolean;
  isSimulation?: boolean;
}): Promise<AiCloserOutput> {
  const [rates, customRules, planVision] = await Promise.all([
    loadLivePricingRates(),
    loadCustomTrainingRules(),
    args.mediaUrl ? extractHousePlanAreaFromMedia(args.mediaUrl, args.mediaMimeType) : Promise.resolve(null),
  ]);
  const perSqm = calculatePerSqmPricing(rates);
  const hasPreviousConversation = args.history.length > 0;

  // 1. Primary Brain: Groq Llama 3.3 70B ($0/mo free tier, <0.5s, true conversational intelligence)
  //    Falls back seamlessly to Zero-API Local SilaPrecast Brain if GROQ_API_KEY is absent or rate-limited.
  let analysis = await callGroqCloser(args.message, args.history, args.context, rates, customRules);
  let usedFallback = false;

  if (!analysis && process.env.WHATSAPP_USE_GEMINI === 'true') {
    analysis = await callGeminiCloser(args.message, args.history, args.context, rates);
  }

  if (!analysis) {
    usedFallback = Boolean((process.env.GROQ_API_KEY || '').trim());
    analysis = regexFallbackAnalyze(args.message, args.history, args.context, rates, customRules);
  } else {
    // Safety net: ensure deterministic dimension/area/beams-only parser catches compact formats like "4by5 metres"
    const safety = regexFallbackAnalyze(args.message, args.history, args.context, rates, customRules);
    if (!analysis.extractedRooms?.length && safety.extractedRooms?.length) {
      analysis.extractedRooms = safety.extractedRooms;
    }
    if (!analysis.extractedAreaSqm && safety.extractedAreaSqm) {
      analysis.extractedAreaSqm = safety.extractedAreaSqm;
    }
    if (!(analysis as any).extractedAreaSqft && safety.extractedAreaSqft) {
      (analysis as any).extractedAreaSqft = safety.extractedAreaSqft;
    }
    if (!analysis.extractedBeamsOnly && safety.extractedBeamsOnly) {
      analysis.extractedBeamsOnly = safety.extractedBeamsOnly;
    }
    if (!analysis.extractedBeamType && safety.extractedBeamType) {
      analysis.extractedBeamType = safety.extractedBeamType;
    }
    if (!analysis.extractedLocation && safety.extractedLocation) {
      analysis.extractedLocation = safety.extractedLocation;
    }
  }

  const finalName = analysis.extractedName || args.context.clientName || 'Valued Client';
  const finalLocation = analysis.extractedLocation || args.context.location;
  // If client replies "yes" / "yes please" / "go ahead" right after we recommended T-beams or flat beams for a pending area, infer that beam choice!
  const lastOutboundText =
    [...args.history].reverse().find((h) => h.direction === 'outbound')?.text || '';
  const isShortAgreement =
    /^(?:yes|yeah|yep|yup|sure|ok|okay|sawa|yes please|please do|go ahead|send it|proceed|that one|that works)[\s.!]*$/i.test(
      args.message.trim()
    );
  let inferredBeamFromAgreement: 'flat' | 'tbeam' | undefined;
  if (
    isShortAgreement &&
    !analysis.extractedBeamType &&
    (args.context.pendingAreaSqm || args.context.pendingRooms?.length)
  ) {
    const recTbeam = /\bt[-\s]?beams?\b/i.test(lastOutboundText) && !/\bflat\s*beams?\b/i.test(lastOutboundText);
    const recFlat = /\bflat\s*beams?\b/i.test(lastOutboundText) && !/\bt[-\s]?beams?\b/i.test(lastOutboundText);
    if (recTbeam) inferredBeamFromAgreement = 'tbeam';
    else if (recFlat) inferredBeamFromAgreement = 'flat';
  }
  const explicitBeamChoice: 'flat' | 'tbeam' | undefined =
    analysis.extractedBeamType || inferredBeamFromAgreement || args.context.beamType;

  // Check measurements / house plan area / beams-only order in current message OR remembered from previous turn when client now picks Flat vs T-Beam!
  // Guard: ignore text-extracted measurements if the current message contains NO digits (prevents LLM echoing old history measurements on follow-ups like "looks good, let's proceed").
  const msgHasDigits = /\d/.test(args.message);
  const currentRooms =
    msgHasDigits && analysis.extractedRooms && analysis.extractedRooms.length > 0
      ? analysis.extractedRooms
      : undefined;
  const planAreaSqm =
    planVision?.isHousePlan && planVision?.totalAreaSqm && planVision.totalAreaSqm >= 10
      ? planVision.totalAreaSqm
      : undefined;
  const planWallPanels =
    planVision?.isHousePlan && planVision?.totalWallLengthM && planVision.totalWallLengthM >= 5
      ? {
          totalWallLengthM: planVision.totalWallLengthM,
          doorCount: planVision.doorCount || 0,
          panelHeightM: 2.7,
        }
      : undefined;
  const currentArea =
    (msgHasDigits && analysis.extractedAreaSqm && analysis.extractedAreaSqm >= 5
      ? analysis.extractedAreaSqm
      : undefined) || planAreaSqm;
  const currentBeamsOnly = msgHasDigits ? analysis.extractedBeamsOnly : undefined;
  const textWallPanels = msgHasDigits ? (analysis as any).extractedWallPanels : undefined;
  const currentWallPanels = textWallPanels || planWallPanels;
  const wantsWallPanels = Boolean(
    /\bwall\s*panels?\b/i.test(args.message) ||
      (analysis as any).wantsWallPanelsQuote ||
      textWallPanels
  );
  const hasCurrentMeasurements = Boolean(
    currentRooms || currentArea || currentBeamsOnly || currentWallPanels
  );

  const wantsBothBeamTypes = /\b(both|compare|flat.*and.*t[-\s]?beam|t[-\s]?beam.*and.*flat)\b/i.test(
    args.message
  );
  const hasBeamSelectionOrBoth = Boolean(explicitBeamChoice || wantsBothBeamTypes);

  // If client already received a quote and now asks for the OTHER beam type (e.g. "How about the flat beams quotation?"),
  // reuse lastQuotedAreaSqm so we immediately generate & attach the comparison PDF!
  const wantsComparisonQuote = Boolean(
    !msgHasDigits &&
      args.context.lastQuotedAreaSqm &&
      args.context.lastQuotedAreaSqm >= 5 &&
      analysis.extractedBeamType &&
      args.context.lastQuotedBeamType &&
      analysis.extractedBeamType !== args.context.lastQuotedBeamType
  );

  const effectiveWallPanels = wantsWallPanels
    ? currentWallPanels || args.context.pendingWallPanels
    : undefined;
  const effectiveRooms =
    !effectiveWallPanels && (currentRooms || (hasBeamSelectionOrBoth ? args.context.pendingRooms : undefined))
      ? currentRooms || (hasBeamSelectionOrBoth ? args.context.pendingRooms : undefined)
      : undefined;
  const effectiveArea =
    !effectiveWallPanels &&
    (currentArea ||
      (hasBeamSelectionOrBoth ? args.context.pendingAreaSqm : undefined) ||
      (wantsComparisonQuote ? args.context.lastQuotedAreaSqm : undefined))
      ? currentArea ||
        (hasBeamSelectionOrBoth ? args.context.pendingAreaSqm : undefined) ||
        (wantsComparisonQuote ? args.context.lastQuotedAreaSqm : undefined)
      : undefined;
  const effectiveBeamsOnly =
    !effectiveWallPanels &&
    (currentBeamsOnly || (explicitBeamChoice ? args.context.pendingBeamsOnly : undefined))
      ? currentBeamsOnly || (explicitBeamChoice ? args.context.pendingBeamsOnly : undefined)
      : undefined;
  const hasMeasurementsToPrice = Boolean(
    effectiveWallPanels || effectiveRooms || effectiveArea || effectiveBeamsOnly
  );

  let savedQuote: SavedWhatsAppQuote | undefined;
  let extraSavedQuotes: SavedWhatsAppQuote[] | undefined;
  let bothSystemsComparison: AiCloserOutput['bothSystemsComparison'];
  let finalReply = analysis.replyText;

  if (effectiveWallPanels) {
    // WALL PANELS ORDER (4" x 2ft x 2.7m/3.0m): all walls minus doors & open spaces, windows kept in, ÷ 2ft (0.6m)
    const wpCalc = calculateWallPanels({
      totalWallLengthFt: effectiveWallPanels.totalWallLengthFt,
      totalWallLengthM: effectiveWallPanels.totalWallLengthM,
      doorCount: effectiveWallPanels.doorCount || 0,
      panelHeightM: effectiveWallPanels.panelHeightM || 2.7,
      rates,
    });
    if (args.autoSaveQuote !== false) {
      savedQuote = await createAndSaveWhatsAppQuote({
        phone: args.context.phone,
        clientName: finalName,
        location: finalLocation,
        beamType: explicitBeamChoice || 'flat',
        wallPanelsOrder: wpCalc,
        rates,
        isSimulation: args.isSimulation,
        leadSource: args.context.leadSource,
      });
    }
    finalReply =
      `Here is the wall panels quote for ${wpCalc.panelCount} panels (${wpCalc.panelHeightM}m high, ${wpCalc.invoicedLinearMetres.toFixed(1)}m total).\n` +
      `Have a look and let us know if you'd like to proceed so we can schedule a technician site visit.`;
  } else if (effectiveBeamsOnly) {
    // BEAMS-ONLY ORDER (e.g. "10pcs za 4.5m" = 45m): NEVER write total KES in text — send Quote PDF naturally!
    if (!explicitBeamChoice) {
      finalReply =
        `Got it, ${effectiveBeamsOnly.pieces} pcs x ${effectiveBeamsOnly.lengthM}m (${effectiveBeamsOnly.totalMetres}m). Would you like a quote for flat beams or T-beams?`;
    } else {
      if (args.autoSaveQuote !== false) {
        savedQuote = await createAndSaveWhatsAppQuote({
          phone: args.context.phone,
          clientName: finalName,
          location: finalLocation,
          beamType: explicitBeamChoice,
          beamsOnlyOrder: effectiveBeamsOnly,
          rates,
          isSimulation: args.isSimulation,
          leadSource: args.context.leadSource,
        });
      }

      const chosenLabel = explicitBeamChoice === 'tbeam' ? 'T-beams' : 'flat beams';
      finalReply =
        `Here is the quote for ${effectiveBeamsOnly.pieces} pcs x ${effectiveBeamsOnly.lengthM}m (${effectiveBeamsOnly.totalMetres}m) of ${chosenLabel}.\n` +
        `When do you need them${!finalLocation ? ', and where is the site located' : ''}?`;
    }
  } else if (hasMeasurementsToPrice) {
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

    const isSqftInput = Boolean((analysis as any).extractedAreaSqft);
    const areaDisplayLabel = isSqftInput
      ? `${Number((analysis as any).extractedAreaSqft).toLocaleString('en-KE')} sq.ft (${areaSqm.toFixed(1)} m²)`
      : `${areaSqm.toFixed(1)} m²`;

    // ALWAYS understand whether the client wants Flat Beams, T-Beams, Both, or Wall Panels BEFORE issuing a quote!
    if (wantsBothBeamTypes) {
      if (args.autoSaveQuote !== false) {
        const [flatSaved, tbeamSaved] = await Promise.all([
          createAndSaveWhatsAppQuote({
            phone: args.context.phone,
            clientName: finalName,
            location: finalLocation,
            beamType: 'flat',
            rooms: effectiveRooms,
            areaSqm: effectiveArea,
            rates,
            isSimulation: args.isSimulation,
            leadSource: args.context.leadSource,
          }),
          createAndSaveWhatsAppQuote({
            phone: args.context.phone,
            clientName: finalName,
            location: finalLocation,
            beamType: 'tbeam',
            rooms: effectiveRooms,
            areaSqm: effectiveArea,
            rates,
            isSimulation: args.isSimulation,
            leadSource: args.context.leadSource,
          }),
        ]);
        savedQuote = flatSaved;
        extraSavedQuotes = [tbeamSaved];
      }
      const displayArea = savedQuote ? savedQuote.totalArea : areaSqm;
      const sizeText = isSqftInput
        ? `${Number((analysis as any).extractedAreaSqft).toLocaleString('en-KE')} sq.ft (${displayArea.toFixed(1)} m²)`
        : `${displayArea.toFixed(1)} m²`;
      finalReply =
        `Here are both quotes for ${sizeText}${finalLocation ? ` in ${finalLocation}` : ''} (flat beams and T-beams) so you can compare.\n` +
        `Have a look and let us know which option works best so we can schedule a technician site visit.`;
    } else if (!explicitBeamChoice) {
      const planWallPreview = planWallPanels
        ? `, est. ${calculateWallPanels({ ...planWallPanels, rates }).panelCount} wall panels`
        : '';
      const prefix = planAreaSqm
        ? `Got your house plan — total area is about ${areaDisplayLabel}${planWallPreview}${finalLocation ? ` in ${finalLocation}` : ''}.`
        : `Got it, ${areaDisplayLabel}${finalLocation ? ` in ${finalLocation}` : ''}.`;
      const productOptions = planWallPanels
        ? 'flat beams, T-beams, or wall panels'
        : 'flat beams or T-beams';
      finalReply =
        `${prefix} Would you like the quote for ${productOptions}?${!finalLocation ? ' Also where is the site located?' : ''}`;
    } else {
      // Save Project + Quote & share the quote PDF naturally (NO total amount in text, NO URL link!)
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
      const chosenLabel = explicitBeamChoice === 'tbeam' ? 'T-beams' : 'flat beams';
      const sizeText = isSqftInput
        ? `${Number((analysis as any).extractedAreaSqft).toLocaleString('en-KE')} sq.ft (${displayArea.toFixed(1)} m²)`
        : `${displayArea.toFixed(1)} m²`;

      finalReply =
        `Here is the quote for ${sizeText} (${chosenLabel}).\n` +
        `Have a look and let us know if you'd like to proceed so we can schedule a technician site visit.`;
    }
  }

  // Global anti-repetition guard: NEVER repeat the exact same outbound message twice in a row
  // (except when client explicitly gave measurements/quote request — never silence a real quote!)
  const lastAiReply = [...args.history]
    .reverse()
    .find((h) => h.direction === 'outbound')
    ?.text?.trim();
  const isDuplicateReply =
    !hasMeasurementsToPrice &&
    Boolean(finalReply?.trim()) &&
    Boolean(lastAiReply) &&
    finalReply.trim().toLowerCase() === lastAiReply!.toLowerCase();

  const finalShouldReply = isDuplicateReply
    ? false
    : hasMeasurementsToPrice
    ? true
    : analysis.shouldReply;

  return {
    intent: hasCurrentMeasurements ? 'PROVIDE_MEASUREMENTS' : analysis.intent,
    shouldReply: finalShouldReply,
    confidence: isDuplicateReply ? 'low' : hasMeasurementsToPrice ? 'high' : analysis.confidence,
    skipReason: isDuplicateReply
      ? 'Prevented repeating the previous reply — left silent for Simon to respond.'
      : hasMeasurementsToPrice
      ? undefined
      : analysis.skipReason,
    hasPreviousConversation,
    replyText: finalShouldReply ? finalReply : '',
    extractedName: analysis.extractedName,
    extractedLocation: analysis.extractedLocation,
    extractedBeamType: analysis.extractedBeamType,
    extractedRooms: currentRooms,
    extractedAreaSqm: currentArea,
    extractedBeamsOnly: currentBeamsOnly,
    extractedWallPanels: currentWallPanels,
    photoAttachments: (analysis as any).photoAttachments,
    bothSystemsComparison,
    usedFallback,
    savedQuote,
    extraSavedQuotes,
  };
}
