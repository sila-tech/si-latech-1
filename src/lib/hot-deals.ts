/**
 * @fileoverview Hot Deals, Site Visit Appointments & 20-Hour Free-Window Quote Follow-Up Engine.
 *
 * Stores all hot slab deals & booked site/yard appointments in Firestore `sales_activities`
 * with `channel: 'hot_deal'` (doc id `deal_${cleanPhone}`) so it works seamlessly with
 * existing Firestore rules and syncs live to the Admin Dashboard.
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  appendWhatsAppMessage,
  getFreeWindowInfo,
  getWhatsAppSettings,
  listWhatsAppThreads,
  normalizePhone,
  sendOutboundWhatsAppDocument,
  sendOutboundWhatsAppText,
  upsertWhatsAppThread,
} from './whatsapp-provider';
import {
  createAndSaveWhatsAppQuote,
  loadLivePricingRates,
} from './whatsapp-ai-closer';

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
  authDomain: 'si-latech.firebaseapp.com',
  projectId: 'si-latech',
};

function getServerDb() {
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  return getFirestore(app);
}

export type HotDealType =
  | 'site_visit'
  | 'yard_visit'
  | 'hot_slab_quote'
  | 'apartment_project'
  | 'call_request';

export type HotDealPriority = 'urgent' | 'hot' | 'warm';

export type HotDealStatus =
  | 'new'
  | 'called'
  | 'appointment_booked'
  | 'visited'
  | 'closed_won'
  | 'lost';

export interface HotDealRecord {
  id: string;
  channel: 'hot_deal';
  phone: string;
  clientName: string;
  location: string;
  inTargetCorridor: boolean;
  dealType: HotDealType;
  priority: HotDealPriority;
  status: HotDealStatus;
  productType?: 'tbeam' | 'flat' | 'both' | 'wall_panels';
  areaSqm?: number;
  estimatedValueKes?: number;
  invoiceNumber?: string;
  appointmentDate?: string;
  castingTimeline?: string;
  notes?: string;
  lastClientMessage?: string;
  source?: string;
  followUpSentAtMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

const TARGET_CORRIDOR_REGEX =
  /\b(kiambu|ruiru|juja|thika|kikuyu|limuru|githunguri|gatundu|kabete|banana|membley|tatu|nairobi|embakasi|tassia|kasarani|roysambu|ruaka|karen|langata|kilimani|westlands|utawala|ruai|kamulu|joska|malaa|kangundo|machakos|syokimau|mlolongo|athi\s*river|katani|matuu|tala|makueni|wote|emali|makindu|kibwezi|sultan\s*hamud|murang'?a|kenol|makuyu|kangema|kandara|maragua|kirinyaga|kerugoya|sagana|kutus|embu|runyenjes|siakago|meru|nkubu|maua|timau|chuka|nanyuki|laikipia|nyeri|karatina|isiolo)\b/i;

export function isTargetCorridorLocation(location?: string): boolean {
  if (!location) return false;
  return TARGET_CORRIDOR_REGEX.test(location);
}

/**
 * Extracts explicit appointment dates/days in English or Swahili/Sheng
 * (e.g. "Akunje on 4th Jan '27", "come on Monday", "15th January", "kesho", "tomorrow").
 */
