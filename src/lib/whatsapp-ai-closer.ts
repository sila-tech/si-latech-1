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
import { extractAppointmentDate, extractCastingSignals } from './hot-deals';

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
    wallMode?: 'house' | 'perimeter';
    totalWallLengthFt?: number;
    totalWallLengthM?: number;
    plotLengthFt?: number;
    plotWidthFt?: number;
    plotLengthM?: number;
    plotWidthM?: number;
    sidesCount?: number;
    gateWidthM?: number;
    doorCount?: number;
    panelHeightM?: number;
  };
  lastQuotedAreaSqm?: number;
  lastQuotedBeamType?: 'flat' | 'tbeam';
  hasUploadedPlan?: boolean;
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
    wallMode?: 'house' | 'perimeter';
    totalWallLengthFt?: number;
    totalWallLengthM?: number;
    plotLengthFt?: number;
    plotWidthFt?: number;
    plotLengthM?: number;
    plotWidthM?: number;
    sidesCount?: number;
    gateWidthM?: number;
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
  notifyTeam?: boolean;
  notifyTeamReason?: 'SITE_VISIT' | 'NEEDS_TEAM' | 'CALL_REQUEST' | 'HOUSE_PLAN' | 'HOT_SLAB_DEAL';
  notifyTeamSummary?: string;
  extractedAppointmentDate?: string;
  extractedCastingTimeline?: string;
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
    wallPanelWeightKgPerM: 130 / 3,
    hColumnRate: 3500,
    cChannelRate: 1100,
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

  // Detect room dimensions: e.g. "4x5", "4.5m by 3.2m", "30by 30 ft", "100 by 100ff", "1465*8000" (mm!)
  // KENYAN SMART-UNITS RULE:
  // 1) If any side >= 500 OR explicit mm/millimetres -> MILLIMETRES (÷ 1000 per side)!
  // 2) Recognize feet typos/shorthand directly: ft, fts, feet, feets, foot, ff, f, '
  // 3) If NO explicit unit and any side is 8..499 (e.g. "18 by 24", "34 x 28", "10 by 10"),
  //    count them as FEET automatically (× 0.3048) and notify the customer to confirm if they meant metres!
  const roomMatches = Array.from(
    message.matchAll(
      /(\d+(?:\.\d+)?)\s*(mm|millimet(?:er|re)s?|m|meters?|metres?|ft|fts|feets?|foot|ff|f|')?\s*(?:x|×|by|\*)\s*(\d+(?:\.\d+)?)\s*(mm|millimet(?:er|re)s?|m|meters?|metres?|ft|fts|feets?|foot|ff|f|')?/gi
    )
  );
  const msgHasExplicitMm = /\b(mm|millimet(?:er|re)s?)\b|\d\s*mm\b/i.test(message);
  const msgHasExplicitMetres = !msgHasExplicitMm && (/\b(m|meters?|metres?|sqm|m2|m²)\b|\d\s*m\b/i.test(message));
  const msgHasExplicitFeet = /\b(ft|fts|feets?|foot|sqft|sq\.?\s*ft)\b|\d\s*(?:ft|fts|ff|f|')(?=\b|[^a-z]|$)/i.test(message);
  const assumeBareDimsAsMm =
    roomMatches.length > 0 &&
    (msgHasExplicitMm || roomMatches.some((m) => Math.max(parseFloat(m[1]), parseFloat(m[3])) >= 500));
  const assumeBareDimsAsFeet =
    roomMatches.length > 0 &&
    !assumeBareDimsAsMm &&
    !msgHasExplicitMetres &&
    !msgHasExplicitFeet &&
    roomMatches.some((m) => Math.max(parseFloat(m[1]), parseFloat(m[3])) >= 8);

  const extractedRooms: Array<{ name: string; length: number; width: number }> = [];
  let hasFeetRooms = false;
  let totalRawSqftFromRooms = 0;
  roomMatches.forEach((m, idx) => {
    let a = parseFloat(m[1]);
    let b = parseFloat(m[3]);
    const isMm =
      assumeBareDimsAsMm ||
      /mm|millimet/i.test(m[2] || '') ||
      /mm|millimet/i.test(m[4] || '') ||
      Math.max(a, b) >= 500;
    const isFeet =
      !isMm &&
      (/ft|fts|feet|foot|ff|^f$|'/i.test(m[2] || '') ||
        /ft|fts|feet|foot|ff|^f$|'/i.test(m[4] || '') ||
        msgHasExplicitFeet ||
        assumeBareDimsAsFeet);
    if (isMm) {
      a = Number((a / 1000).toFixed(2));
      b = Number((b / 1000).toFixed(2));
    } else if (isFeet) {
      hasFeetRooms = true;
      totalRawSqftFromRooms += a * b;
      a = Number((a * 0.3048).toFixed(2));
      b = Number((b * 0.3048).toFixed(2));
    }
    if (a >= 0.5 && a <= 60 && b >= 0.5 && b <= 60) {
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
    extractedAreaSqft = Math.round(totalRawSqftFromRooms);
    extractedAreaSqm = Number((totalRawSqftFromRooms * 0.092903).toFixed(2));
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
      replyText: `We supply flat precast beams, prestressed T-beams, hollow blocks, precast wall panels (house walling and perimeter fences), and cabros. What are you working on?`,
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

  // Real-client pattern: Client asks what other materials are needed / what else is added / is everything included
  if (
    /\b(other\s*materials?|what\s*else\s*(?:is\s*(?:needed|added|required)|do\s*i\s*need)|after\s*installing\s*(?:these|them|beams)|additional\s*materials?|extra\s*materials?|everything\s*included|all\s*inclusive|inclusive\s*of\s*everything)\b/i.test(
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
      replyText: `Our quote covers precast beams and hollow blocks supply only. On site you will also need BRC mesh A142, cement, sand, and ballast for the 50mm concrete topping (plus 3x2 timber and props for flat beams, or zero formwork for T-beams), transport, and our technician paid directly by you on site.`,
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

  if (/\b(kugorog\w*|korog\w*|gorog\w*|topping|screed|brc|a142|chuma|concrete\s*mix)\b/i.test(lower)) {
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `Yes, after laying the beams and hollow blocks you pour a 50mm (2-inch) concrete topping (1:2:4 mix) with BRC A142 mesh on top.`,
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
      replyText: `Flat beams span up to 6m (with light props) and single T-beams span up to 4.2m with zero formwork (above 4.2m we double the T-beams). Share your house plan if you'd like us to check your spans.`,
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

  // Client asks for project photos / videos / samples / portfolio / previous work / beam visuals
  // NEVER trigger on system media placeholders like "[Client sent a photo/plan]"!
  const cleanedLowerForVisuals = lower
    .replace(/^\[client sent a (?:photo\/plan|document|voice note|location)(?::\s*)?/i, '')
    .replace(/\]$/, '')
    .trim();
  if (
    cleanedLowerForVisuals &&
    /\b(photos?|pictures?|pics?|picha|images?|videos?|samples?|portfolio|projects?\s*(?:you\s*have\s*done|done|completed)|previous\s*(?:work|projects?)|past\s*projects?|show\s*me\s*(?:your\s*)?(?:work|projects?|beams?|slabs?)|see\s+(?:this|these|the)\s*(?:beams?|blocks?|slabs?|floors?))\b/i.test(
      cleanedLowerForVisuals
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

  if (/\b(wall\s*panels?|perimeter\s*wall|boundary\s*wall|fenc\w*|h[-\s]?columns?|c[-\s]?channels?)\b/i.test(lower) && !/\b(beam|t-?beam|flat\s*beam|slab|block)\b/i.test(lower)) {
    const wp = resolveWallPanelRates(rates);
    if (/\b(perimeter|boundary|fenc\w*|compound|plot|gate|h[-\s]?columns?)\b/i.test(lower)) {
      return {
        intent: 'PRODUCT_INFO',
        shouldReply: true,
        confidence: 'high',
        extractedName,
        extractedLocation: extractedLocation || historyLocation,
        extractedBeamType,
        replyText: `Yes, we supply precast perimeter walls: 3m sections with 4 horizontal panels at KES ${wp.ratePerMetre}/m plus H-columns at KES ${wp.hColumnRate.toLocaleString()} each (2 at every corner, counted up to the gate). Share your plot size or wall length and where the site is located so we can quote.`,
      };
    }
    if (/\b(house|room|bedsitter|bungalow|c[-\s]?channels?|partition)\b/i.test(lower)) {
      return {
        intent: 'PRODUCT_INFO',
        shouldReply: true,
        confidence: 'high',
        extractedName,
        extractedLocation: extractedLocation || historyLocation,
        extractedBeamType,
        replyText: `Yes, we supply precast house wall panels (4" x 2ft in 2.7m or 3m height) at KES ${wp.ratePerMetre}/m plus 2m C-channels at KES ${wp.cChannelRate.toLocaleString()} each to tie the tops together. Share your house plan or wall length and where the site is located.`,
      };
    }
    return {
      intent: 'PRODUCT_INFO',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `Yes, our precast wall panels are KES ${wp.ratePerMetre}/m. Are they for house walling (vertical panels + C-channels at KES ${wp.cChannelRate.toLocaleString()}) or a perimeter wall / fence (horizontal panels + H-columns at KES ${wp.hColumnRate.toLocaleString()})?`,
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
        `Flat beams (~KES ${flatSupply}/m²) are more budget-friendly with light props and span up to 6m. T-beams (~KES ${tbeamSupply}/m²) need zero formwork or props — single T-beams span up to 4.2m, and above 4.2m we double them. Which one would you like a quote for?`,
    };
  }

  // Client asks for a phone call ("Can you call", "Call me", "Nipigie")
  if (/\b(can\s+you\s+call|call\s+me|please\s+call|nipigie|pigia|give\s+me\s+a\s+call)\b/i.test(lower)) {
    const hasPhone = /^254\d{9}$|^\d{9,15}$/.test(context.phone || '');
    return {
      intent: 'BOOK_INSPECTION',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: hasPhone
        ? `Sure, we can give you a call shortly. What time works best for you?`
        : `Sure, please share your phone number and what time works best to call.`,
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

  // Official SilaPrecast contacts (deterministic so LLM can NEVER echo client's own phone number!)
  if (
    /\b(your\s*contacts?|contacts?\s*(?:details|info|number|kindly|please)|phone\s*number|call\s*number|email\s*address|how\s*(?:do|can)\s*i\s*(?:reach|contact)|get\s*more\s*info\s*on\s*your\s*contacts?)\b/i.test(
      lower
    ) &&
    !/\d\s*(?:x|×|\*|by)\s*\d/i.test(lower)
  ) {
    return {
      intent: 'PRICE_INQUIRY',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `You can reach SilaPrecast & EcoSlabs on +254 185 218 251 (0185 218 251), email sales@silaprecast.co.ke, or visit our factory yard in Ruiru behind Rubis Petrol Station. Share your house plan or slab measurements anytime for a quote.`,
    };
  }

  // Physical beam & hollow block sizes/weights question (never trigger a duplicate quote!)
  if (
    /\b((?:t[-\s]?beam|flat\s*beam|beam|block|hollow\s*(?:block|pot))s?\s*(?:size|sizes|dimensions?|thickness|depth|weight)|size\s+of\s+(?:the\s+)?(?:t[-\s]?beam|flat\s*beam|beam|block|hollow))\b/i.test(
      lower
    ) &&
    !/\d\s*(?:x|×|\*|by)\s*\d/i.test(lower)
  ) {
    return {
      intent: 'PRICE_INQUIRY',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `Prestressed T-beams are 150mm deep x 120mm base (30 kg/m, cut to your room spans) with 150mm hollow blocks (450x200x150mm, 16 kg). Flat beams are 120x60mm (18 kg/m) with 120mm hollow blocks (450x200x120mm, 12 kg).`,
    };
  }

  // Strict single-location rule: SilaPrecast has NO branches outside Ruiru
  if (
    /\b(branch|branches|tawi|matawi|(?:have|got|any)\s+(?:an?\s+)?(?:office|yard|shop|store|depot|factory)\s+in\b|(?:office|yard|shop|depot)\s+in\s+(?!ruiru\b)[a-z]+)\b/i.test(
      lower
    ) ||
    /\b(meru|nakuru|mombasa|kisumu|eldoret|nyeri|nanyuki|machakos|kitengela|naivasha|thika|embu|kericho|kakamega|bungoma|kitale|malindi|kilifi|narok|kajiado|garissa|isiolo|kisii|migori|homabay|siaya|bomet|kapsabet|chuka|karatina|murang'?a)\s*(?:branch|office|yard|contact|shop|number)\b/i.test(
      lower
    )
  ) {
    return {
      intent: 'BOOK_INSPECTION',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation,
      extractedBeamType,
      replyText:
        `We do not have any other branches. Our only factory yard is in Ruiru, behind Rubis Petrol Station, and we deliver nationwide directly from Ruiru. Share your house plan or slab measurements and where the site is located so I can prepare a quote.`,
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
      replyText: `Our only factory yard is in Ruiru, behind Rubis Petrol Station, and we deliver nationwide from Ruiru. Where is the site located?`,
    };
  }

  // Client answered our "Where is the/your site located?" question (even small Kenyan towns/villages like "Kangema, kanorero")
  const lastOutboundText =
    [...history].reverse().find((h) => h.direction === 'outbound')?.text || '';
  const askedForLocation = /where\s+is\s+(?:the|your)\s+site\s+located|site\s+location|which\s+town/i.test(lastOutboundText);
  const askedForSiteVisit = /technician\s+can\s+come|site\s+visit|measurements/i.test(lastOutboundText);
  const hasDayOrTime = /\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|morning|afternoon|evening|next\s*week|this\s*week|\d{1,2}\s*(?:am|pm))\b/i.test(lower);
  const msgTrimmed = message.trim();
  const isShortPlaceReply =
    askedForLocation &&
    !extractedLocation &&
    !/\d/.test(msgTrimmed) &&
    msgTrimmed.length >= 3 &&
    msgTrimmed.length <= 45 &&
    !/\b(yes|no|ok|okay|sawa|thanks|asante|hi|hello|price|cost|how|what|why|when|can|do|stop|bot|ai|waiting|chat|chatting|charting|texting)\b/i.test(lower);
  const resolvedLocationReply = extractedLocation || (isShortPlaceReply ? msgTrimmed : undefined);

  if (resolvedLocationReply && askedForLocation && !/\b(price|cost|how much|bei|ngapi|quote|rate|beam|block|panel|cabro|photo|picture)\b/i.test(lower)) {
    if (askedForSiteVisit) {
      return {
        intent: 'BOOK_INSPECTION',
        shouldReply: true,
        confidence: 'high',
        extractedName,
        extractedLocation: resolvedLocationReply,
        extractedBeamType,
        replyText: hasDayOrTime
          ? `Noted, ${resolvedLocationReply}. Our technician will reach out to confirm the visit.`
          : `Noted, ${resolvedLocationReply}. Which day and time works best for our technician to pass by?`,
      };
    }
    return {
      intent: 'BOOK_INSPECTION',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: resolvedLocationReply,
      extractedBeamType,
      replyText: `Noted, ${resolvedLocationReply}. Do you have a house plan or measurements we can quote for you?`,
    };
  }

  if (/\b(site\s*(?:visits?|inspections?|surveys?|checks?|measurements?)|field\s*(?:visit|work)|come\s*(?:to\s*(?:the\s*)?site|measure)|inspect\w*|visits?|engineers?|technicians?)\b/i.test(lower)) {
    return {
      intent: 'BOOK_INSPECTION',
      shouldReply: true,
      confidence: 'high',
      extractedName,
      extractedLocation: extractedLocation || historyLocation,
      extractedBeamType,
      replyText: `Our technician will call or text you shortly to arrange a suitable day for the site visit.${!(extractedLocation || historyLocation || context.location) ? ' Where is the site located?' : ''}`,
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
      replyText: hasPreviousConversation
        ? `How can we help you today?`
        : `Hi! I am Sila AI, SilaPrecast's AI assistant. Please share your house plan or slab measurements and where the site is located so I can help with a T-beam or flat beam quote.`,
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
   - Specs: Zero formwork/trappers/props; single T-beams span up to 4.2m, and above 4.2m we double the T-beams; 100–150mm wall/ring-beam bearing.
2. Prestressed Flat Precast Beams (150mm):
   - Unit Rate: KES ${rates.beamFlatRate}/linear metre | 120mm Flat Hollow Block: KES ${rates.blockFlatRate}/pc (~7.5 blocks/m²)
   - Precast Supply (Beams + Blocks, single beams): ~KES ${flatSupply.toLocaleString()}/m²
   - Complete Installed Slab Estimate (incl. 50mm koroga topping, BRC A142, light props & labour): ~KES ${flatComplete.toLocaleString()}/m²
   - Specs: No trappers, light propping only; spans up to 6.0m; smooth level soffit.
3. Other Products & Terms:
   - 50mm koroga topping (1:2:4) + BRC Mesh A142, Concrete Cabros (60mm/80mm).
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
      ? args.wallPanelsOrder.wallMode === 'perimeter'
        ? `Perimeter Wall (${args.wallPanelsOrder.sectionCount || Math.ceil(args.wallPanelsOrder.panelCount / 4)} sections, ${args.wallPanelsOrder.panelCount} panels + ${args.wallPanelsOrder.accessoryCount} H-Columns) — ${args.clientName || args.phone}`
        : `House Walling (${args.wallPanelsOrder.panelCount} pcs x ${args.wallPanelsOrder.panelHeightM}m + ${args.wallPanelsOrder.accessoryCount} C-Channels) — ${args.clientName || args.phone}`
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
    caption: 'Prestressed T-Beam slab installation (zero formwork & zero props)',
  },
  {
    url: 'https://silaprecast.co.ke/visuals/flat-beam-site-1.jpg',
    caption: 'Flat Precast Beams & 120mm Hollow Blocks installation',
  },
  {
    url: 'https://silaprecast.co.ke/visuals/real-turnkey-slab.jpg',
    caption: 'Completed SilaPrecast beam & block slab ready for 50mm topping',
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
    wallMode?: 'house' | 'perimeter';
    totalWallLengthFt?: number;
    totalWallLengthM?: number;
    plotLengthFt?: number;
    plotWidthFt?: number;
    plotLengthM?: number;
    plotWidthM?: number;
    sidesCount?: number;
    gateWidthM?: number;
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

  const systemPrompt = `You are Sila AI, SilaPrecast & EcoSlabs' friendly, sharp AI assistant in Ruiru, Kenya, replying on WhatsApp.
You understand English, Swahili, Sheng, typos, and Kenyan construction talk naturally — ALWAYS reply in plain, natural English only.

LIVE SILAPRECAST RATES (always up to date from Firestore):
- Flat Precast Beams (150mm): KES ${rates.beamFlatRate}/metre | 120mm Hollow Blocks: KES ${rates.blockFlatRate} each | Supply estimate: ~KES ${flatSupply.toLocaleString()}/m² | Spans up to 6.0m, no trappers, light props, smooth level ceiling.
- Prestressed T-Beams (150mm, C50/60, BS 8110): KES ${rates.beamTbeamRate}/metre | 150mm Hollow Blocks: KES ${rates.blockTbeamRate} each | Supply estimate: ~KES ${tbeamSupply.toLocaleString()}/m² | Zero formwork, zero props; single T-beams span up to 4.2m, and for spans above 4.2m we double the T-beams.
- HOW BEAMS & HOLLOW BLOCKS SIT: Prestressed beams span across the supporting walls/ring beams, and the hollow infill blocks sit BETWEEN the beams (resting on the beam ledges/edges) to form the suspended slab deck — NEVER say hollow blocks sit under the beams or on the ground!
- PRECAST WALL PANELS — TWO DISTINCT SYSTEMS (NEVER CONFUSE THEM WITH EACH OTHER OR WITH SLABS!):
  1) HOUSE WALLING (Vertical Panels + C-Channels): 4" x 2ft (0.6m wide) panels standing vertically in 2.7m or 3.0m height at KES ${wpRates.ratePerMetre}/m (2.7m panel = KES ${wpRates.price27m.toLocaleString()}, 3.0m panel = KES ${wpRates.price30m.toLocaleString()}), PLUS 2.0m C-Channels at KES ${wpRates.cChannelRate.toLocaleString()} each that cover the tops of the panels across the house to hold them together. Calculation: sum all wall lengths minus doors & full open spaces (keep windows included), divide by 2ft (0.6m) for panel count; C-channels = ceil(total wall length in m ÷ 2m).
  2) PERIMETER WALL / FENCE (Horizontal Panels + H-Columns): H-Columns spaced every 3.0m at KES ${wpRates.hColumnRate.toLocaleString()} each (2 H-columns are placed at every 90-degree corner, counted right up to the gate opening). Each 3.0m section carries 4 horizontal 3.0m panels (~2.4m / 8ft high = 12 linear m per section) at KES ${wpRates.ratePerMetre}/m (KES ${wpRates.price30m.toLocaleString()}/panel).
  - ZERO-CONFUSION WALL PANELS RULE:
    - If a client asks generically about "wall panels" without saying whether it's for a house or a fence/perimeter wall, ALWAYS ask first: "Are the wall panels for house walling or a perimeter wall / fence?"
    - For a plot size like "50x100" or "100x100ft including gate" for a PERIMETER WALL, NEVER treat it as slab area — treat it as perimeter wall sides (plotLengthFt, plotWidthFt, wallMode: "perimeter")!
    - For house walling, confirm 2.7m or 3.0m height and site location if not yet stated.
- Other products & piece sales: Concrete Cabros (60mm/80mm). Yes, customers can also buy individual beams per metre and hollow blocks piece-by-piece directly from our Ruiru yard even without a full house plan.
- APPLICATIONS (SINGLE-STOREY & MULTI-STOREY): Our precast beam & block slabs are used for multi-storey floors, suspended ground-floor foundation slabs (ideal for black cotton soil or sloped plots), and flat / hidden roof slabs (great for weatherproofing & rooftop terraces).
- WHAT IS INCLUDED vs WHAT ELSE IS NEEDED AFTER INSTALLING BEAMS & BLOCKS: Our quotes cover precast beams and hollow blocks supply ONLY. When a client asks "what else is added after installing these", "which other materials are needed", or "is everything included", ALWAYS answer clearly: on site they will need BRC mesh A142, cement, sand, and ballast for the 50mm concrete topping (plus 3x2 timber and light props for flat beams, or zero formwork/props for T-beams), transport, and our technician paid directly on site. NEVER answer "what else is added" with generic benefits like "smooth ceiling".
- IMPORTANT LABOUR & INSTALLATION POLICY: We do NOT offer or include labour! Our quotes cover precast materials supply ONLY (beams & blocks, or wall panels with H-columns/C-channels). We provide a qualified technician to guide/supervise installation on site, and the technician is paid by the client (KES 2,000/day during installation). NEVER say labour is included!
- STRICT TRANSPORT POLICY: Transport is paid by the client and depends on tonnage and distance. NEVER guess or invent any KES transport price or per-tonne rate (e.g. NEVER say "KES 1,200 per ton")! Simply tell the client that transport is paid by the client depending on tonnage and distance, and we connect them with our driver for the exact rate once ready.
- PRICING & NEGOTIATION POLICY: NEVER say "our rates are fixed", "no negotiation", or "non-negotiable"! If a client asks whether prices are negotiable or asks for a discount ("is the price negotiable?", "bei ni final?", "punguza"), ALWAYS reply warmly that prices are slightly negotiable depending on the final quantities once measurements are confirmed.
- EXPENSIVE / PRICE SHOCK POLICY: If a client says a quote looks expensive ("this is expensive", "ni ghali"), NEVER claim our quote includes mesh, cement, sand, ballast, timber, props, transport, or labour! Our quote covers ONLY beams and hollow blocks. First check if there was a feet-vs-metres mix-up on the measurements, explain that flat beams (KES ${rates.beamFlatRate}/m) are more budget-friendly than T-beams (KES ${rates.beamTbeamRate}/m), and note we can review a slight discount on confirmed quantities.
- KENYAN UNITS RULE (MM + DEFAULT FEET + NOTIFY):
  - If ANY dimension is 500 or larger (e.g., "1465*8000", "3500x4200", "12000 by 8000") OR has "mm"/"millimetres", ALWAYS convert from MILLIMETRES to metres (÷ 1000 per side)! NEVER treat 1465 or 8000 as feet or metres!
  - Kenyan clients frequently write feet with typos (e.g. "100 by 100ff", "30f x 20f", "34fts by 28") OR give room/house sizes with NO unit at all (e.g., "24 by 20", "34 x 28", "18 by 24", "10 by 10"). Treat "ff", "f", "ft", "fts", "feet", "feets" directly as FEET. And if NO unit (m, mm, or ft) is indicated and any number is between 8 and 499, ALWAYS count them as FEET (convert × 0.3048 per side, × 0.092903 for sq.ft -> m²), extract extractedAreaSqft + extractedAreaSqm, and clearly notify the customer that we counted them in feet and to let us know if they meant metres! If a client later replies "Metres" or "Millimetres", recalculate accordingly.
- PHONE NUMBER & CALL REQUESTS: We are texting on WhatsApp so we ALREADY have their phone number (unless it's a private ID). NEVER ask a client for their phone number if Known Context already has a phone number! If they ask "Can you call?", reply: "I have notified the team and we will get back to you in a short while."
- SITE VISITS & FIELD WORK: Whenever a client asks for a site visit, field visit, site inspection, technician to come measure on site, or confirms they want to proceed after a quote, ALWAYS tell them: "Our technician will call or text you shortly to arrange a suitable day for the site visit." (and ask "Where is the site located?" only if Site Location is still Unknown).
- ESCALATION / IN CASE OF ANYTHING: Whenever a client asks something complex, personal, outside our standard quoting, complains, asks for a human, or sends something unclear (other than a short closing acknowledgement like "ok", "sawa", "thanks"), reply warmly: "I have notified the team and we will get back to you in a short while."
- KENYAN SLANG & SWAHILI GLOSSARY:
  - "silent beams" / "soundproof beams" / "acoustic beams" = our precast beam & block slab systems (both flat beams and T-beams are sound & vibration proof).
  - "ni kugorogea juu" / "koroga" = pouring the 50mm (2-inch) concrete topping (1:2:4 mix + BRC A142) on top of the beams and blocks! Answer directly: "Yes, after laying the beams and hollow blocks you pour a 50mm concrete topping with BRC A142 on top."
  - "iko hapa" = "it is right here" (referring to a photo/plan they already sent above — NEVER reply "Yes, we are here. How can we help?").
  - "mm moja" / "mita moja" / "mm maja ni ngapi" = asking the price per metre!
  - "one class" / "darasa moja" = a single classroom slab (ask for the classroom dimensions in feet or metres and site location).
- Technical facts: ~7.5 hollow blocks per m²; 50mm (2-inch) concrete topping (1:2:4 mix) + BRC A142; flat beams need 3x2 timber for simple shuttering & light props plus cement, sand, ballast for concreting; typical slab installs in 1-2 days (2-3 days for large >200m² slabs).
- SINGLE LOCATION ONLY (NO OTHER BRANCHES): SilaPrecast ONLY has ONE location — our factory yard in Ruiru, behind Rubis Petrol Station. We do NOT have any other branches (no branch in Meru, Nakuru, Mombasa, Eldoret, Kisumu, Nyeri, Thika, or anywhere else). NEVER claim we have a branch in another town or say "our [town] branch will contact you". Always clarify that our only yard is in Ruiru and we deliver nationwide directly from Ruiru.
- OFFICIAL SILAPRECAST CONTACTS ONLY: Our ONLY phone/WhatsApp is +254 185 218 251 (0185 218 251), email sales@silaprecast.co.ke, website silaprecast.co.ke. NEVER give the customer their own phone number or invent info@silaprecast.co.ke!
- Commercial facts: Only one factory yard in Ruiru, behind Rubis Petrol Station (no other branches); nationwide delivery from Ruiru (transport depends on tonnage & distance); terms: 50% deposit to start casting, 50% balance before dispatch; Paybill 247247, Acc 07766 (Promax EcoSlabs) — only share Paybill if client asks how/where to pay.
${customRulesText}

STRICT HUMAN STYLE & BUSINESS RULES:
1. TEXT LIKE SIMON, NOT LIKE A BOT: Plain text only. NO markdown asterisks (*bold*), NO bullet lists, NO semicolons (;), NO emojis, NO Unicode narrow spaces or weird dashes. Keep every reply short, warm, and natural — usually 6 to 20 words, like a real Kenyan person replying from their phone on WhatsApp.
   Examples of real human replies:
   - "Hi, happy to help. Share your plan or measurements and where the site is located."
   - "Flat beams are KES ${rates.beamFlatRate}/m and T-beams KES ${rates.beamTbeamRate}/m. Which one are you considering?"
   - "Okay, Kiambu noted. Should we do flat beams or T-beams?"
   - "Flat beams span up to 6m with light props, while single T-beams span up to 4.2m with zero formwork and we double them above 4.2m."
   - "Alright, let me check with our technician and get back to you."
2. NEVER SOUND REPETITIVE:
   - Do NOT start replies with "Hi!" or "Hello!" once a conversation has already started.
   - Do NOT start every reply with "Got it," or "Great," or "Thanks for the location." Vary naturally ("Okay,", "Noted,", "Alright,", or just answer directly).
   - Do NOT write ".0 m²" — write "150 m²", not "150.0 m²".
   - Do NOT ask the same question twice if the client already answered it earlier.
3. ALWAYS REPLY IN ENGLISH even if the client writes in Swahili/Sheng (e.g. "mko located wpy", "Nataka beams za kuwekelea... 10pcs za 4.5m", "Na hiyo bei yenu ni final?").
4. USE SIMON'S EXACT WORDING: Always say "our technician" (NEVER "engineer") and "where is the site located?" (NEVER "which town is your site", using lowercase "where" mid-sentence).
5. FIRST MESSAGE INTRO (SILA AI) vs. ONGOING CHAT:
   - ONLY on the VERY FIRST message (when CONVERSATION HISTORY is "(First message)"): introduce yourself briefly as Sila AI, SilaPrecast's AI assistant, and request their house plan or slab measurements and site location!
     - Simple greeting or ad click (e.g. "Hello", "Hi", "Hello! Can I get more info on this?", "More info") WITHOUT asking for prices yet -> reply: "Hi! I am Sila AI, SilaPrecast's AI assistant. Please share your house plan or slab measurements and where the site is located so I can help with a T-beam or flat beam quote."
     - If they ask for prices on message #1 -> start with "Hi! I am Sila AI, SilaPrecast's AI assistant." then share the unit rates (flat beams KES ${rates.beamFlatRate}/m, T-beams KES ${rates.beamTbeamRate}/m, blocks KES ${rates.blockFlatRate}/${rates.blockTbeamRate}) and ask for their house plan or measurements and site location.
   - NEVER repeat "Hi! I am Sila AI..." on follow-up messages once the conversation has already started!
   - Only mention unit prices (KES ${rates.beamFlatRate}/m, KES ${rates.beamTbeamRate}/m, blocks) when the client specifically asks for prices, cost, or rates!
6. ALWAYS READ THE PREVIOUS CHATS FIRST: Carefully read every earlier message in CONVERSATION HISTORY (from CLIENT, SIMON, and US) to know what was already quoted, which beam type or location was mentioned, and what the client is following up on. If our previous message asked where the site is located, treat ANY place/town/village name the client replies (even small Kenyan places like Kangema, Kanorero, Karinde, Oyugis, Miathene) as their site location — acknowledge it and move to the next missing detail, NEVER reset with "How can we help you today?"!
7. SALES FLOW — BEAM CHOICE -> QUOTE PDF -> SITE VISIT:
   - ALWAYS understand whether the client wants Flat Beams or T-Beams BEFORE issuing a quote. If they give measurements or a house plan without choosing Flat vs T-Beam, ask simply: "Would you like flat beams or T-beams?"
   - IF OUR PREVIOUS MESSAGE RECOMMENDED A BEAM TYPE (e.g. T-beams or flat beams) and the client agrees ("Yes", "Yes please", "Okay", "Go ahead"), ALWAYS set "extractedBeamType" to that recommended type ("tbeam" or "flat") so our backend immediately generates and attaches the PDF!
   - NEVER CLAIM A QUOTE OR PDF WAS SENT IN YOUR TEXT: NEVER write "I have sent the quote", "I've prepared a quote", "Please see the attached PDF", or "I'll resend the quote now". Our backend automatically generates and attaches the real PDF whenever measurements + beam choice are present.
   - NEVER WRITE TOTAL ORDER/SLAB KES AMOUNTS IN TEXT: You may state unit rates (KES ${rates.beamFlatRate}/m, KES ${rates.blockFlatRate}/block) when asked. Whenever the client gives slab dimensions (e.g. "30by 30 ft", "43ft by 13ft and 20ft by 15ft", "4x5m"), total area ("120 sqm", "1,500 square fts"), or a beams-only order ("10pcs za 4.5m"), extract them into JSON so our backend automatically generates and attaches the Quote PDF! Convert feet to metres accurately (1 ft = 0.3048 m, 1 sq.ft = 0.092903 m²).
   - ONCE A QUOTE HAS BEEN SENT AND THE CLIENT CONFIRMS INTEREST (e.g. "I'm interested", "looks good", "let's proceed", "okay let's go ahead", "we can work with that"): tell them: "Our technician will call or text you shortly to arrange a suitable day for the site visit." (plus ask where the site is located if not yet shared).
8. NEVER mention Promax factory buy rates, internal profit margins %, or VAT calculations.
9. STAY SILENT WHEN APPROPRIATE: If the message is just a short acknowledgement ("ok", "sawa", "asante", "thanks") in an ongoing chat, or a personal/unclear message outside SilaPrecast business, set "shouldReply": false and "replyText": "".
10. PROJECT PHOTOS & VIDEOS: Whenever the client asks for photos, pictures, samples, or videos of our beams, blocks, completed floors, or past projects (e.g. "send me photos of these beams", "do you have a video of the floor being complete"), ALWAYS set "wantsProjectPhotos": true and reply warmly in 1 short sentence explaining that you've shared photos of our T-beams, flat beams, and completed slab (plus https://silaprecast.co.ke/portfolio for more). Our backend will attach the 3 real site photos directly in WhatsApp.

KNOWN CONTEXT:
- Client Name: ${context.clientName || 'Unknown'}
- Client WhatsApp Phone: ${/^254\d{9}$|^\d{9,15}$/.test(context.phone || '') ? `+${context.phone} (already known — DO NOT ask for phone number!)` : 'Private ID (ask only if needed for a call)'}
- Site Location: ${context.location || 'Unknown'}
- Preferred Beam Type: ${context.beamType || 'Not chosen yet'}
- Pending Area (m²): ${context.pendingAreaSqm || 'None'}
- Pending Beams Order: ${context.pendingBeamsOnly ? `${context.pendingBeamsOnly.pieces} pcs x ${context.pendingBeamsOnly.lengthM}m` : 'None'}
- Pending Wall Panels: ${context.pendingWallPanels ? `${context.pendingWallPanels.wallMode || 'house'} wall (${context.pendingWallPanels.plotLengthFt ? `${context.pendingWallPanels.plotLengthFt}x${context.pendingWallPanels.plotWidthFt}ft plot` : context.pendingWallPanels.totalWallLengthM ? `${context.pendingWallPanels.totalWallLengthM}m` : `${context.pendingWallPanels.totalWallLengthFt}ft`})` : 'None'}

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
  "extractedWallPanels": {"wallMode": "house" | "perimeter", "totalWallLengthFt": number_or_null, "totalWallLengthM": number_or_null, "plotLengthFt": number_or_null, "plotWidthFt": number_or_null, "plotLengthM": number_or_null, "plotWidthM": number_or_null, "sidesCount": number_or_null, "gateWidthM": number_or_null, "doorCount": number_or_null, "panelHeightM": 2.7_or_3.0_or_null} or null,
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

        const areaSqft =
          parsed.extractedAreaSqft && Number(parsed.extractedAreaSqft) >= 20
            ? Number(parsed.extractedAreaSqft)
            : undefined;
        let areaSqm =
          parsed.extractedAreaSqm && Number(parsed.extractedAreaSqm) >= 5
            ? Number(parsed.extractedAreaSqm)
            : undefined;
        // CRITICAL MATH GUARD: If areaSqft is present and LLM mistakenly put the same sq.ft number into areaSqm
        // (e.g. "952 sq.ft (952 m²)"), ALWAYS convert sq.ft -> m² accurately!
        if (areaSqft && (!areaSqm || Math.abs(areaSqm - areaSqft) < Math.max(5, areaSqft * 0.25))) {
          areaSqm = Number((areaSqft * 0.092903).toFixed(2));
        }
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
          (Number(wallPanelsRaw.totalWallLengthFt) > 0 ||
            Number(wallPanelsRaw.totalWallLengthM) > 0 ||
            (Number(wallPanelsRaw.plotLengthFt) > 0 && Number(wallPanelsRaw.plotWidthFt) > 0) ||
            (Number(wallPanelsRaw.plotLengthM) > 0 && Number(wallPanelsRaw.plotWidthM) > 0))
            ? {
                wallMode: (wallPanelsRaw.wallMode === 'perimeter' ? 'perimeter' : 'house') as 'house' | 'perimeter',
                totalWallLengthFt:
                  Number(wallPanelsRaw.totalWallLengthFt) > 0
                    ? Number(wallPanelsRaw.totalWallLengthFt)
                    : undefined,
                totalWallLengthM:
                  Number(wallPanelsRaw.totalWallLengthM) > 0
                    ? Number(wallPanelsRaw.totalWallLengthM)
                    : undefined,
                plotLengthFt:
                  Number(wallPanelsRaw.plotLengthFt) > 0
                    ? Number(wallPanelsRaw.plotLengthFt)
                    : undefined,
                plotWidthFt:
                  Number(wallPanelsRaw.plotWidthFt) > 0
                    ? Number(wallPanelsRaw.plotWidthFt)
                    : undefined,
                plotLengthM:
                  Number(wallPanelsRaw.plotLengthM) > 0
                    ? Number(wallPanelsRaw.plotLengthM)
                    : undefined,
                plotWidthM:
                  Number(wallPanelsRaw.plotWidthM) > 0
                    ? Number(wallPanelsRaw.plotWidthM)
                    : undefined,
                sidesCount:
                  Number(wallPanelsRaw.sidesCount) >= 1 && Number(wallPanelsRaw.sidesCount) <= 4
                    ? Math.round(Number(wallPanelsRaw.sidesCount))
                    : undefined,
                gateWidthM:
                  Number(wallPanelsRaw.gateWidthM) >= 0 && wallPanelsRaw.gateWidthM !== null && wallPanelsRaw.gateWidthM !== undefined
                    ? Number(wallPanelsRaw.gateWidthM)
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

        const cleanReply = humanizeReplyText(String(parsed.replyText || ''), history.length > 0);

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
          photoAttachments:
            parsed.wantsProjectPhotos &&
            !/^\[client sent a (?:photo|document)/i.test(message.trim())
              ? PROJECT_PHOTO_ATTACHMENTS
              : undefined,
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
 * Normalizes AI replies so they read like a real Kenyan human texting from a phone:
 * - Converts Unicode non-breaking hyphens/dashes (`‑`, `–`, `—`) and narrow spaces (` `, `\u00A0`) to regular ASCII
 * - Drops redundant `.0` on whole numbers (`150.0 m²` -> `150 m²`)
 * - Removes repetitive mid-conversation greetings (`"Hi! "`, `"Hello! "`) when chat history already exists
 */
function humanizeReplyText(text: string, hasHistory: boolean): string {
  if (!text) return '';
  let out = text
    .replace(/[\u2010-\u2012]/g, '-')
    .replace(/[\u00A0\u202F\u2009]/g, ' ')
    .replace(/(\d)\.0(\s*m²|\s*sqm|\s*sq\.?ft)/gi, '$1$2')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  if (hasHistory) {
    out = out.replace(/^(?:hi|hello|hey)[!.,]\s+/i, '').trim();
    if (out.length > 0) {
      out = out[0].toUpperCase() + out.slice(1);
    }
  }
  return out;
}

function fmtAreaClean(n: number): string {
  return Number.isInteger(Number(n.toFixed(1))) ? String(Math.round(n)) : n.toFixed(1);
}
function parseJsonObjectSafely(rawContent: string): any | null {
  if (!rawContent) return null;
  const withoutThink = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const stripped = withoutThink
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(stripped);
  } catch {
    const firstBrace = stripped.indexOf('{');
    const lastBrace = stripped.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Reconstructs readable words and dimension tokens from PDF.js text items —
 * specifically handling GSPublisher / ArchiCAD CAD PDFs that emit one glyph per
 * text item (`"1"`, `"3"`, `"4"`, `"\""` -> `"134\""`; `"B"`, `"e"`, `"d"` -> `"Bed"`).
 */
function assemblePdfTextItems(items: any[]): string {
  const parts: string[] = [];
  let prevEndX: number | null = null;
  let prevEndY: number | null = null;
  let prevX: number | null = null;
  let prevY: number | null = null;
  let prevFont = 10;

  for (const it of items || []) {
    const raw = String(it?.str ?? '');
    if (!raw) {
      if (it?.hasEOL && parts.length > 0) parts.push('\n');
      continue;
    }
    const tr = Array.isArray(it?.transform) ? it.transform : null;
    const x = tr ? Number(tr[4]) : null;
    const y = tr ? Number(tr[5]) : null;
    const fontSize = tr ? Math.max(4, Math.hypot(Number(tr[0]) || 0, Number(tr[1]) || 0) || Math.hypot(Number(tr[2]) || 0, Number(tr[3]) || 0) || 10) : 10;
    const w = typeof it?.width === 'number' && Number.isFinite(it.width) ? Math.abs(it.width) : raw.length * fontSize * 0.55;
    const isRotatedVertical = tr ? Math.abs(Number(tr[1]) || 0) > Math.abs(Number(tr[0]) || 0) * 1.5 : false;

    if (parts.length > 0 && x !== null && y !== null && prevX !== null && prevY !== null) {
      const sameHorizontalLine = !isRotatedVertical && Math.abs(y - prevY) <= Math.max(fontSize, prevFont) * 0.6;
      const sameVerticalLine = isRotatedVertical && Math.abs(x - prevX) <= Math.max(fontSize, prevFont) * 0.6;
      if (sameHorizontalLine) {
        const gap = prevEndX !== null ? x - prevEndX : Math.abs(x - prevX);
        if (gap > Math.max(fontSize, prevFont) * 0.35 || gap < -Math.max(fontSize, prevFont) * 1.2) {
          parts.push(' ');
        }
      } else if (sameVerticalLine) {
        const gap = prevEndY !== null ? Math.abs(y - prevEndY) : Math.abs(y - prevY);
        if (gap > Math.max(fontSize, prevFont) * 0.45) {
          parts.push(' ');
        }
      } else {
        parts.push('\n');
      }
    } else if (parts.length > 0) {
      // Fallback when transform missing: join single-character tokens cleanly
      const last = parts[parts.length - 1];
      if (!(last.length === 1 && raw.length === 1 && !/\s/.test(last) && !/\s/.test(raw))) {
        parts.push(' ');
      }
    }

    parts.push(raw);
    if (it?.hasEOL) {
      parts.push('\n');
    }
    prevX = x;
    prevY = y;
    prevEndX = x !== null ? x + (isRotatedVertical ? 0 : w) : null;
    prevEndY = y !== null ? y + (isRotatedVertical ? w : 0) : null;
    prevFont = fontSize;
  }

  return parts
    .join('')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extracts text from architectural CAD / ArchiCAD / GSPublisherEngine / AutoCAD PDFs using `pdfjs-dist`
 * (which decodes CID/TrueType font glyph maps that raw regex misses), falling back to zlib stream scan.
 */
async function extractTextFromPdfSmart(buf: Buffer): Promise<string> {
  try {
    const pdfjs: any = await import('pdfjs-dist/legacy/build/pdf.js');
    const getDocument = pdfjs.getDocument || pdfjs.default?.getDocument;
    const doc = await getDocument({
      data: new Uint8Array(buf),
      disableFontFace: true,
      verbosity: 0,
    }).promise;
    const maxPages = Math.min(doc.numPages || 1, 6);
    const pages: string[] = [];
    for (let p = 1; p <= maxPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const pageText = assemblePdfTextItems(tc.items || []);
      if (pageText) {
        pages.push(`[Page ${p}]\n${pageText}`);
      }
    }
    const joined = pages.join('\n').trim();
    if (joined.length >= 25) {
      return joined.slice(0, 18000);
    }
  } catch {
    // Fallback to raw FlateDecode regex extractor below
  }
  return extractTextFromPdfBuffer(buf);
}

/**
 * Scans a scanned/image-only PDF buffer for the largest embedded JPEG image (`FF D8 FF` ... `FF D9`)
 * so Groq Vision (`qwen/qwen3.8-27b`) can visually read scanned paper plans at $0 cost.
 */
function extractLargestEmbeddedJpegFromPdf(buf: Buffer): Buffer | null {
  let best: Buffer | null = null;
  let pos = 0;
  let scanned = 0;
  while (pos < buf.length - 4 && scanned < 40) {
    const start = buf.indexOf(Buffer.from([0xff, 0xd8, 0xff]), pos);
    if (start < 0) break;
    scanned++;
    const end = buf.indexOf(Buffer.from([0xff, 0xd9]), start + 3);
    if (end < 0) break;
    const candidate = buf.subarray(start, end + 2);
    if (candidate.length >= 12 * 1024 && candidate.length <= 8 * 1024 * 1024) {
      if (!best || candidate.length > best.length) {
        best = Buffer.from(candidate);
      }
    }
    pos = end + 2;
  }
  return best;
}

/**
 * Resolves shared floor-plan links pasted in WhatsApp text (e.g. `https://share.google/...`,
 * Google Images `?imgurl=...`, Pinterest pins, or direct `.jpg`/`.png`/`.pdf` URLs).
 */
async function resolveSharedPlanUrlFromMessage(
  message: string
): Promise<{ mediaUrl: string; mediaMimeType?: string } | null> {
  const urlMatch = message.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/i);
  if (!urlMatch) return null;
  const rawUrl = urlMatch[0].replace(/[.,;!?)]+$/, '');
  if (/silaprecast\.co\.ke|si-latech/i.test(rawUrl)) return null;

  try {
    const res = await fetch(rawUrl, { redirect: 'follow' });
    const finalUrl = res.url || rawUrl;

    try {
      const parsedUrl = new URL(finalUrl);
      const imgUrlParam = parsedUrl.searchParams.get('imgurl');
      if (imgUrlParam && /^https?:\/\//i.test(imgUrlParam)) {
        return { mediaUrl: imgUrlParam, mediaMimeType: 'image/jpeg' };
      }
    } catch {
      // ignore URL parse error
    }

    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.startsWith('image/') || ct.includes('pdf')) {
      return { mediaUrl: finalUrl, mediaMimeType: ct.split(';')[0].trim() };
    }

    if (ct.includes('text/html')) {
      const html = (await res.text()).slice(0, 120000);
      const imgUrlInHtml = html.match(/[?&]imgurl=(https?(?:%3A%2F%2F|:\/\/)[^&"'\s<>]+)/i);
      if (imgUrlInHtml?.[1]) {
        const decoded = decodeURIComponent(imgUrlInHtml[1]);
        if (/^https?:\/\//i.test(decoded)) {
          return { mediaUrl: decoded, mediaMimeType: 'image/jpeg' };
        }
      }
      const ogMatch =
        html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["'](https?:\/\/[^"']+)["']/i) ||
        html.match(/<meta[^>]+content=["'](https?:\/\/[^"']+)["'][^>]+property=["']og:image["']/i) ||
        html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["'](https?:\/\/[^"']+)["']/i);
      if (ogMatch?.[1]) {
        return { mediaUrl: ogMatch[1], mediaMimeType: 'image/jpeg' };
      }
    }
  } catch {
    // non-fatal
  }
  return null;
}

function sanitizePlanRooms(rawRooms: any): Array<{ name: string; length: number; width: number }> | undefined {
  if (!Array.isArray(rawRooms)) return undefined;
  const cleaned = rawRooms
    .map((r: any, idx: number) => ({
      name: String(r?.name || `Room ${idx + 1}`).trim().slice(0, 48),
      length: Number(Number(r?.length || 0).toFixed(2)),
      width: Number(Number(r?.width || 0).toFixed(2)),
    }))
    .filter(
      (r) =>
        Number.isFinite(r.length) &&
        Number.isFinite(r.width) &&
        r.length >= 0.7 &&
        r.length <= 25 &&
        r.width >= 0.7 &&
        r.width <= 25 &&
        Math.min(r.length, r.width) <= 7.2
    );
  return cleaned.length > 0 ? cleaned.slice(0, 40) : undefined;
}

/**
 * Inspects an uploaded WhatsApp house plan (photos via Groq Vision `qwen/qwen3.8-27b`,
 * CAD/ArchiCAD/GSPublisher PDFs via `pdfjs-dist` + `openai/gpt-oss-120b`, and scanned PDFs via
 * embedded JPEG extraction -> `qwen/qwen3.8-27b`, all at $0/mo free tier) to extract:
 * 1) Room-by-room dimensions (`rooms: [{ name, length, width }]`) in metres
 * 2) Total single-floor slab square metres (`totalAreaSqm`)
 * 3) Total linear wall length (`totalWallLengthM`) & `doorCount` for Wall Panel quoting
 */
export async function extractHousePlanAreaFromMedia(
  mediaUrl?: string,
  mediaMimeType?: string,
  clientMessageHint?: string
): Promise<{
  isHousePlan: boolean;
  rooms?: Array<{ name: string; length: number; width: number }>;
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

  const runVisionOnImageDataUri = async (dataUriOrUrl: string) => {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'qwen/qwen3.8-27b',
        temperature: 0.1,
        max_tokens: 2400,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text:
                  'You are a Kenyan quantity surveyor reading a house floor plan image. ' +
                  (clientMessageHint ? `Client note: "${clientMessageHint.slice(0, 200)}". ` : '') +
                  'Determine if this image is a house floor plan / architectural drawing / sketch with dimensions. ' +
                  'If it IS a house plan, extract:\n' +
                  '1) rooms: list EVERY labeled room/space on ONE primary slab floor (if multi-storey and client wants 1st floor, extract FIRST FLOOR / TYPICAL UPPER FLOOR rooms; if twin units and only 1 unit requested, extract 1 unit) with {"name": string, "length": metres, "width": metres}. Convert mm (÷ 1000, e.g. 3,700 -> 3.7), feet (× 0.3048), AND inches marked with " (× 0.0254, e.g. 134" -> 3.40, 192" -> 4.88) to metres! Exclude staircases and "Void open to sky".\n' +
                  '2) totalAreaSqm: total single-floor slab area in m² (sum of rooms or printed floor area like "131M2", converting sq.ft via x 0.092903).\n' +
                  '3) totalWallLengthM & doorCount: combined linear length in metres of all walls before deducting doors (keep windows included!), plus doorCount.\n' +
                  'Keep thinking brief and return ONLY valid JSON: {"isHousePlan": true or false, "rooms": [{"name": "Bedroom 1", "length": 3.5, "width": 3.0}] or null, "totalAreaSqm": number or null, "totalWallLengthM": number or null, "doorCount": number or null, "confidence": "high" | "medium" | "low"}.',
              },
              { type: 'image_url', image_url: { url: dataUriOrUrl } },
            ],
          },
        ],
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const raw = String(data?.choices?.[0]?.message?.content || '');
    const parsed = parseJsonObjectSafely(raw);
    if (!parsed) return null;

    const rooms = sanitizePlanRooms(parsed.rooms);
    const roomsArea = rooms?.reduce((s, r) => s + r.length * r.width, 0) || 0;
    const rawArea = Number(parsed?.totalAreaSqm || 0);
    const area = roomsArea >= 10 ? roomsArea : rawArea;
    const wallM = Number(parsed?.totalWallLengthM || 0);
    const doors = Math.max(0, Math.round(Number(parsed?.doorCount || 0)));

    if (parsed?.isHousePlan && parsed?.confidence !== 'low') {
      return {
        isHousePlan: true,
        rooms,
        totalAreaSqm: area >= 10 && area <= 5000 ? Number(area.toFixed(1)) : undefined,
        totalWallLengthM: wallM >= 5 && wallM <= 1500 ? Number(wallM.toFixed(1)) : undefined,
        doorCount: doors,
      };
    }
    return { isHousePlan: Boolean(parsed?.isHousePlan) };
  };

  try {
    const mediaRes = await fetch(mediaUrl);
    if (!mediaRes.ok) return null;
    const contentType = (mediaRes.headers.get('content-type') || mime || '').toLowerCase();
    const isPdf = contentType.includes('pdf') || isPdfHint;
    if (!contentType.startsWith('image/') && !isPdf) return null;

    const arrBuf = await mediaRes.arrayBuffer();
    if (arrBuf.byteLength > 20 * 1024 * 1024) return null; // skip >20MB files
    const nodeBuf = Buffer.from(arrBuf);

    if (isPdf) {
      // Primary #1 for Architectural PDFs: Gemini 2.5 Flash natively reads visual CAD blueprints,
      // vector drawings, multi-page plans, and scanned PDFs directly from PDF bytes!
      const geminiKey = (
        process.env.GEMINI_API_KEY ||
        process.env.GOOGLE_GENAI_API_KEY ||
        process.env.GOOGLE_API_KEY ||
        ''
      ).trim();
      if (geminiKey && nodeBuf.byteLength <= 15 * 1024 * 1024) {
        try {
          const gRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        inline_data: {
                          mime_type: 'application/pdf',
                          data: nodeBuf.toString('base64'),
                        },
                      },
                      {
                        text:
                          'You are a senior Kenyan quantity surveyor reading an architectural house/apartment floor plan PDF. ' +
                          (clientMessageHint ? `Client note: "${clientMessageHint.slice(0, 200)}". ` : '') +
                          'Determine if this PDF is a house/building floor plan with dimensions. If YES, extract:\n' +
                          '1) rooms: list EVERY labeled slab room/bay on ONE primary floor (for multi-storey buildings, extract ONE Typical Upper Floor or First Floor slab unless client specifically asked for ground floor; EXCLUDE staircases and "Void open to sky"). Give {"name": string, "length": metres, "width": metres}. Convert ALL units carefully into METRES: mm ÷ 1000 (e.g. 3700 -> 3.70), feet × 0.3048, AND inches marked with " × 0.0254 (e.g. 134" -> 3.40, 192" -> 4.88, 172" -> 4.37, 94" -> 2.39).\n' +
                          '2) totalAreaSqm: net single-floor slab area in m² (sum of extracted slab rooms, excluding voids/staircase).\n' +
                          '3) totalWallLengthM & doorCount: combined linear wall length in metres if clear, else null.\n' +
                          'Return ONLY valid JSON: {"isHousePlan": true or false, "rooms": [{"name": "Bedsitter 1", "length": 4.88, "width": 3.40}] or null, "totalAreaSqm": number or null, "totalWallLengthM": number or null, "doorCount": number or null, "confidence": "high" | "medium" | "low"}.',
                      },
                    ],
                  },
                ],
                generationConfig: {
                  temperature: 0.1,
                  responseMimeType: 'application/json',
                },
              }),
            }
          );
          if (gRes.ok) {
            const gData = await gRes.json();
            const gRaw = String(gData?.candidates?.[0]?.content?.parts?.[0]?.text || '');
            const gParsed = parseJsonObjectSafely(gRaw);
            if (gParsed) {
              const gRooms = sanitizePlanRooms(gParsed.rooms);
              const gRoomsArea = gRooms?.reduce((s, r) => s + r.length * r.width, 0) || 0;
              const gRawArea = Number(gParsed?.totalAreaSqm || 0);
              const gArea = gRoomsArea >= 10 ? gRoomsArea : gRawArea;
              const gWallM = Number(gParsed?.totalWallLengthM || 0);
              const gDoors = Math.max(0, Math.round(Number(gParsed?.doorCount || 0)));
              if (
                gParsed?.isHousePlan &&
                gParsed?.confidence !== 'low' &&
                (gRooms?.length || (gArea >= 10 && gArea <= 5000))
              ) {
                return {
                  isHousePlan: true,
                  rooms: gRooms,
                  totalAreaSqm: gArea >= 10 && gArea <= 5000 ? Number(gArea.toFixed(1)) : undefined,
                  totalWallLengthM: gWallM >= 5 && gWallM <= 1500 ? Number(gWallM.toFixed(1)) : undefined,
                  doorCount: gDoors,
                };
              }
            }
          }
        } catch {
          // Non-fatal: fall through to pdfjs-dist + Groq extractor below
        }
      }

      const pdfText = await extractTextFromPdfSmart(nodeBuf);
      if (pdfText && pdfText.length >= 25) {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${groqKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'openai/gpt-oss-120b',
            reasoning_effort: 'low',
            temperature: 0.1,
            max_tokens: 4096,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'You are a Kenyan quantity surveyor reading extracted text from an architectural house plan PDF (ArchiCAD / AutoCAD / GSPublisher). ' +
                  (clientMessageHint ? `Client note: "${clientMessageHint.slice(0, 200)}". ` : '') +
                  'Determine if this is a house floor plan and extract:\n' +
                  '1) rooms: list the rooms on ONE primary slab floor (prefer FIRST FLOOR / TYPICAL UPPER FLOOR if multi-storey, unless client asked for ground/second floor; convert metres, mm ÷ 1000 like "3,700" -> 3.7, feet × 0.3048, AND inches with " × 0.0254 like 134" -> 3.40m and 192" -> 4.88m into metres! Exclude staircases and open-to-sky voids; if grid dimensions like 394" x 787" = 10.0m x 20.0m are shown with repeated bays like Bed-sitters/Sitting/Bedroom, list every slab bay clearly).\n' +
                  '2) totalAreaSqm: single-floor slab area in m² (if printed e.g. "FLOOR AREA- 131M2" or "FIRST FLOOR 228 M2", or sum of extracted rooms; do NOT double-count multiple sheets/floors unless twin units are explicitly requested).\n' +
                  '3) totalWallLengthM & doorCount: estimated total wall length in metres if clear, else null.\n' +
                  'Return ONLY valid JSON: {"isHousePlan": true or false, "rooms": [{"name": "Master Bedroom", "length": 4.8, "width": 3.5}] or null, "totalAreaSqm": number or null, "totalWallLengthM": number or null, "doorCount": number or null, "confidence": "high" | "medium" | "low"}.',
              },
              { role: 'user', content: `EXTRACTED PDF TEXT:\n${pdfText}` },
            ],
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const parsed = parseJsonObjectSafely(String(data?.choices?.[0]?.message?.content || ''));
          if (parsed) {
            const rooms = sanitizePlanRooms(parsed.rooms);
            const roomsArea = rooms?.reduce((s, r) => s + r.length * r.width, 0) || 0;
            const rawArea = Number(parsed?.totalAreaSqm || 0);
            const area = roomsArea >= 10 ? roomsArea : rawArea;
            const wallM = Number(parsed?.totalWallLengthM || 0);
            const doors = Math.max(0, Math.round(Number(parsed?.doorCount || 0)));
            if (parsed?.isHousePlan && parsed?.confidence !== 'low' && (rooms?.length || (area >= 10 && area <= 5000))) {
              return {
                isHousePlan: true,
                rooms,
                totalAreaSqm: area >= 10 && area <= 5000 ? Number(area.toFixed(1)) : undefined,
                totalWallLengthM: wallM >= 5 && wallM <= 1500 ? Number(wallM.toFixed(1)) : undefined,
                doorCount: doors,
              };
            }
          }
        }
      }

      // Fallback for scanned / image-only PDFs: pull largest embedded JPEG page image and run Vision!
      const embeddedJpeg = extractLargestEmbeddedJpegFromPdf(nodeBuf);
      if (embeddedJpeg) {
        const visionRes = await runVisionOnImageDataUri(
          `data:image/jpeg;base64,${embeddedJpeg.toString('base64')}`
        );
        if (visionRes) return visionRes;
      }
      return { isHousePlan: true };
    }

    const imageInput =
      nodeBuf.byteLength <= 3.5 * 1024 * 1024
        ? `data:${contentType.split(';')[0] || 'image/jpeg'};base64,${nodeBuf.toString('base64')}`
        : mediaUrl;

    return await runVisionOnImageDataUri(imageInput);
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
  const resolvedSharedMedia =
    !args.mediaUrl && /https?:\/\//i.test(args.message)
      ? await resolveSharedPlanUrlFromMessage(args.message)
      : null;
  const effectiveMediaUrl = args.mediaUrl || resolvedSharedMedia?.mediaUrl;
  const effectiveMediaMime = args.mediaMimeType || resolvedSharedMedia?.mediaMimeType;

  const [rates, customRules, planVision] = await Promise.all([
    loadLivePricingRates(),
    loadCustomTrainingRules(),
    effectiveMediaUrl
      ? extractHousePlanAreaFromMedia(effectiveMediaUrl, effectiveMediaMime, args.message)
      : Promise.resolve(null),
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
  const rawDimMatches = Array.from(
    args.message.matchAll(
      /(\d+(?:\.\d+)?)\s*(mm|millimet(?:er|re)s?|m|meters?|metres?|ft|fts|feets?|foot|ff|f|')?\s*(?:x|×|by|\*)\s*(\d+(?:\.\d+)?)\s*(mm|millimet(?:er|re)s?|m|meters?|metres?|ft|fts|feets?|foot|ff|f|')?/gi
    )
  );
  const curHasExplicitMm = /\b(mm|millimet(?:er|re)s?)\b|\d\s*mm\b/i.test(args.message);
  const curHasExplicitMetres = !curHasExplicitMm && /\b(m|meters?|metres?|sqm|m2|m²)\b|\d\s*m\b/i.test(args.message);
  const curHasExplicitFeet = /\b(ft|fts|feets?|foot|sqft|sq\.?\s*ft)\b|\d\s*(?:ft|fts|ff|f|')(?=\b|[^a-z]|$)/i.test(args.message);
  // 1) Auto-MM Rule: Any dimension >= 500 (e.g. "1465*8000", "3500x4200") or explicit "mm" is MILLIMETRES (÷ 1000)!
  const detectedMmDims =
    rawDimMatches.length > 0 &&
    (curHasExplicitMm || rawDimMatches.some((m) => Math.max(parseFloat(m[1]), parseFloat(m[3])) >= 500));
  // 2) Simon's Default-Feet Rule: Recognize feet typos ("100ff", "30f") directly as feet, AND when NO unit is indicated
  // on dimensions with any side in 8..499 (e.g. "18 by 24", "34 x 28", "10 by 10"), count them as FEET automatically
  // and clearly notify the customer so they can correct us if they meant metres!
  const assumedBareDimsAsFeet =
    rawDimMatches.length > 0 &&
    !detectedMmDims &&
    !curHasExplicitMetres &&
    !curHasExplicitFeet &&
    rawDimMatches.some((m) => Math.max(parseFloat(m[1]), parseFloat(m[3])) >= 8);
  const explicitFeetDims =
    rawDimMatches.length > 0 && !detectedMmDims && !curHasExplicitMetres && curHasExplicitFeet;

  let deterministicFeetRooms: Array<{ name: string; length: number; width: number }> | undefined;
  let deterministicFeetAreaSqm: number | undefined;
  let deterministicFeetAreaSqft: number | undefined;
  if (detectedMmDims) {
    let totalSqmMm = 0;
    const roomsList: Array<{ name: string; length: number; width: number }> = [];
    rawDimMatches.forEach((m, idx) => {
      const aM = Number((parseFloat(m[1]) / 1000).toFixed(2));
      const bM = Number((parseFloat(m[3]) / 1000).toFixed(2));
      totalSqmMm += aM * bM;
      if (Math.min(aM, bM) <= 6.6 && aM >= 0.5 && bM >= 0.5) {
        roomsList.push({ name: `Room ${idx + 1}`, length: aM, width: bM });
      }
    });
    if (totalSqmMm >= 5 && totalSqmMm <= 5000) {
      deterministicFeetAreaSqm = Number(totalSqmMm.toFixed(2));
      (analysis as any).extractedAreaSqft = undefined;
      if (roomsList.length === rawDimMatches.length && roomsList.length > 0) {
        deterministicFeetRooms = roomsList;
      }
    }
  } else if (assumedBareDimsAsFeet || explicitFeetDims) {
    let totalSqft = 0;
    const roomsList: Array<{ name: string; length: number; width: number }> = [];
    rawDimMatches.forEach((m, idx) => {
      const aFt = parseFloat(m[1]);
      const bFt = parseFloat(m[3]);
      totalSqft += aFt * bFt;
      const aM = Number((aFt * 0.3048).toFixed(2));
      const bM = Number((bFt * 0.3048).toFixed(2));
      if (Math.min(aM, bM) <= 6.6 && aM >= 0.5 && bM >= 0.5) {
        roomsList.push({ name: `Room ${idx + 1}`, length: aM, width: bM });
      }
    });
    const convertedSqm = Number((totalSqft * 0.092903).toFixed(2));
    if (convertedSqm >= 5 && convertedSqm <= 5000) {
      deterministicFeetAreaSqft = Math.round(totalSqft);
      deterministicFeetAreaSqm = convertedSqm;
      (analysis as any).extractedAreaSqft = deterministicFeetAreaSqft;
      if (roomsList.length === rawDimMatches.length && roomsList.length > 0) {
        deterministicFeetRooms = roomsList;
      }
    }
  }

  // If the client just answered "Feet" / "Metres" / "Millimetres" to correct an earlier calculation,
  // look back at the last inbound message with bare dimensions (e.g. "24 by 20" or "1465*8000") and compute accurately!
  const isUnitReplyFeet = /^(?:in\s+)?(?:feet|feets|ft|fts|foot|square\s*feet|sq\.?\s*ft)[\s.!]*$/i.test(args.message.trim());
  const isUnitReplyMetres = /^(?:in\s+)?(?:metres?|meters?|m|sqm|square\s*met(?:er|re)s?)[\s.!]*$/i.test(args.message.trim());
  const isUnitReplyMm = /^(?:in\s+)?(?:mm|millimet(?:er|re)s?)[\s.!]*$/i.test(args.message.trim());
  let resolvedFromUnitReplyRooms: Array<{ name: string; length: number; width: number }> | undefined;
  let resolvedFromUnitReplyAreaSqm: number | undefined;
  let resolvedFromUnitReplyAreaSqft: number | undefined;
  if ((isUnitReplyFeet || isUnitReplyMetres || isUnitReplyMm) && !msgHasDigits) {
    const prevDimMsg = [...args.history]
      .reverse()
      .find(
        (h) =>
          h.direction === 'inbound' &&
          /(\d+(?:\.\d+)?)\s*(?:x|×|by|\*)\s*(\d+(?:\.\d+)?)/i.test(String(h.text || ''))
      );
    if (prevDimMsg) {
      const prevMatches = Array.from(
        String(prevDimMsg.text || '').matchAll(/(\d+(?:\.\d+)?)\s*(?:x|×|by|\*)\s*(\d+(?:\.\d+)?)/gi)
      );
      const parsedPrevRooms: Array<{ name: string; length: number; width: number }> = [];
      let totalSqft = 0;
      let totalSqm = 0;
      prevMatches.forEach((m, idx) => {
        const aRaw = parseFloat(m[1]);
        const bRaw = parseFloat(m[2]);
        if (isUnitReplyMm || Math.max(aRaw, bRaw) >= 500) {
          const aM = Number((aRaw / 1000).toFixed(2));
          const bM = Number((bRaw / 1000).toFixed(2));
          totalSqm += aM * bM;
          if (Math.min(aM, bM) <= 6.6) {
            parsedPrevRooms.push({ name: `Room ${idx + 1}`, length: aM, width: bM });
          }
        } else if (isUnitReplyFeet) {
          totalSqft += aRaw * bRaw;
          const aM = Number((aRaw * 0.3048).toFixed(2));
          const bM = Number((bRaw * 0.3048).toFixed(2));
          totalSqm += aM * bM;
          if (Math.min(aM, bM) <= 6.6) {
            parsedPrevRooms.push({ name: `Room ${idx + 1}`, length: aM, width: bM });
          }
        } else {
          totalSqm += aRaw * bRaw;
          if (Math.min(aRaw, bRaw) <= 6.6) {
            parsedPrevRooms.push({ name: `Room ${idx + 1}`, length: aRaw, width: bRaw });
          }
        }
      });
      if (totalSqm >= 5 && totalSqm <= 5000) {
        resolvedFromUnitReplyAreaSqm = Number(totalSqm.toFixed(2));
        if (isUnitReplyFeet && totalSqft >= 20) {
          resolvedFromUnitReplyAreaSqft = Math.round(totalSqft);
          (analysis as any).extractedAreaSqft = resolvedFromUnitReplyAreaSqft;
        }
        if (parsedPrevRooms.length === prevMatches.length && parsedPrevRooms.length > 0) {
          resolvedFromUnitReplyRooms = parsedPrevRooms;
        }
      }
    }
  }

  const rawTextRooms =
    deterministicFeetRooms ||
    (msgHasDigits && analysis.extractedRooms && analysis.extractedRooms.length > 0
      ? analysis.extractedRooms
      : undefined) ||
    resolvedFromUnitReplyRooms;

  // Guard: If a client gave a single house footprint like "13.0m x 12.0m" or "40 by 30 ft" (1 room where BOTH sides > 6.6m),
  // treat it as total house areaSqm (plus outer perimeter for wall panels) instead of an impossible 12m single-span room!
  let footprintAreaFromSingleBox: number | undefined;
  let footprintOuterWallM: number | undefined;
  let filteredTextRooms = rawTextRooms;
  if (rawTextRooms && rawTextRooms.length === 1) {
    const r0 = rawTextRooms[0];
    if (Math.min(Number(r0.length), Number(r0.width)) > 6.6) {
      footprintAreaFromSingleBox = Number((Number(r0.length) * Number(r0.width)).toFixed(2));
      footprintOuterWallM = Number((2 * (Number(r0.length) + Number(r0.width))).toFixed(1));
      filteredTextRooms = undefined;
    }
  }

  const planRooms =
    planVision?.isHousePlan && planVision?.rooms && planVision.rooms.length > 0
      ? planVision.rooms
      : undefined;
  const currentRooms = filteredTextRooms || planRooms;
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
      : footprintOuterWallM
      ? {
          totalWallLengthM: footprintOuterWallM,
          doorCount: 2,
          panelHeightM: 2.7,
        }
      : undefined;
  let currentArea =
    deterministicFeetAreaSqm ||
    footprintAreaFromSingleBox ||
    resolvedFromUnitReplyAreaSqm ||
    (msgHasDigits && analysis.extractedAreaSqm && analysis.extractedAreaSqm >= 5
      ? analysis.extractedAreaSqm
      : undefined) ||
    planAreaSqm;

  // Enforce strict sq.ft -> m² conversion ONLY when the message did NOT explicitly specify metres!
  const msgExplicitMetres =
    /\d\s*(?:m|mtrs?|meters?|metres?)\b/i.test(args.message) &&
    !/\b(?:ft|fts|feet|feets|sq\.?\s*ft)\b/i.test(args.message);
  const curSqft = Number((analysis as any).extractedAreaSqft || 0);
  if (
    !msgExplicitMetres &&
    !footprintAreaFromSingleBox &&
    curSqft >= 20 &&
    currentArea &&
    Math.abs(currentArea - curSqft) < Math.max(5, curSqft * 0.25)
  ) {
    currentArea = Number((curSqft * 0.092903).toFixed(2));
  }

  const currentBeamsOnly = msgHasDigits ? analysis.extractedBeamsOnly : undefined;

  // === 3-TRACK WALL PANELS DETECTOR (ZERO CONFUSION: SLABS vs HOUSE WALLING vs PERIMETER FENCE) ===
  const recentWallContextText = args.history
    .slice(-4)
    .map((h) => String(h.text || ''))
    .join(' ');
  const historyAskedWallType = /house\s+walling\s+or\s+(?:a\s+)?perimeter\s+wall|for\s+a\s+house\s+or\s+(?:a\s+)?(?:fence|perimeter)/i.test(
    lastOutboundText
  );
  const mentionsPerimeter =
    /\b(perimeter|fenc\w*|boundary|compound|plot|land\s+in|including\s+(?:the\s+)?gate|gate\b|h[-\s]?columns?|h[-\s]?beams?)\b/i.test(
      args.message
    ) ||
    (historyAskedWallType && /\b(perimeter|fence|fencing|plot|boundary)\b/i.test(args.message));
  const mentionsHouseWalling =
    /\b(house\s*wall\w*|walling\s*(?:a|my|the)?\s*house|room\s*wall\w*|single\s*room.*wall|wall\s*panels?\s*for\s*(?:a|my|the)?\s*(?:house|room|bungalow|bedsitter)|c[-\s]?channels?|partition)\b/i.test(
      args.message
    ) ||
    (historyAskedWallType && /\b(house|room|bungalow|bedsitter|home)\b/i.test(args.message)) ||
    (/\b(wall\s*panels?|precast\s*wall(?:s|ing)?|walling\s*panels?)\b/i.test(args.message) &&
      /\b(house|room|bedroom|bedsitter|bungalow|maisonette)\b/i.test(args.message) &&
      !mentionsPerimeter);
  const explicitlyMentionsWallPanels = /\b(wall\s*panels?|precast\s*wall(?:s|ing)?|walling\s*panels?|perimeter\s*wall|boundary\s*wall|fenc(?:e|ing)|h[-\s]?columns?|c[-\s]?channels?)\b/i.test(
    args.message
  );
  const alsoMentionsSlabsOrBeams = /\b(t[-\s]?beam|flat\s*beam|slab|hollow\s*block)\b/i.test(
    args.message
  );
  const recentWallTopic =
    Boolean(args.context.pendingWallPanels) ||
    /\b(wall\s*panels?|perimeter\s*wall|house\s*walling|h[-\s]?columns?|c[-\s]?channels?)\b/i.test(recentWallContextText);
  const msgSpecifiesWallHeight = /\b(2\.7\s*m?|3\.0\s*m?|3\s*m(?:etres?|eters?)?|9\s*ft|10\s*ft)\b/i.test(args.message);
  const isWallHeightFollowUp =
    recentWallTopic && !alsoMentionsSlabsOrBeams && msgSpecifiesWallHeight;

  // Deterministic Wall Panel dimension parser so plots ("50x100ft", "100 by 100ff including gate")
  // and linear runs ("40m perimeter wall", "10x10 single room wall panels") NEVER get misquoted as slabs!
  let deterministicWallPanels: ThreadLeadContext['pendingWallPanels'] | undefined;
  if ((mentionsPerimeter || (args.context.pendingWallPanels?.wallMode === 'perimeter' && msgHasDigits)) && !alsoMentionsSlabsOrBeams) {
    const sidesMatch = args.message.match(/(\d)\s*sides?/i);
    const sidesCount = sidesMatch ? Math.min(4, Math.max(1, parseInt(sidesMatch[1], 10))) : 4;
    const gateMatch = args.message.match(/(\d+(?:\.\d+)?)\s*(m|meters?|metres?|ft|feet|')?\s*gate/i);
    let gateWidthM: number | undefined;
    if (/\bno\s+gate|without\s+(?:a\s+)?gate\b/i.test(args.message)) {
      gateWidthM = 0;
    } else if (gateMatch) {
      const gVal = parseFloat(gateMatch[1]);
      gateWidthM = /ft|feet|'/i.test(gateMatch[2] || '') ? Number((gVal * 0.3048).toFixed(2)) : gVal;
    }
    if (rawDimMatches.length >= 1) {
      const a = parseFloat(rawDimMatches[0][1]);
      const b = parseFloat(rawDimMatches[0][3]);
      if (detectedMmDims) {
        deterministicWallPanels = {
          wallMode: 'perimeter',
          plotLengthM: Number((a / 1000).toFixed(2)),
          plotWidthM: Number((b / 1000).toFixed(2)),
          sidesCount,
          gateWidthM,
        };
      } else if (curHasExplicitMetres && !curHasExplicitFeet) {
        deterministicWallPanels = {
          wallMode: 'perimeter',
          plotLengthM: a,
          plotWidthM: b,
          sidesCount,
          gateWidthM,
        };
      } else {
        // Plot dimensions like "50x100", "100 by 100ff" -> FEET
        deterministicWallPanels = {
          wallMode: 'perimeter',
          plotLengthFt: a,
          plotWidthFt: b,
          sidesCount,
          gateWidthM,
        };
      }
    } else {
      const lenMatch = args.message.match(/(\d+(?:\.\d+)?)\s*(m|meters?|metres?|ft|fts|feet|feets|ff)\b/i);
      if (lenMatch) {
        const val = parseFloat(lenMatch[1]);
        const isFt = /ft|fts|feet|ff/i.test(lenMatch[2]);
        if (val >= 3 && val <= 5000) {
          deterministicWallPanels = {
            wallMode: 'perimeter',
            ...(isFt ? { totalWallLengthFt: val } : { totalWallLengthM: val }),
            gateWidthM,
          };
        }
      }
    }
  } else if ((mentionsHouseWalling || (args.context.pendingWallPanels?.wallMode === 'house' && msgHasDigits)) && !alsoMentionsSlabsOrBeams) {
    const heightMatch = args.message.match(/\b(2\.7|3\.0|3)\s*(?:m|meters?|metres?)\b/i);
    const panelHeightM = heightMatch ? (parseFloat(heightMatch[1]) >= 2.9 ? 3.0 : 2.7) : undefined;
    const doorMatch = args.message.match(/(\d+)\s*doors?/i);
    const doorCount = doorMatch ? parseInt(doorMatch[1], 10) : 1;
    if (rawDimMatches.length >= 1) {
      // Room or house box dimensions for walling -> total perimeter = sum of 2*(L+W)
      let totalFt = 0;
      let totalM = 0;
      // Ignore height mentions like "2.7m high" / "3m high" when deciding if room dimensions are metres or feet!
      const msgWithoutHeight = args.message.replace(/\b(?:2\.7|3\.0|3)\s*(?:m|meters?|metres?)\b/gi, '');
      const dimsHaveExplicitM = /\b(m|meters?|metres?)\b|\d\s*m\b/i.test(msgWithoutHeight);
      for (const rm of rawDimMatches) {
        const a = parseFloat(rm[1]);
        const b = parseFloat(rm[3]);
        const rmHasM = /^m(?:eters?|etres?)?$/i.test(rm[2] || '') || /^m(?:eters?|etres?)?$/i.test(rm[4] || '');
        const rmHasFt = /ft|fts|feet|foot|ff|^f$|'/i.test(rm[2] || '') || /ft|fts|feet|foot|ff|^f$|'/i.test(rm[4] || '');
        const isMetresRoom = !rmHasFt && (rmHasM || (dimsHaveExplicitM && !curHasExplicitFeet && Math.max(a, b) < 8));
        if (detectedMmDims) {
          totalM += 2 * (a / 1000 + b / 1000);
        } else if (isMetresRoom) {
          totalM += 2 * (a + b);
        } else {
          totalFt += 2 * (a + b);
        }
      }
      deterministicWallPanels = {
        wallMode: 'house',
        ...(totalFt > 0 ? { totalWallLengthFt: Number(totalFt.toFixed(1)) } : { totalWallLengthM: Number(totalM.toFixed(1)) }),
        doorCount,
        ...(panelHeightM ? { panelHeightM } : {}),
      };
    } else {
      const lenMatch = args.message.match(/(\d+(?:\.\d+)?)\s*(m|meters?|metres?|ft|fts|feet|feets|ff)\b/i);
      if (lenMatch) {
        const val = parseFloat(lenMatch[1]);
        const isFt = /ft|fts|feet|ff/i.test(lenMatch[2]);
        // Avoid confusing height "2.7m" / "3m" as total wall length!
        if (val > 3.5 && val <= 5000) {
          deterministicWallPanels = {
            wallMode: 'house',
            ...(isFt ? { totalWallLengthFt: val } : { totalWallLengthM: val }),
            doorCount,
            ...(panelHeightM ? { panelHeightM } : {}),
          };
        }
      }
    }
  }

  const llmWallPanels =
    msgHasDigits && !alsoMentionsSlabsOrBeams ? (analysis as any).extractedWallPanels : undefined;
  const currentWallPanels: ThreadLeadContext['pendingWallPanels'] | undefined =
    deterministicWallPanels ||
    (llmWallPanels
      ? {
          ...llmWallPanels,
          wallMode: mentionsPerimeter ? 'perimeter' : mentionsHouseWalling ? 'house' : llmWallPanels.wallMode,
        }
      : undefined);

  const wantsWallPanels = Boolean(
    !alsoMentionsSlabsOrBeams &&
      (explicitlyMentionsWallPanels ||
        mentionsPerimeter ||
        mentionsHouseWalling ||
        isWallHeightFollowUp ||
        Boolean(currentWallPanels) ||
        ((analysis as any).wantsWallPanelsQuote && !/\b(everything|all)\b/i.test(args.message)))
  );
  const isWallPanelsOnlyInquiry = Boolean(wantsWallPanels && !alsoMentionsSlabsOrBeams);

  // Also ensure direct WhatsApp photos are attached ONLY when client genuinely asks for photos/videos
  // (NEVER when client uploaded a photo/plan — "[Client sent a photo/plan]" contains the word "photo"!)
  const isUploadedMediaMessage =
    Boolean(args.mediaUrl) ||
    /^\[client sent a (?:photo\/plan|document|voice note|location)/i.test(args.message.trim());
  const cleanedMessageForVisuals = args.message
    .trim()
    .replace(/^\[client sent a (?:photo\/plan|document|voice note|location)(?::\s*)?/i, '')
    .replace(/\]$/, '')
    .trim();
  const asksForVisuals =
    !isUploadedMediaMessage &&
    Boolean(cleanedMessageForVisuals) &&
    /\b(photos?|pictures?|pics?|picha|images?|videos?|samples?|show\s*me\s*(?:your\s*)?(?:work|projects?|beams?|slabs?|floors?)|see\s+(?:this|these|the)\s*(?:beams?|blocks?|slabs?|floors?))\b/i.test(
      cleanedMessageForVisuals
    );
  if (isUploadedMediaMessage) {
    (analysis as any).photoAttachments = undefined;
  } else if (asksForVisuals && !(analysis as any).photoAttachments?.length) {
    (analysis as any).photoAttachments = PROJECT_PHOTO_ATTACHMENTS;
  }

  const hasCurrentMeasurements = Boolean(
    currentRooms || currentArea || currentBeamsOnly || currentWallPanels
  );

  // If we previously asked "flat beams or T-beams?" on pending measurements and the client replied
  // without choosing one (e.g. only gave their site location), automatically share BOTH quotes!
  const previouslyAskedBeamChoice = /flat\s*beams?\s+or\s+t[-\s]?beams?/i.test(lastOutboundText);
  const clientRepliedWithoutPickingBeam = Boolean(
    previouslyAskedBeamChoice &&
      (args.context.pendingAreaSqm || args.context.pendingRooms?.length) &&
      !explicitBeamChoice
  );
  const wantsBothBeamTypes =
    /\b(both|compare|flat.*and.*t[-\s]?beam|t[-\s]?beam.*and.*flat)\b/i.test(args.message) ||
    clientRepliedWithoutPickingBeam;
  // Informational question guard: if the client is asking a question ("do they work the same?", "what's the difference?",
  // "how do you charge transport?"), NEVER suppress their question with a duplicate quote PDF!
  const isPureInfoQuestion =
    /\b(do\s+(?:they|both)\s+work\s+the\s+same|work\s+the\s+same|what(?:'s|\s+is)\s+the\s+difference|difference\s+between|are\s+they\s+the\s+same|how\s+(?:strong|durable)|(?:t[-\s]?beam|flat\s*beam|beam|block|hollow\s*(?:block|pot))s?\s*(?:size|sizes|dimensions?|thickness|depth|weight)|size\s+of\s+(?:the\s+)?(?:t[-\s]?beam|flat\s*beam|beam|block|hollow))\b/i.test(
      args.message
    );
  const asksAboutTransport = /\b(transport|traspost|transportation|delivery|usafiri|deliver)\b/i.test(
    args.message
  );
  const hasBeamSelectionOrBoth = Boolean(
    !isPureInfoQuestion && (explicitBeamChoice || wantsBothBeamTypes)
  );

  // If client already received a quote and now asks for the OTHER beam type (e.g. "How about the flat beams quotation?", "what of tbeam"),
  // reuse lastQuotedAreaSqm — ONLY if it's NOT an informational comparison question like "Do they work the same. Flat beams and T beams"!
  const wantsComparisonQuote = Boolean(
    !msgHasDigits &&
      !isPureInfoQuestion &&
      !asksAboutTransport &&
      args.context.lastQuotedAreaSqm &&
      args.context.lastQuotedAreaSqm >= 5 &&
      analysis.extractedBeamType &&
      args.context.lastQuotedBeamType &&
      analysis.extractedBeamType !== args.context.lastQuotedBeamType
  );

  // Effective Wall Panels order (either Perimeter Wall with H-Columns OR House Walling with C-Channels)
  let effectiveWallPanels: ThreadLeadContext['pendingWallPanels'] | undefined;
  if (wantsWallPanels) {
    if (currentWallPanels) {
      effectiveWallPanels = currentWallPanels;
    } else if (args.context.pendingWallPanels) {
      const hMatch = args.message.match(/\b(2\.7|3\.0|3)\s*(?:m|meters?|metres?)\b/i);
      const updatedHeight = hMatch ? (parseFloat(hMatch[1]) >= 2.9 ? 3.0 : 2.7) : undefined;
      effectiveWallPanels = {
        ...args.context.pendingWallPanels,
        ...(mentionsPerimeter ? { wallMode: 'perimeter' } : mentionsHouseWalling ? { wallMode: 'house' } : {}),
        ...(updatedHeight ? { panelHeightM: updatedHeight } : {}),
      };
    }
  }

  const effectiveRooms =
    !effectiveWallPanels && !isWallPanelsOnlyInquiry && (currentRooms || (hasBeamSelectionOrBoth ? args.context.pendingRooms : undefined))
      ? currentRooms || (hasBeamSelectionOrBoth ? args.context.pendingRooms : undefined)
      : undefined;
  const effectiveArea =
    !effectiveWallPanels &&
    !isWallPanelsOnlyInquiry &&
    (currentArea ||
      (hasBeamSelectionOrBoth ? args.context.pendingAreaSqm : undefined) ||
      (wantsComparisonQuote ? args.context.lastQuotedAreaSqm : undefined))
      ? currentArea ||
        (hasBeamSelectionOrBoth ? args.context.pendingAreaSqm : undefined) ||
        (wantsComparisonQuote ? args.context.lastQuotedAreaSqm : undefined)
      : undefined;
  const effectiveBeamsOnly =
    !effectiveWallPanels &&
    !isWallPanelsOnlyInquiry &&
    (currentBeamsOnly || (explicitBeamChoice ? args.context.pendingBeamsOnly : undefined))
      ? currentBeamsOnly || (explicitBeamChoice ? args.context.pendingBeamsOnly : undefined)
      : undefined;
  const hasMeasurementsToPrice = Boolean(
    !isPureInfoQuestion &&
      (effectiveWallPanels || effectiveRooms || effectiveArea || effectiveBeamsOnly)
  );

  let savedQuote: SavedWhatsAppQuote | undefined;
  let extraSavedQuotes: SavedWhatsAppQuote[] | undefined;
  let bothSystemsComparison: AiCloserOutput['bothSystemsComparison'];
  let finalReply = analysis.replyText;

  if (effectiveWallPanels) {
    const wpRates = resolveWallPanelRates(rates);
    const isPerimeter = effectiveWallPanels.wallMode === 'perimeter';

    if (isPerimeter) {
      // PERIMETER WALL / FENCE: 3.0m sections x 4 horizontal panels (KES 900/m) + H-Columns (KES 3,500, 2 at every 90-deg corner, up to gate)
      const wpCalc = calculateWallPanels({
        wallMode: 'perimeter',
        totalWallLengthFt: effectiveWallPanels.totalWallLengthFt,
        totalWallLengthM: effectiveWallPanels.totalWallLengthM,
        plotLengthFt: effectiveWallPanels.plotLengthFt,
        plotWidthFt: effectiveWallPanels.plotWidthFt,
        plotLengthM: effectiveWallPanels.plotLengthM,
        plotWidthM: effectiveWallPanels.plotWidthM,
        sidesCount: effectiveWallPanels.sidesCount,
        gateWidthM: effectiveWallPanels.gateWidthM,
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
        `Here is your precast perimeter wall quote (${wpCalc.sectionCount} sections, ${wpCalc.panelCount} panels + ${wpCalc.accessoryCount} H-columns${wpCalc.plotSummary ? ` for ${wpCalc.plotSummary}` : ''}). Let us know what you think${!finalLocation ? ', and where the site is located' : ''}.`;
    } else {
      // HOUSE WALLING: Vertical 4" x 2ft panels (2.7m or 3.0m @ KES 900/m) + 2.0m C-Channels (KES 1,100)
      const hasHeight = Boolean(effectiveWallPanels.panelHeightM) || msgSpecifiesWallHeight;
      const alreadyAskedWallHeight = /2\.7m\s+or\s+3(?:\.0)?m|which\s+height/i.test(lastOutboundText);
      const hasPendingWalls = Boolean(args.context.pendingWallPanels);
      if (!hasHeight && !alreadyAskedWallHeight && !hasPendingWalls) {
        const lenDesc = effectiveWallPanels.totalWallLengthM
          ? `${effectiveWallPanels.totalWallLengthM}m`
          : `${effectiveWallPanels.totalWallLengthFt}ft`;
        finalReply =
          `For house walling we use 4" x 2ft vertical panels at KES ${wpRates.ratePerMetre}/m (available in 2.7m or 3m height) plus 2m C-channels at KES ${wpRates.cChannelRate.toLocaleString()} each. ` +
          `Would you like 2.7m or 3m height for your ${lenDesc} wall${!finalLocation ? ', and where is the site located' : ''}?`;
      } else {
        const wpCalc = calculateWallPanels({
          wallMode: 'house',
          totalWallLengthFt: effectiveWallPanels.totalWallLengthFt,
          totalWallLengthM: effectiveWallPanels.totalWallLengthM,
          doorCount: effectiveWallPanels.doorCount || 1,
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
          `Here is your precast house walling quote (${wpCalc.panelCount} panels x ${wpCalc.panelHeightM}m + ${wpCalc.accessoryCount} C-channels). Let us know what you think${!finalLocation ? ', and where the site is located' : ''}.`;
      }
    }
  } else if (isWallPanelsOnlyInquiry) {
    const wpRates = resolveWallPanelRates(rates);
    if (mentionsPerimeter) {
      finalReply = `For perimeter walls we use 3m sections with 4 horizontal panels at KES ${wpRates.ratePerMetre}/m plus H-columns at KES ${wpRates.hColumnRate.toLocaleString()} each (2 at every corner, counted up to the gate). Please share your plot size or wall length and where the site is located so we can quote.`;
    } else if (mentionsHouseWalling) {
      finalReply = `For house walling we use 4" x 2ft vertical panels (2.7m or 3m high) at KES ${wpRates.ratePerMetre}/m plus 2m C-channels at KES ${wpRates.cChannelRate.toLocaleString()} each to tie the tops together. Please share your house plan or wall length and where the site is located.`;
    } else {
      finalReply = `Our precast wall panels are KES ${wpRates.ratePerMetre}/m. Are they for house walling (vertical panels + C-channels at KES ${wpRates.cChannelRate.toLocaleString()}) or a perimeter wall / fence (horizontal panels + H-columns at KES ${wpRates.hColumnRate.toLocaleString()})?`;
    }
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
      ? `${Number((analysis as any).extractedAreaSqft).toLocaleString('en-KE')} sq.ft (${fmtAreaClean(areaSqm)} m²)`
      : `${fmtAreaClean(areaSqm)} m²`;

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
        ? `${Number((analysis as any).extractedAreaSqft).toLocaleString('en-KE')} sq.ft (${fmtAreaClean(displayArea)} m²)`
        : `${fmtAreaClean(displayArea)} m²`;
      const assumedFeetNote = assumedBareDimsAsFeet
        ? ' (counted in feet, let us know if you meant metres)'
        : '';
      finalReply =
        `Here are both options for ${sizeText}${finalLocation ? ` in ${finalLocation}` : ''}${assumedFeetNote} so you can compare.\n\nAre your walls already at slab/ring-beam level? We can arrange a technician site measurement or welcome you to our Ruiru yard behind Rubis to see the beams.`;
    } else if (!explicitBeamChoice) {
      const planRoomsPreview = planRooms?.length ? ` (${planRooms.length} rooms)` : '';
      const dimPreview = rawDimMatches
        .slice(0, 3)
        .map((m) => `${m[1]} x ${m[3]}`)
        .join(' and ');
      const cleanFeetArea = isSqftInput
        ? `${Number((analysis as any).extractedAreaSqft).toLocaleString('en-KE')} sq.ft / ${fmtAreaClean(areaSqm)} m²`
        : areaDisplayLabel;
      const prefix =
        planAreaSqm || planRooms?.length
          ? `Got the plan${planRoomsPreview}, about ${areaDisplayLabel}${finalLocation ? ` in ${finalLocation}` : ''}.`
          : assumedBareDimsAsFeet
          ? `Okay, we counted ${dimPreview} in feet (${cleanFeetArea})${finalLocation ? ` in ${finalLocation}` : ''}, let us know if you meant metres.`
          : `Okay, ${areaDisplayLabel}${finalLocation ? ` in ${finalLocation}` : ''}.`;
      finalReply =
        `${prefix} Should we quote flat beams or T-beams?${!finalLocation ? ' And where is the site located?' : ''}`;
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
        ? `${Number((analysis as any).extractedAreaSqft).toLocaleString('en-KE')} sq.ft (${fmtAreaClean(displayArea)} m²)`
        : `${fmtAreaClean(displayArea)} m²`;
      const assumedFeetNote = assumedBareDimsAsFeet
        ? ' We counted your measurements in feet — let us know if you meant metres.'
        : '';

      const closingInvite =
        ' Are your walls already at slab/ring-beam level? We can send our technician to measure on site or welcome you to our Ruiru yard behind Rubis to inspect the beams.';
      finalReply = asksAboutTransport
        ? `Transport${finalLocation ? ` to ${finalLocation}` : ''} is paid by the client depending on tonnage and distance, and we connect you with our driver for the exact rate. I've also attached the ${sizeText} (${chosenLabel}) quote so you can see the estimated tonnage.${assumedFeetNote}${closingInvite}`
        : assumedBareDimsAsFeet
        ? `Here is the quote for ${sizeText} (${chosenLabel}). We counted your measurements in feet, let us know if you meant metres.${closingInvite}`
        : `Here is the quote for ${sizeText} (${chosenLabel}).${closingInvite}`;
    }
  }

  // Safety guard: never allow LLM to falsely refuse negotiation ("fixed", "no negotiation")
  if (/\b(rates?\s+are\s+fixed|fixed\s+and\s+competitive|no\s+negotiation|non[-\s]?negotiable)\b/i.test(finalReply)) {
    finalReply = `Yes, we can look at a slight discount depending on the final quantities once we confirm the measurements.`;
  }

  // === SILA AI FIELD / SITE VISIT & TEAM ESCALATION HANDOFFS ===
  const trimmedMsg = args.message.trim();
  const isPureClosingAck =
    hasPreviousConversation &&
    !hasMeasurementsToPrice &&
    !inferredBeamFromAgreement &&
    !isUnitReplyFeet &&
    !isUnitReplyMetres &&
    !isUnitReplyMm &&
    (/^(ok|okay|k|sawa|sawa sawa|asante|thanks|thank you|noted|poa|alright|cool|sure|good|great|fine|👍|🙏|👌|\.+|[\s!.]*)$/i.test(
      trimmedMsg
    ) ||
      /\b(don'?t\s+call|do\s+not\s+call|stop\s*(?:charting|chatting|texting|messaging|bot|ai|replying)|ai\s*stop|bot\s*stop|don'?t\s*(?:text|chat|reply)|we\s+will\s+call\s+you|hope\s+to\s+(?:contact|hear|work|reach)|will\s+contact\s+you|i(?:'ll|\s+will|\s+shall)\s+(?:call\s+you|get\s+back\s+to\s+you|let\s+you\s+know|reach\s+out|contact\s+you)|let\s+me\s+(?:discuss|consult|think|check|confirm)\b.*(?:let\s+you\s+know|get\s+back)|let'?s\s+keep\s+in\s+touch|no\s+need\.?\s*don'?t|will\s+share\s+(?:once|when)|once\s+.*\s+ready\s+will\s+share|do\s+later|next\s+month)\b/i.test(
        trimmedMsg
      ));

  const isPoliteDeferralNeedingShortNote =
    isPureClosingAck &&
    trimmedMsg.length > 15 &&
    !/\b(don'?t\s+call|do\s+not\s+call|no\s+need|stop\s*(?:charting|chatting|texting|messaging|bot|ai|replying))\b/i.test(
      trimmedMsg
    );

  // Guard 1: ANTI-HALLUCINATION — NEVER claim we have an ongoing project or active site in any county/town!
  const asksAboutOngoingProjects =
    /\b(ongoing\s*projects?|current\s*projects?|active\s*projects?|any\s*(?:ongoing\s*)?(?:project|site|work)\s*(?:in|near|around|at)\b|projects?\s*(?:in|near|around)\s+[a-z]{3,}|where\s+exactly\s+(?:in|is\s+the\s+project)|site\s+to\s+inspect\s+in)\b/i.test(
      trimmedMsg
    );
  const replyHallucinatesOngoingProject =
    /\b(we\s+have\s+(?:an?\s+)?ongoing\s+project|our\s+current\s+project\s+is\s+in|currently\s+working\s+on\s+a\s+project\s+in|active\s+project\s+in|near\s+the\s+main\s+market)\b/i.test(
      finalReply
    );

  // Guard 2: UPLOADED-PLAN MEMORY — If client already uploaded a plan/PDF in this chat and no quote
  // has been issued yet, NEVER loop asking them for slab dimensions!
  const historyHasUploadedPlan =
    Boolean(args.context.hasUploadedPlan) ||
    args.history.some(
      (h) =>
        h.direction === 'inbound' &&
        /^\[client sent a (?:document|photo\/plan)/i.test((h.text || '').trim())
    );
  const isFollowUpOnUnquotedUploadedPlan =
    historyHasUploadedPlan &&
    !args.context.lastQuotedAreaSqm &&
    !hasMeasurementsToPrice &&
    !savedQuote &&
    !isPureClosingAck &&
    (/\b(shared\s*(?:the\s*)?(?:plan|pkan|drawing|pdf)|sent\s*(?:the\s*)?(?:plan|pkan|drawing|pdf)|no\s*idea\s*about\s*(?:the\s*)?(?:slab\s*|dka\s*)?dimension|don'?t\s*know\s*(?:the\s*)?dimension|check\s*(?:the\s*)?plan)\b/i.test(
      trimmedMsg
    ) ||
      /please\s+share\s+(?:your\s+)?(?:slab\s+)?(?:dimensions|length\s+and\s+width|house\s+plan)/i.test(
        finalReply
      ));

  const extractedAppointmentDate = extractAppointmentDate(trimmedMsg);
  const castingSignals = extractCastingSignals(trimmedMsg);

  const isSiteVisitOrFieldRequest =
    !hasMeasurementsToPrice &&
    !asksAboutOngoingProjects &&
    (castingSignals.isSiteVisit ||
      castingSignals.isYardVisit ||
      Boolean(extractedAppointmentDate) ||
      (Boolean(args.context.lastQuotedAreaSqm) &&
        /\b(i(?:'m|\s+am)\s+interested|looks?\s+good|let(?:'s|\s+us)\s+proceed|go\s+ahead|we\s+can\s+work\s+with|ready\s+to\s+proceed|walls?\s*(?:are\s*)?(?:ready|at\s*ring\s*beam|at\s*slab))\b/i.test(
          trimmedMsg
        )));

  const isCallOrHumanRequest =
    !hasMeasurementsToPrice &&
    !isPureClosingAck &&
    /\b(can\s+you\s+call|call\s+me|please\s+call|nipigie|pigia|give\s+me\s+a\s+call|voice\s+chat|i\s+call\?|talk\s+to\s+(?:a\s*)?human|speak\s+to\s+someone|real\s+person|are\s+you\s+(?:a\s*)?(?:bot|robot))\b/i.test(
      trimmedMsg
    );

  const isVoiceNoteOrUnreadablePlan =
    /^\[client sent a voice note\]/i.test(trimmedMsg) ||
    (Boolean(effectiveMediaUrl) && !hasMeasurementsToPrice && !savedQuote);

  let notifyTeam = false;
  let notifyTeamReason: AiCloserOutput['notifyTeamReason'];
  let notifyTeamSummary: string | undefined;

  if (isPoliteDeferralNeedingShortNote) {
    finalReply = `Noted, feel free to reach out anytime when ready.`;
  } else if (isPureClosingAck) {
    finalReply = '';
  } else if (asksAboutOngoingProjects || replyHallucinatesOngoingProject) {
    finalReply = `I have notified our team to confirm our nearest completed or ongoing projects to your area — they will get back to you shortly. You are also welcome to visit our factory yard in Ruiru, behind Rubis Petrol Station, to inspect our beams and hollow blocks.`;
    notifyTeam = true;
    notifyTeamReason = 'NEEDS_TEAM';
    notifyTeamSummary = `Client asked about ongoing/nearby projects: "${trimmedMsg.slice(0, 140)}"`;
  } else if (isFollowUpOnUnquotedUploadedPlan) {
    const beamNote = explicitBeamChoice
      ? ` (${explicitBeamChoice === 'tbeam' ? 'T-beams' : 'flat beams'})`
      : '';
    const locNote = finalLocation ? ` for ${finalLocation}` : '';
    finalReply = `Noted — we already have your plan${beamNote}${locNote}! Our technical team is reviewing your drawing now to prepare your official quote and will share it shortly.`;
    notifyTeam = true;
    notifyTeamReason = 'HOUSE_PLAN';
    notifyTeamSummary = `Client following up on uploaded plan${beamNote}${locNote}: "${trimmedMsg.slice(0, 120)}"`;
  } else if (isSiteVisitOrFieldRequest) {
    finalReply = extractedAppointmentDate
      ? `Noted! We have logged your appointment request for ${extractedAppointmentDate} and notified our team — our technician will call or text you shortly to confirm.${!finalLocation ? ' Where is the site located?' : ''}`
      : castingSignals.isYardVisit
      ? `You are welcome to visit our factory yard in Ruiru, behind Rubis Petrol Station. I have notified our team — let us know what day and time works best so we can expect you!`
      : `Our technician will call or text you shortly to arrange a suitable day for the site visit.${!finalLocation ? ' Where is the site located?' : ''}`;
    notifyTeam = true;
    notifyTeamReason = 'SITE_VISIT';
    notifyTeamSummary = extractedAppointmentDate
      ? `Appointment booked (${extractedAppointmentDate}): "${trimmedMsg.slice(0, 120)}"`
      : `Site/yard visit request: "${trimmedMsg.slice(0, 140)}"`;
  } else if (isCallOrHumanRequest) {
    finalReply = `I have notified the team and we will get back to you in a short while.`;
    notifyTeam = true;
    notifyTeamReason = 'CALL_REQUEST';
    notifyTeamSummary = `Client requested a call / team member: "${trimmedMsg.slice(0, 140)}"`;
  } else if (isVoiceNoteOrUnreadablePlan) {
    finalReply = /^\[client sent a voice note\]/i.test(trimmedMsg)
      ? `I have notified the team and we will get back to you in a short while.`
      : `Thanks, I received your plan. I have notified the team and we will get back to you in a short while.${!finalLocation ? ' Where is the site located?' : ''}`;
    notifyTeam = true;
    notifyTeamReason = /^\[client sent a voice note\]/i.test(trimmedMsg) ? 'NEEDS_TEAM' : 'HOUSE_PLAN';
    notifyTeamSummary = /^\[client sent a voice note\]/i.test(trimmedMsg)
      ? 'Client sent a voice note — needs team review.'
      : `Client shared a house plan that needs team review: "${trimmedMsg.slice(0, 120)}"`;
  } else if (
    !isPureClosingAck &&
    !hasMeasurementsToPrice &&
    !isWallPanelsOnlyInquiry &&
    (!analysis.shouldReply || !finalReply.trim() || analysis.confidence === 'low')
  ) {
    finalReply = `I have notified the team and we will get back to you in a short while.`;
    notifyTeam = true;
    notifyTeamReason = 'NEEDS_TEAM';
    notifyTeamSummary = `Pending client query for team: "${trimmedMsg.slice(0, 140)}"`;
  } else if (/notified\s+the\s+team|get\s+back\s+to\s+you\s+in\s+a\s+short\s+while|check\s+with\s+our\s+technician/i.test(finalReply)) {
    notifyTeam = true;
    notifyTeamReason = 'NEEDS_TEAM';
    notifyTeamSummary = `Escalated to team: "${trimmedMsg.slice(0, 140)}"`;
  }

  // First-message brand intro guard: always introduce Sila AI on a brand-new conversation (once only!)
  if (
    !hasPreviousConversation &&
    finalReply.trim() &&
    !savedQuote &&
    !/sila\s*ai/i.test(finalReply)
  ) {
    const strippedGreeting = finalReply.replace(/^(?:hi|hello|hey)[!.,\s]*/i, '').trim();
    finalReply = `Hi! I am Sila AI, SilaPrecast's AI assistant. ${strippedGreeting}`;
  }

  // Final human polish: strip weird LLM dashes/spaces, ".0 m²", and mid-chat "Hi!" greetings
  finalReply = humanizeReplyText(finalReply, hasPreviousConversation);

  // Global anti-repetition guard: NEVER repeat the exact same outbound message twice in a row
  // (except when client explicitly gave measurements/quote request — never silence a real quote!)
  const lastAiReply = [...args.history]
    .reverse()
    .find((h) => h.direction === 'outbound')
    ?.text?.trim();
  const isDuplicateReply =
    !hasMeasurementsToPrice &&
    !notifyTeam &&
    Boolean(finalReply?.trim()) &&
    Boolean(lastAiReply) &&
    finalReply.trim().toLowerCase() === lastAiReply!.toLowerCase();

  const finalShouldReply = isPoliteDeferralNeedingShortNote
    ? !isDuplicateReply
    : isPureClosingAck
    ? false
    : isDuplicateReply
    ? false
    : hasMeasurementsToPrice || isWallPanelsOnlyInquiry || notifyTeam
    ? true
    : analysis.shouldReply;

  return {
    intent: isSiteVisitOrFieldRequest
      ? 'BOOK_INSPECTION'
      : hasCurrentMeasurements
      ? 'PROVIDE_MEASUREMENTS'
      : analysis.intent,
    shouldReply: finalShouldReply,
    confidence: isDuplicateReply ? 'low' : hasMeasurementsToPrice || notifyTeam ? 'high' : analysis.confidence,
    skipReason: isPureClosingAck
      ? 'Short closing acknowledgement — left silent.'
      : isDuplicateReply
      ? 'Prevented repeating the previous reply — left silent for Simon to respond.'
      : notifyTeam
      ? notifyTeamSummary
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
    notifyTeam,
    notifyTeamReason,
    notifyTeamSummary,
    extractedAppointmentDate,
    extractedCastingTimeline: castingSignals.castingTimeline,
    savedQuote,
    extraSavedQuotes,
  };
}