export function extractAppointmentDate(text: string): string | undefined {
  if (!text) return undefined;
  const cleaned = text.replace(/\s+/g, ' ').trim();

  // Pattern 1: "4th Jan '27", "15 Jan 2027", "Jan 4", "4/1/2027", "04-01-2027"
  const m1 = cleaned.match(
    /\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*['’]?\d{2,4})?)\b/i
  );
  if (m1?.[1]) return m1[1].trim();

  const m2 = cleaned.match(
    /\b((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*['’]?\d{2,4})?)\b/i
  );
  if (m2?.[1]) return m2[1].trim();

  const m3 = cleaned.match(/\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/);
  if (m3?.[1]) return m3[1].trim();

  // Pattern 2: "on Monday", "this Friday", "next Tuesday", "tomorrow", "kesho"
  const m4 = cleaned.match(
    /\b((?:this|next|on)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|tomorrow|kesho|jumatatu|jumanne|jumatano|alhamisi|ijumaa|jumamosi)\b/i
  );
  if (m4?.[1]) return m4[1].trim();

  return undefined;
}

/**
 * Detects slab casting readiness & project scale signals.
 */
export function extractCastingSignals(text: string): {
  castingTimeline?: string;
  isReadySoon: boolean;
  isApartmentProject: boolean;
  isYardVisit: boolean;
  isSiteVisit: boolean;
} {
  const t = (text || '').toLowerCase();
  const isApartmentProject =
    /\b(apartment|apartments|flats|bedsitter|rental|multi[-\s]?storey|storey|floors?|3\s*floors?|4\s*floors?|5\s*floors?|6\s*floors?|7\s*floors?|8\s*floors?|commercial\s*building)\b/i.test(
      t
    );
  const isYardVisit =
    /\b(visit\s*(?:your\s*)?(?:yard|factory|office|shop)|come\s*(?:to\s*)?(?:your\s*)?(?:yard|ruiru|factory)|where\s*are\s*you\s*located|directions?\s*to\s*(?:your\s*)?yard|see\s*samples?)\b/i.test(
      t
    );
  const isSiteVisit =
    /\b(site\s*(?:visit|inspection|survey|check|measurement)|field\s*(?:visit|work|check|team)|come\s*(?:to\s*(?:the\s*)?site|measure|and\s*measure|visit)|visit\s*(?:my|the|our)?\s*site|technician\s*(?:visit|come|pass\s*by|measure)|schedule\s*(?:a\s*)?(?:site\s*)?visit|book\s*(?:a\s*)?(?:site\s*)?(?:visit|inspection)|akunje|akuje|mwambie\s*akuje|kuja\s*site|pima\s*site)\b/i.test(
      t
    );

  let castingTimeline: string | undefined;
  let isReadySoon = false;

  if (/\b(ring\s*beam|lintel|walls?\s*(?:are\s*)?(?:ready|done|up|complete)|casting\s*(?:this\s*week|next\s*week|soon|now|immediately)|ready\s*(?:to\s*cast|now|this\s*week|next\s*week)|urgent|asap)\b/i.test(t)) {
    castingTimeline = 'Ready now / walls at slab level';
    isReadySoon = true;
  } else if (/\b(this\s*month|next\s*month|jan(?:uary)?|in\s*(?:1|2|3|two|three)\s*weeks?)\b/i.test(t)) {
    castingTimeline = 'Casting within 2–4 weeks';
    isReadySoon = true;
  } else if (/\b(still\s*planning|budgeting|later\s*this\s*year|next\s*year|approval)\b/i.test(t)) {
    castingTimeline = 'Planning / awaiting approval';
  }

  return { castingTimeline, isReadySoon, isApartmentProject, isYardVisit, isSiteVisit };
}

export async function recordHotDealOrAppointment(args: {
  phone: string;
  clientName?: string;
  location?: string;
  dealType: HotDealType;
  priority?: HotDealPriority;
  productType?: 'tbeam' | 'flat' | 'both' | 'wall_panels';
  areaSqm?: number;
  estimatedValueKes?: number;
  invoiceNumber?: string;
  appointmentDate?: string;
  castingTimeline?: string;
  notes?: string;
  lastClientMessage?: string;
  source?: string;
}): Promise<HotDealRecord | null> {
  const cleanPhone = normalizePhone(args.phone);
  if (!cleanPhone) return null;

  const db = getServerDb();
  const docId = `deal_${cleanPhone}`;
  const ref = doc(db, 'sales_activities', docId);
  const existingSnap = await getDoc(ref).catch(() => null);
  const existing = existingSnap?.exists() ? (existingSnap.data() as Partial<HotDealRecord>) : null;
  const now = Date.now();

  const resolvedLocation = args.location || existing?.location || '';
  const inTargetCorridor = isTargetCorridorLocation(resolvedLocation);
  const resolvedAppointment = args.appointmentDate || existing?.appointmentDate;
  const resolvedArea = args.areaSqm || existing?.areaSqm;
  const resolvedValue = args.estimatedValueKes || existing?.estimatedValueKes;

  // Escalate priority cleanly (never downgrade an existing 'urgent' appointment to 'warm')
  const computedPriority: HotDealPriority =
    args.priority ||
    (args.dealType === 'site_visit' ||
    args.dealType === 'call_request' ||
    Boolean(resolvedAppointment) ||
    args.dealType === 'apartment_project' ||
    (resolvedArea && resolvedArea >= 100) ||
    (resolvedValue && resolvedValue >= 300000)
      ? 'urgent'
      : (resolvedArea && resolvedArea >= 45) || inTargetCorridor
      ? 'hot'
      : 'warm');

  const finalPriority: HotDealPriority =
    existing?.priority === 'urgent' || computedPriority === 'urgent'
      ? 'urgent'
      : existing?.priority === 'hot' || computedPriority === 'hot'
      ? 'hot'
      : 'warm';

  const resolvedStatus: HotDealStatus =
    existing?.status && existing.status !== 'new'
      ? existing.status
      : resolvedAppointment || args.dealType === 'site_visit'
      ? 'appointment_booked'
      : 'new';

  const resolvedName =
    (args.clientName && !args.clientName.startsWith('+') ? args.clientName : undefined) ||
    (existing?.clientName && !existing.clientName.startsWith('+') ? existing.clientName : undefined) ||
    `+${cleanPhone}`;

  const record: HotDealRecord = {
    id: docId,
    channel: 'hot_deal',
    phone: cleanPhone,
    clientName: resolvedName,
    location: resolvedLocation,
    inTargetCorridor,
    dealType:
      resolvedAppointment || args.dealType === 'site_visit'
        ? 'site_visit'
        : existing?.dealType === 'apartment_project' || args.dealType === 'apartment_project'
        ? 'apartment_project'
        : args.dealType,
    priority: finalPriority,
    status: resolvedStatus,
    ...(args.productType || existing?.productType
      ? { productType: args.productType || existing?.productType }
      : {}),
    ...(resolvedArea ? { areaSqm: Number(resolvedArea) } : {}),
    ...(resolvedValue ? { estimatedValueKes: Math.round(Number(resolvedValue)) } : {}),
    ...(args.invoiceNumber || existing?.invoiceNumber
      ? { invoiceNumber: args.invoiceNumber || existing?.invoiceNumber }
      : {}),
    ...(resolvedAppointment ? { appointmentDate: resolvedAppointment } : {}),
    ...(args.castingTimeline || existing?.castingTimeline
      ? { castingTimeline: args.castingTimeline || existing?.castingTimeline }
      : {}),
    ...(args.notes || existing?.notes
      ? { notes: args.notes || existing?.notes }
      : {}),
    ...(args.lastClientMessage || existing?.lastClientMessage
      ? { lastClientMessage: (args.lastClientMessage || existing?.lastClientMessage || '').slice(0, 220) }
      : {}),
    source: args.source || existing?.source || 'whatsapp_ai',
    ...(existing?.followUpSentAtMs ? { followUpSentAtMs: existing.followUpSentAtMs } : {}),
    createdAtMs: existing?.createdAtMs || now,
    updatedAtMs: now,
  };

  await setDoc(ref, record, { merge: true });
  return record;
}

export interface AutoFollowUpRunResult {
  ok: boolean;
  checkedThreads: number;
  eligibleCount: number;
  sentCount: number;
  sentTo: Array<{ phone: string; clientName: string; location?: string; invoiceNumber?: string }>;
  errors: Array<{ phone: string; error: string }>;
}

/**
 * Sends a single warm, human-sounding WhatsApp check-in to quoted clients who
 * haven't replied yet, strictly INSIDE their FREE 24h / 72h Meta window ($0 cost!)
 * between 14 and 22.5 hours (or up to 68h for 72h CTWA ad windows) after last inbound message.
 */
export async function runAutoQuoteFollowUps(options?: {
  minHoursSinceLastReply?: number;
  maxSend?: number;
  dryRun?: boolean;
}): Promise<AutoFollowUpRunResult> {
  const minHours = options?.minHoursSinceLastReply ?? 14;
  const maxSend = options?.maxSend ?? 10;
  const settings = await getWhatsAppSettings();
  const threads = await listWhatsAppThreads(80);
  const now = Date.now();
  const db = getServerDb();

  const bossPhone = normalizePhone(process.env.BOSS_ALERT_PHONE || '254741557960');
  const sentTo: AutoFollowUpRunResult['sentTo'] = [];
  const errors: AutoFollowUpRunResult['errors'] = [];
  let eligibleCount = 0;

  for (const t of threads) {
    if (sentTo.length >= maxSend) break;
    const cleanPhone = normalizePhone(t.phone);
    if (!cleanPhone || cleanPhone === bossPhone) continue;
    if (t.aiPaused) continue;
    if (t.lastMessageDirection !== 'outbound') continue;

    // Respect opt-outs / stop requests strictly
    const lastText = String(t.lastMessageText || '').toLowerCase();
    if (/stop|don'?t\s+call|charting|no\s+need/.test(lastText)) continue;

    // Strictly verify FREE messaging window is STILL OPEN with at least 30 min buffer
    const win = getFreeWindowInfo(t);
    if (!win.isOpen || win.expiresAt - now < 30 * 60 * 1000) continue;

    // CASE A: Client shared measurements/plan, AI asked "flat beams or T-beams?", and client
    // hasn't replied after >= 2 hours -> automatically share BOTH Flat Beams & T-Beams quotes!
    const hasPendingDims = Boolean(
      !t.latestQuote &&
        ((t.pendingAreaSqm && Number(t.pendingAreaSqm) > 0) ||
          (Array.isArray(t.pendingRooms) && t.pendingRooms.length > 0))
    );
    const hoursSinceOutbound = (now - (t.lastMessageAt || 0)) / (1000 * 60 * 60);

    if (hasPendingDims && hoursSinceOutbound >= 2) {
      eligibleCount++;
      if (options?.dryRun) {
        sentTo.push({
          phone: cleanPhone,
          clientName: t.clientName,
          location: t.location,
          invoiceNumber: 'AUTO_BOTH_QUOTES',
        });
        continue;
      }

      try {
        const rates = await loadLivePricingRates();
        const rooms =
          Array.isArray(t.pendingRooms) && t.pendingRooms.length > 0
            ? t.pendingRooms
            : undefined;
        const areaSqm = !rooms && t.pendingAreaSqm ? Number(t.pendingAreaSqm) : undefined;
        const [flatSaved, tbeamSaved] = await Promise.all([
          createAndSaveWhatsAppQuote({
            phone: cleanPhone,
            clientName: t.clientName,
            location: t.location || 'Kenya',
            beamType: 'flat',
            rooms,
            areaSqm,
            rates,
            isSimulation: false,
            leadSource: t.source || 'whatsapp_ai',
          }),
          createAndSaveWhatsAppQuote({
            phone: cleanPhone,
            clientName: t.clientName,
            location: t.location || 'Kenya',
            beamType: 'tbeam',
            rooms,
            areaSqm,
            rates,
            isSimulation: false,
            leadSource: t.source || 'whatsapp_ai',
          }),
        ]);

        const bothMsg =
          `Hi! Since you hadn't picked between Flat Beams and T-Beams yet, I have shared both official quotes for your ${flatSaved.totalArea.toFixed(1)} m² slab${t.location ? ` in ${t.location}` : ''} so you can compare side by side:\n` +
          `1. Flat Beams (${flatSaved.invoiceNumber})\n` +
          `2. Prestressed T-Beams — zero deck formwork (${tbeamSaved.invoiceNumber})\n\n` +
          `Are your walls already at slab/ring-beam level? We can arrange a technician site measurement or welcome you to our Ruiru yard behind Rubis.`;

        const sendRes = await sendOutboundWhatsAppText(cleanPhone, bothMsg, settings.fromNumber);
        if (!sendRes.ok) {
          errors.push({ phone: cleanPhone, error: sendRes.error || 'Auto-both send failed' });
          continue;
        }

        await sendOutboundWhatsAppDocument({
          toPhone: cleanPhone,
          pdfUrl: flatSaved.pdfUrl,
          filename: flatSaved.pdfFilename,
          caption: `Flat Beams Quote (${flatSaved.invoiceNumber})`,
          fromNumberOverride: settings.fromNumber,
        }).catch(() => {});

        await sendOutboundWhatsAppDocument({
          toPhone: cleanPhone,
          pdfUrl: tbeamSaved.pdfUrl,
          filename: tbeamSaved.pdfFilename,
          caption: `T-Beams Quote (${tbeamSaved.invoiceNumber})`,
          fromNumberOverride: settings.fromNumber,
        }).catch(() => {});

        const ts = Date.now();
        const quoteSummary = {
          projectId: flatSaved.projectId,
          quoteId: flatSaved.quoteId,
          invoiceNumber: flatSaved.invoiceNumber,
          beamType: 'flat' as const,
          totalArea: flatSaved.totalArea,
          totalBlocks: flatSaved.totalBlocks,
          totalBeamsM: flatSaved.totalBeamsM,
          totalTonnage: flatSaved.totalTonnage,
          grandTotal: flatSaved.grandTotal,
          pdfFilename: flatSaved.pdfFilename,
          pdfUrl: flatSaved.pdfUrl,
          createdAt: new Date().toISOString(),
        };

        await appendWhatsAppMessage(cleanPhone, {
          externalId: sendRes.messageId,
          direction: 'outbound',
          sender: 'ai',
          text: bothMsg,
          timestampMs: ts,
          quote: quoteSummary,
          deliveryProvider: sendRes.provider,
        }).catch(() => {});

        await upsertWhatsAppThread(cleanPhone, {
          latestQuote: quoteSummary,
          pendingAreaSqm: null,
          pendingRooms: null,
          lastMessageText: bothMsg,
          lastMessageDirection: 'outbound',
          lastMessageAt: ts,
        }).catch(() => {});

        await recordHotDealOrAppointment({
          phone: cleanPhone,
          clientName: t.clientName,
          location: t.location || '',
          dealType: 'hot_slab_quote',
          productType: 'both',
          areaSqm: flatSaved.totalArea,
          estimatedValueKes: flatSaved.grandTotal,
          invoiceNumber: `${flatSaved.invoiceNumber} / ${tbeamSaved.invoiceNumber}`,
          notes: 'Auto-sent both Flat & T-Beam quotes after client did not choose a beam type.',
          source: t.source || 'whatsapp_ai',
        }).catch(() => {});

        sentTo.push({
          phone: cleanPhone,
          clientName: t.clientName,
          location: t.location,
          invoiceNumber: `${flatSaved.invoiceNumber} / ${tbeamSaved.invoiceNumber}`,
        });
      } catch (e: any) {
        errors.push({ phone: cleanPhone, error: e?.message || 'Auto-both quote error' });
      }
      continue;
    }

    // CASE B: Already quoted -> warm check-in after minHours (14-22h)
    if (!t.latestQuote) continue;
    if ((t as any).followUpSentAtMs) continue;
    if (hoursSinceOutbound < minHours) continue;

    eligibleCount++;
    if (options?.dryRun) {
      sentTo.push({
        phone: cleanPhone,
        clientName: t.clientName,
        location: t.location,
        invoiceNumber: t.latestQuote.invoiceNumber,
      });
      continue;
    }

    const locText = t.location ? ` for your ${t.location} project` : '';
    const followUpMsg =
      `Hi! Just checking in on the slab quote${locText} (${t.latestQuote.invoiceNumber}). ` +
      `Are your walls at slab level yet? We can send our technician for exact site measurements, ` +
      `or welcome you to our Ruiru yard behind Rubis to see the beams and hollow blocks firsthand. ` +
      `You can also call us directly on +254 185 218 251 anytime.`;

    const sendRes = await sendOutboundWhatsAppText(cleanPhone, followUpMsg, settings.fromNumber);
    if (!sendRes.ok) {
      errors.push({ phone: cleanPhone, error: sendRes.error || 'Send failed' });
      continue;
    }

    const ts = Date.now();
    await appendWhatsAppMessage(cleanPhone, {
      externalId: sendRes.messageId,
      direction: 'outbound',
      sender: 'ai',
      text: followUpMsg,
      timestampMs: ts,
      deliveryProvider: sendRes.provider,
    }).catch(() => {});

    await upsertWhatsAppThread(cleanPhone, {
      lastMessageText: followUpMsg,
      lastMessageDirection: 'outbound',
      lastMessageAt: ts,
      followUpSentAtMs: ts,
    } as any).catch(() => {});

    await setDoc(
      doc(db, 'sales_activities', `deal_${cleanPhone}`),
      { followUpSentAtMs: ts, updatedAtMs: ts },
      { merge: true }
    ).catch(() => {});

    sentTo.push({
      phone: cleanPhone,
      clientName: t.clientName,
      location: t.location,
      invoiceNumber: t.latestQuote.invoiceNumber,
    });
  }

  return {
    ok: true,
    checkedThreads: threads.length,
    eligibleCount,
    sentCount: sentTo.length,
    sentTo,
    errors,
  };
}

export async function listHotDeals(limitCount = 60): Promise<HotDealRecord[]> {
  const db = getServerDb();
  const q = query(collection(db, 'sales_activities'), where('channel', '==', 'hot_deal'));
  const snap = await getDocs(q);
  const items: HotDealRecord[] = [];
  snap.forEach((d) => items.push({ ...(d.data() as HotDealRecord), id: d.id }));
  items.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  return items.slice(0, limitCount);
}
