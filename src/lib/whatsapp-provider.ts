/**
 * @fileoverview Server-only WhatsApp Coexistence (YCloud + Meta Cloud API) Provider & Firestore Thread Store.
 *
 * Storage layout (uses existing authorized Firestore collections — no firestore.rules changes required):
 * - Settings (non-secret): `settings/whatsapp`
 * - Threads: `sales_activities/wa_{cleanPhone}` (with `channel: 'whatsapp'`)
 * - Messages: `sales_activities/wa_{cleanPhone}/messages/{msgId}`
 *
 * SECURITY: Never store API keys or tokens in Firestore. All credentials live strictly in server env / Secret Manager.
 */

import crypto from 'crypto';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
  authDomain: 'si-latech.firebaseapp.com',
  projectId: 'si-latech',
};

function getServerDb() {
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  return getFirestore(app);
}

export type WhatsAppAiMode = 'off' | 'copilot' | 'autopilot';

export interface WhatsAppTrainingRule {
  id: string;
  triggers: string[];
  reply: string;
  active: boolean;
}

export interface WhatsAppSettings {
  aiMode: WhatsAppAiMode;
  provider: 'ycloud' | 'meta_cloud';
  fromNumber: string;
  defaultBeamType: 'flat' | 'tbeam';
  autoSendQuotePdf: boolean;
  autoPauseOnHumanReply: boolean;
  trainingRules?: WhatsAppTrainingRule[];
  updatedAt?: string;
}

export const DEFAULT_WHATSAPP_SETTINGS: WhatsAppSettings = {
  aiMode: 'copilot',
  provider: 'ycloud',
  fromNumber: '+254185218251',
  defaultBeamType: 'flat',
  autoSendQuotePdf: true,
  autoPauseOnHumanReply: true,
  trainingRules: [],
};

export interface WhatsAppQuoteSummary {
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
  createdAt?: string;
}

export interface WhatsAppThread {
  id: string;
  phone: string;
  clientName: string;
  location?: string;
  beamType?: 'flat' | 'tbeam';
  lastMessageText: string;
  lastMessageDirection: 'inbound' | 'outbound';
  lastMessageAt: number;
  lastInboundAt: number;
  freeWindowHours: number; // 24h normal, 72h for Click-to-WhatsApp Ad referrals
  unreadCount: number;
  aiPaused: boolean;
  needsHumanReview?: boolean;
  skipReason?: string | null;
  pendingDraft?: string | null;
  pendingQuote?: WhatsAppQuoteSummary | null;
  latestQuote?: WhatsAppQuoteSummary | null;
  pendingAreaSqm?: number | null;
  pendingRooms?: Array<{ name: string; length: number; width: number }> | null;
  pendingBeamsOnly?: { pieces: number; lengthM: number; totalMetres: number } | null;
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
  } | null;
  source?: string;
  lastPlanUrl?: string;
  channel: 'whatsapp';
  freeWindow?: FreeWindowInfo;
}

export interface WhatsAppMessageRecord {
  id: string;
  externalId?: string;
  direction: 'inbound' | 'outbound';
  sender: 'client' | 'ai' | 'admin' | 'phone';
  text: string;
  timestampMs: number;
  timestampIso: string;
  quote?: WhatsAppQuoteSummary | null;
  deliveryProvider?: string;
  deliveryError?: string;
  mediaUrl?: string;
  mediaMimeType?: string;
}

export interface FreeWindowInfo {
  isOpen: boolean;
  windowHours: number;
  expiresAt: number;
  hoursLeft: number;
  minutesLeft: number;
  waMeUrl: string;
}

export interface WhatsAppProviderStatus {
  ycloudConfigured: boolean;
  metaCloudConfigured: boolean;
  activeProvider: 'ycloud' | 'meta_cloud' | 'unconfigured';
  webhookUrl: string;
  verifyToken: string;
  ycloudSignatureEnforced: boolean;
  geminiConfigured: boolean;
  fromNumber: string;
}

/**
 * Detects a Meta WhatsApp Business-Scoped User ID (BSUID) used by WhatsApp Username
 * contacts (e.g. `KE.1147155438164880` for `@vickyojowi`) who message without sharing a phone number.
 */
export function isWhatsAppBsuid(raw: string): boolean {
  return /^[A-Z]{2}\.[A-Za-z0-9._-]{6,}$/i.test(String(raw || '').trim());
}

/**
 * Normalizes a phone number into clean digits without `+` (e.g. `254712345678`),
 * OR preserves a Meta BSUID (`KE.1147155438164880`) cleanly for WhatsApp Username contacts.
 */
export function normalizePhone(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (isWhatsAppBsuid(trimmed)) {
    return trimmed;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) {
    return `254${digits.slice(1)}`;
  }
  if (digits.startsWith('7') && digits.length === 9) {
    return `254${digits}`;
  }
  if (digits.startsWith('1') && digits.length === 9) {
    return `254${digits}`;
  }
  return digits;
}

export function formatE164(raw: string): string {
  const clean = normalizePhone(raw);
  if (!clean) return '';
  return isWhatsAppBsuid(clean) ? clean : `+${clean}`;
}

export function getThreadDocId(phone: string): string {
  return `wa_${normalizePhone(phone)}`;
}

export function buildWaMeUrl(phone: string, prefillText?: string): string {
  const clean = normalizePhone(phone);
  const base = `https://wa.me/${clean}`;
  if (!prefillText) return base;
  return `${base}?text=${encodeURIComponent(prefillText)}`;
}

export function getFreeWindowInfo(
  thread: Pick<WhatsAppThread, 'phone' | 'lastInboundAt' | 'freeWindowHours'>
): FreeWindowInfo {
  const windowHours = Number(thread.freeWindowHours) > 24 ? Number(thread.freeWindowHours) : 24;
  const lastInboundAt = Number(thread.lastInboundAt) || 0;
  const expiresAt = lastInboundAt + windowHours * 3600_000;
  const remainingMs = Math.max(0, expiresAt - Date.now());
  const isOpen = lastInboundAt > 0 && remainingMs > 0;
  const hoursLeft = Math.floor(remainingMs / 3600_000);
  const minutesLeft = Math.floor((remainingMs % 3600_000) / 60_000);

  return {
    isOpen,
    windowHours,
    expiresAt,
    hoursLeft,
    minutesLeft,
    waMeUrl: buildWaMeUrl(
      thread.phone,
      'Hi! Following up from SilaPrecast & EcoSlabs regarding your slab project.'
    ),
  };
}

export function getWhatsAppProviderStatus(fromNumberOverride?: string): WhatsAppProviderStatus {
  const ycloudKey = (process.env.YCLOUD_API_KEY || '').trim();
  const metaToken = (process.env.META_ACCESS_TOKEN || '').trim();
  const metaPhoneId = (process.env.META_PHONE_NUMBER_ID || '').trim();
  const geminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY || '').trim();

  const ycloudConfigured = Boolean(ycloudKey);
  const metaCloudConfigured = Boolean(metaToken && metaPhoneId);
  const activeProvider: WhatsAppProviderStatus['activeProvider'] = ycloudConfigured
    ? 'ycloud'
    : metaCloudConfigured
    ? 'meta_cloud'
    : 'unconfigured';

  return {
    ycloudConfigured,
    metaCloudConfigured,
    activeProvider,
    webhookUrl: 'https://silaprecast.co.ke/api/whatsapp',
    verifyToken: (process.env.WHATSAPP_VERIFY_TOKEN || 'silatech_secret_2026').trim(),
    ycloudSignatureEnforced: Boolean((process.env.YCLOUD_WEBHOOK_SECRET || '').trim()),
    geminiConfigured: Boolean(geminiKey),
    fromNumber:
      fromNumberOverride ||
      (process.env.WHATSAPP_BUSINESS_NUMBER || DEFAULT_WHATSAPP_SETTINGS.fromNumber).trim(),
  };
}

/**
 * Verifies YCloud `YCloud-Signature: t=<timestamp>,s=<hex>` HMAC-SHA256 signature
 * when `process.env.YCLOUD_WEBHOOK_SECRET` is configured.
 */
export function verifyYCloudSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = (process.env.YCLOUD_WEBHOOK_SECRET || '').trim();
  if (!secret) return true; // Not enforced until configured
  if (!signatureHeader) return false;

  try {
    const parts = Object.fromEntries(
      signatureHeader.split(',').map((kv) => {
        const idx = kv.indexOf('=');
        return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : ['', ''];
      })
    );
    const timestamp = parts['t'];
    const signature = (parts['s'] || '').toLowerCase();
    if (!timestamp || !signature) return false;

    const tsNum = parseInt(timestamp, 10);
    if (!Number.isNaN(tsNum)) {
      const nowSec = Math.floor(Date.now() / 1000);
      if (Math.abs(nowSec - tsNum) > 300) return false;
    }

    const signedPayload = `${timestamp}.${rawBody}`;
    const expected = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex').toLowerCase();

    const sigBuf = Buffer.from(signature, 'hex');
    const expBuf = Buffer.from(expected, 'hex');
    if (sigBuf.length === 0 || sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

export async function getWhatsAppSettings(): Promise<WhatsAppSettings> {
  try {
    const db = getServerDb();
    const snap = await getDoc(doc(db, 'settings', 'whatsapp'));
    if (snap.exists()) {
      const data = snap.data() as Partial<WhatsAppSettings>;
      return {
        aiMode:
          data.aiMode === 'off' || data.aiMode === 'copilot' || data.aiMode === 'autopilot'
            ? data.aiMode
            : DEFAULT_WHATSAPP_SETTINGS.aiMode,
        provider: data.provider === 'meta_cloud' ? 'meta_cloud' : 'ycloud',
        fromNumber: String(data.fromNumber || DEFAULT_WHATSAPP_SETTINGS.fromNumber).trim(),
        defaultBeamType: data.defaultBeamType === 'tbeam' ? 'tbeam' : 'flat',
        autoSendQuotePdf:
          data.autoSendQuotePdf !== undefined
            ? Boolean(data.autoSendQuotePdf)
            : DEFAULT_WHATSAPP_SETTINGS.autoSendQuotePdf,
        autoPauseOnHumanReply:
          data.autoPauseOnHumanReply !== undefined
            ? Boolean(data.autoPauseOnHumanReply)
            : DEFAULT_WHATSAPP_SETTINGS.autoPauseOnHumanReply,
        trainingRules: Array.isArray(data.trainingRules)
          ? data.trainingRules
              .filter((r: any) => r && Array.isArray(r.triggers) && typeof r.reply === 'string')
              .map((r: any) => ({
                id: String(r.id || `rule-${Date.now()}`),
                triggers: r.triggers.map((t: any) => String(t).trim()).filter(Boolean),
                reply: String(r.reply).trim(),
                active: r.active !== false,
              }))
          : [],
        updatedAt: data.updatedAt,
      };
    }
  } catch {
    // fall back safely
  }
  return { ...DEFAULT_WHATSAPP_SETTINGS };
}

export async function saveWhatsAppSettings(
  patch: Partial<WhatsAppSettings>
): Promise<WhatsAppSettings> {
  const current = await getWhatsAppSettings();
  const next: WhatsAppSettings = {
    aiMode:
      patch.aiMode === 'off' || patch.aiMode === 'copilot' || patch.aiMode === 'autopilot'
        ? patch.aiMode
        : current.aiMode,
    provider: patch.provider === 'meta_cloud' || patch.provider === 'ycloud' ? patch.provider : current.provider,
    fromNumber: patch.fromNumber ? String(patch.fromNumber).trim() : current.fromNumber,
    defaultBeamType:
      patch.defaultBeamType === 'tbeam' || patch.defaultBeamType === 'flat'
        ? patch.defaultBeamType
        : current.defaultBeamType,
    autoSendQuotePdf:
      patch.autoSendQuotePdf !== undefined ? Boolean(patch.autoSendQuotePdf) : current.autoSendQuotePdf,
    autoPauseOnHumanReply:
      patch.autoPauseOnHumanReply !== undefined
        ? Boolean(patch.autoPauseOnHumanReply)
        : current.autoPauseOnHumanReply,
    trainingRules: Array.isArray(patch.trainingRules)
      ? patch.trainingRules
          .filter((r) => r && Array.isArray(r.triggers) && typeof r.reply === 'string' && r.reply.trim())
          .map((r) => ({
            id: String(r.id || `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
            triggers: r.triggers.map((t) => String(t).trim()).filter(Boolean),
            reply: String(r.reply).trim(),
            active: r.active !== false,
          }))
      : current.trainingRules || [],
    updatedAt: new Date().toISOString(),
  };

  const db = getServerDb();
  await setDoc(doc(db, 'settings', 'whatsapp'), next, { merge: true });
  return next;
}

export async function getWhatsAppThread(phone: string): Promise<WhatsAppThread | null> {
  const clean = normalizePhone(phone);
  if (!clean) return null;
  const db = getServerDb();
  const snap = await getDoc(doc(db, 'sales_activities', getThreadDocId(clean)));
  if (!snap.exists()) return null;
  const raw = snap.data() as Omit<WhatsAppThread, 'id' | 'freeWindow'>;
  const thread: WhatsAppThread = {
    id: snap.id,
    ...raw,
    phone: raw.phone || clean,
    clientName: raw.clientName || `+${clean}`,
    lastMessageText: raw.lastMessageText || '',
    lastMessageDirection: raw.lastMessageDirection || 'inbound',
    lastMessageAt: Number(raw.lastMessageAt) || 0,
    lastInboundAt: Number(raw.lastInboundAt) || 0,
    freeWindowHours: Number(raw.freeWindowHours) || 24,
    unreadCount: Number(raw.unreadCount) || 0,
    aiPaused: Boolean(raw.aiPaused),
    channel: 'whatsapp',
  };
  thread.freeWindow = getFreeWindowInfo(thread);
  return thread;
}

export async function listWhatsAppThreads(maxThreads = 50): Promise<WhatsAppThread[]> {
  const db = getServerDb();
  const q = query(collection(db, 'sales_activities'), where('channel', '==', 'whatsapp'));
  const snap = await getDocs(q);

  const threads: WhatsAppThread[] = snap.docs.map((d) => {
    const raw = d.data() as Omit<WhatsAppThread, 'id' | 'freeWindow'>;
    const phone = normalizePhone(raw.phone || d.id.replace(/^wa_/, ''));
    const t: WhatsAppThread = {
      id: d.id,
      phone,
      clientName: raw.clientName || `+${phone}`,
      location: raw.location || undefined,
      beamType: raw.beamType === 'tbeam' || raw.beamType === 'flat' ? raw.beamType : undefined,
      lastMessageText: raw.lastMessageText || '',
      lastMessageDirection: raw.lastMessageDirection || 'inbound',
      lastMessageAt: Number(raw.lastMessageAt) || 0,
      lastInboundAt: Number(raw.lastInboundAt) || 0,
      freeWindowHours: Number(raw.freeWindowHours) || 24,
      unreadCount: Number(raw.unreadCount) || 0,
      aiPaused: Boolean(raw.aiPaused),
      needsHumanReview: Boolean(raw.needsHumanReview),
      skipReason: raw.skipReason ?? null,
      pendingDraft: raw.pendingDraft ?? null,
      pendingQuote: raw.pendingQuote ?? null,
      latestQuote: raw.latestQuote ?? null,
      source: raw.source,
      channel: 'whatsapp',
    };
    t.freeWindow = getFreeWindowInfo(t);
    return t;
  });

  threads.sort((a, b) => b.lastMessageAt - a.lastMessageAt);
  return threads.slice(0, maxThreads);
}

export async function getThreadMessages(
  phone: string,
  maxMessages = 60
): Promise<WhatsAppMessageRecord[]> {
  const clean = normalizePhone(phone);
  if (!clean) return [];
  const db = getServerDb();
  const colRef = collection(db, 'sales_activities', getThreadDocId(clean), 'messages');
  const q = query(colRef, orderBy('timestampMs', 'desc'), limit(maxMessages));
  const snap = await getDocs(q);

  return snap.docs
    .map((d) => {
      const raw = d.data() as Omit<WhatsAppMessageRecord, 'id'>;
      return {
        id: d.id,
        externalId: raw.externalId,
        direction: raw.direction || 'inbound',
        sender: raw.sender || 'client',
        text: raw.text || '',
        timestampMs: Number(raw.timestampMs) || 0,
        timestampIso: raw.timestampIso || new Date(Number(raw.timestampMs) || Date.now()).toISOString(),
        quote: raw.quote ?? null,
        deliveryProvider: raw.deliveryProvider,
        deliveryError: raw.deliveryError,
        mediaUrl: (raw as any).mediaUrl,
        mediaMimeType: (raw as any).mediaMimeType,
      };
    })
    .reverse();
}

export async function upsertWhatsAppThread(
  phone: string,
  fields: Partial<Omit<WhatsAppThread, 'id' | 'phone' | 'channel' | 'freeWindow'>>
): Promise<WhatsAppThread> {
  const clean = normalizePhone(phone);
  const db = getServerDb();
  const docId = getThreadDocId(clean);
  const docRef = doc(db, 'sales_activities', docId);
  const existingSnap = await getDoc(docRef);
  const existing = existingSnap.exists() ? (existingSnap.data() as Record<string, any>) : {};

  const now = Date.now();
  const merged: Record<string, any> = {
    channel: 'whatsapp',
    phone: clean,
    clientName: fields.clientName || existing.clientName || `+${clean}`,
    lastMessageText: fields.lastMessageText ?? existing.lastMessageText ?? '',
    lastMessageDirection: fields.lastMessageDirection ?? existing.lastMessageDirection ?? 'inbound',
    lastMessageAt: fields.lastMessageAt ?? existing.lastMessageAt ?? now,
    lastInboundAt: fields.lastInboundAt ?? existing.lastInboundAt ?? 0,
    freeWindowHours: fields.freeWindowHours ?? existing.freeWindowHours ?? 24,
    unreadCount: fields.unreadCount !== undefined ? fields.unreadCount : existing.unreadCount ?? 0,
    aiPaused: fields.aiPaused !== undefined ? fields.aiPaused : Boolean(existing.aiPaused),
    needsHumanReview:
      fields.needsHumanReview !== undefined
        ? Boolean(fields.needsHumanReview)
        : Boolean(existing.needsHumanReview),
    skipReason:
      fields.skipReason !== undefined ? fields.skipReason : existing.skipReason ?? null,
    updatedAt: serverTimestamp(),
  };

  if (fields.location !== undefined) merged.location = fields.location;
  else if (existing.location !== undefined) merged.location = existing.location;

  if (fields.beamType !== undefined) merged.beamType = fields.beamType;
  else if (existing.beamType !== undefined) merged.beamType = existing.beamType;

  if (fields.pendingDraft !== undefined) merged.pendingDraft = fields.pendingDraft;
  else if (existing.pendingDraft !== undefined) merged.pendingDraft = existing.pendingDraft;

  if (fields.pendingQuote !== undefined) merged.pendingQuote = fields.pendingQuote;
  else if (existing.pendingQuote !== undefined) merged.pendingQuote = existing.pendingQuote;

  if (fields.latestQuote !== undefined) merged.latestQuote = fields.latestQuote;
  else if (existing.latestQuote !== undefined) merged.latestQuote = existing.latestQuote;

  if (fields.pendingAreaSqm !== undefined) merged.pendingAreaSqm = fields.pendingAreaSqm;
  else if (existing.pendingAreaSqm !== undefined) merged.pendingAreaSqm = existing.pendingAreaSqm;

  if (fields.pendingRooms !== undefined) merged.pendingRooms = fields.pendingRooms;
  else if (existing.pendingRooms !== undefined) merged.pendingRooms = existing.pendingRooms;

  if (fields.pendingBeamsOnly !== undefined) merged.pendingBeamsOnly = fields.pendingBeamsOnly;
  else if (existing.pendingBeamsOnly !== undefined) merged.pendingBeamsOnly = existing.pendingBeamsOnly;

  if (fields.pendingWallPanels !== undefined) merged.pendingWallPanels = fields.pendingWallPanels;
  else if (existing.pendingWallPanels !== undefined) merged.pendingWallPanels = existing.pendingWallPanels;

  if (fields.source !== undefined) merged.source = fields.source;
  else if (existing.source !== undefined) merged.source = existing.source;

  if (fields.lastPlanUrl !== undefined) merged.lastPlanUrl = fields.lastPlanUrl;
  else if (existing.lastPlanUrl !== undefined) merged.lastPlanUrl = existing.lastPlanUrl;

  if (!existingSnap.exists()) {
    merged.createdAt = serverTimestamp();
  }

  await setDoc(docRef, merged, { merge: true });

  const thread: WhatsAppThread = {
    id: docId,
    phone: clean,
    clientName: merged.clientName,
    location: merged.location,
    beamType: merged.beamType,
    lastMessageText: merged.lastMessageText,
    lastMessageDirection: merged.lastMessageDirection,
    lastMessageAt: merged.lastMessageAt,
    lastInboundAt: merged.lastInboundAt,
    freeWindowHours: merged.freeWindowHours,
    unreadCount: merged.unreadCount,
    aiPaused: merged.aiPaused,
    pendingDraft: merged.pendingDraft ?? null,
    pendingQuote: merged.pendingQuote ?? null,
    latestQuote: merged.latestQuote ?? null,
    pendingAreaSqm: merged.pendingAreaSqm ?? null,
    pendingRooms: merged.pendingRooms ?? null,
    pendingBeamsOnly: merged.pendingBeamsOnly ?? null,
    pendingWallPanels: merged.pendingWallPanels ?? null,
    source: merged.source,
    channel: 'whatsapp',
  };
  thread.freeWindow = getFreeWindowInfo(thread);
  return thread;
}

export async function appendWhatsAppMessage(
  phone: string,
  msg: Omit<WhatsAppMessageRecord, 'id' | 'timestampMs' | 'timestampIso'> & {
    timestampMs?: number;
  }
): Promise<WhatsAppMessageRecord> {
  const clean = normalizePhone(phone);
  const db = getServerDb();
  const timestampMs = msg.timestampMs || Date.now();
  const timestampIso = new Date(timestampMs).toISOString();

  const payload: Record<string, any> = {
    direction: msg.direction,
    sender: msg.sender,
    text: msg.text,
    timestampMs,
    timestampIso,
    createdAt: serverTimestamp(),
  };
  if (msg.externalId) payload.externalId = msg.externalId;
  if (msg.quote) payload.quote = msg.quote;
  if (msg.deliveryProvider) payload.deliveryProvider = msg.deliveryProvider;
  if (msg.deliveryError) payload.deliveryError = msg.deliveryError;
  if (msg.mediaUrl) payload.mediaUrl = msg.mediaUrl;
  if (msg.mediaMimeType) payload.mediaMimeType = msg.mediaMimeType;

  const colRef = collection(db, 'sales_activities', getThreadDocId(clean), 'messages');
  const ref = await addDoc(colRef, payload);

  return {
    id: ref.id,
    externalId: msg.externalId,
    direction: msg.direction,
    sender: msg.sender,
    text: msg.text,
    timestampMs,
    timestampIso,
    quote: msg.quote ?? null,
    deliveryProvider: msg.deliveryProvider,
    deliveryError: msg.deliveryError,
  };
}

export async function updateWhatsAppThreadFields(
  phone: string,
  patch: Record<string, any>
): Promise<void> {
  const clean = normalizePhone(phone);
  if (!clean) return;
  const db = getServerDb();
  await updateDoc(doc(db, 'sales_activities', getThreadDocId(clean)), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export interface OutboundSendResult {
  ok: boolean;
  provider: 'ycloud' | 'meta_cloud' | 'unconfigured';
  messageId?: string;
  error?: string;
}

/**
 * Sends a free-form WhatsApp text message inside an open 24h customer service window.
 * Automatically uses YCloud Coexistence (`YCLOUD_API_KEY`) first, or falls back to direct Meta Cloud API.
 */
export async function sendOutboundWhatsAppText(
  toPhone: string,
  bodyText: string,
  fromNumberOverride?: string
): Promise<OutboundSendResult> {
  const cleanTo = normalizePhone(toPhone);
  const ycloudKey = (process.env.YCLOUD_API_KEY || '').trim();

  if (ycloudKey) {
    const fromNumber = formatE164(
      fromNumberOverride ||
        process.env.WHATSAPP_BUSINESS_NUMBER ||
        DEFAULT_WHATSAPP_SETTINGS.fromNumber
    );
    try {
      const res = await fetch('https://api.ycloud.com/v2/whatsapp/messages/sendDirectly', {
        method: 'POST',
        headers: {
          'X-API-Key': ycloudKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromNumber,
          ...(isWhatsAppBsuid(cleanTo) ? { recipient: cleanTo } : { to: `+${cleanTo}` }),
          type: 'text',
          text: {
            body: bodyText,
            preview_url: true,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          provider: 'ycloud',
          error: data?.error?.message || data?.message || `YCloud HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        provider: 'ycloud',
        messageId: data?.id || data?.wamid,
      };
    } catch (err: any) {
      return {
        ok: false,
        provider: 'ycloud',
        error: err?.message || 'Network error calling YCloud API',
      };
    }
  }

  const metaToken = (process.env.META_ACCESS_TOKEN || '').trim();
  const metaPhoneId = (process.env.META_PHONE_NUMBER_ID || '').trim();
  if (metaToken && metaPhoneId) {
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${metaPhoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${metaToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanTo,
          type: 'text',
          text: { preview_url: true, body: bodyText },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          provider: 'meta_cloud',
          error: data?.error?.message || `Meta Cloud API HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        provider: 'meta_cloud',
        messageId: data?.messages?.[0]?.id,
      };
    } catch (err: any) {
      return {
        ok: false,
        provider: 'meta_cloud',
        error: err?.message || 'Network error calling Meta Cloud API',
      };
    }
  }

  return {
    ok: false,
    provider: 'unconfigured',
    error: 'WhatsApp provider not linked yet. Add YCLOUD_API_KEY (Free Coexistence Plan) to go live.',
  };
}

/**
 * Sends a PDF document message (Official Quote PDF) inside an open 24h customer service window.
 */
export async function sendOutboundWhatsAppDocument(args: {
  toPhone: string;
  pdfUrl: string;
  filename: string;
  caption?: string;
  fromNumberOverride?: string;
}): Promise<OutboundSendResult> {
  const cleanTo = normalizePhone(args.toPhone);
  const ycloudKey = (process.env.YCLOUD_API_KEY || '').trim();

  if (ycloudKey) {
    const fromNumber = formatE164(
      args.fromNumberOverride ||
        process.env.WHATSAPP_BUSINESS_NUMBER ||
        DEFAULT_WHATSAPP_SETTINGS.fromNumber
    );
    try {
      const res = await fetch('https://api.ycloud.com/v2/whatsapp/messages/sendDirectly', {
        method: 'POST',
        headers: {
          'X-API-Key': ycloudKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromNumber,
          ...(isWhatsAppBsuid(cleanTo) ? { recipient: cleanTo } : { to: `+${cleanTo}` }),
          type: 'document',
          document: {
            link: args.pdfUrl,
            filename: args.filename,
            caption: args.caption || 'Official SilaPrecast & EcoSlabs Quotation',
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          provider: 'ycloud',
          error: data?.error?.message || data?.message || `YCloud HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        provider: 'ycloud',
        messageId: data?.id || data?.wamid,
      };
    } catch (err: any) {
      return {
        ok: false,
        provider: 'ycloud',
        error: err?.message || 'Network error calling YCloud Document API',
      };
    }
  }

  const metaToken = (process.env.META_ACCESS_TOKEN || '').trim();
  const metaPhoneId = (process.env.META_PHONE_NUMBER_ID || '').trim();
  if (metaToken && metaPhoneId) {
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${metaPhoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${metaToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanTo,
          type: 'document',
          document: {
            link: args.pdfUrl,
            filename: args.filename,
            caption: args.caption || 'Official SilaPrecast & EcoSlabs Quotation',
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          provider: 'meta_cloud',
          error: data?.error?.message || `Meta Cloud Document API HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        provider: 'meta_cloud',
        messageId: data?.messages?.[0]?.id,
      };
    } catch (err: any) {
      return {
        ok: false,
        provider: 'meta_cloud',
        error: err?.message || 'Network error calling Meta Cloud Document API',
      };
    }
  }

  return {
    ok: false,
    provider: 'unconfigured',
    error: 'WhatsApp provider not linked yet.',
  };
}

/**
 * Sends a project photo image message inside an open 24h customer service window.
 */
export async function sendOutboundWhatsAppImage(args: {
  toPhone: string;
  imageUrl: string;
  caption?: string;
  fromNumberOverride?: string;
}): Promise<OutboundSendResult> {
  const cleanTo = normalizePhone(args.toPhone);
  const ycloudKey = (process.env.YCLOUD_API_KEY || '').trim();

  if (ycloudKey) {
    const fromNumber = formatE164(
      args.fromNumberOverride ||
        process.env.WHATSAPP_BUSINESS_NUMBER ||
        DEFAULT_WHATSAPP_SETTINGS.fromNumber
    );
    try {
      const res = await fetch('https://api.ycloud.com/v2/whatsapp/messages/sendDirectly', {
        method: 'POST',
        headers: {
          'X-API-Key': ycloudKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromNumber,
          ...(isWhatsAppBsuid(cleanTo) ? { recipient: cleanTo } : { to: `+${cleanTo}` }),
          type: 'image',
          image: {
            link: args.imageUrl,
            caption: args.caption || 'SilaPrecast & EcoSlabs Project',
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          provider: 'ycloud',
          error: data?.error?.message || data?.message || `YCloud Image HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        provider: 'ycloud',
        messageId: data?.id || data?.wamid,
      };
    } catch (err: any) {
      return {
        ok: false,
        provider: 'ycloud',
        error: err?.message || 'Network error calling YCloud Image API',
      };
    }
  }

  const metaToken = (process.env.META_ACCESS_TOKEN || '').trim();
  const metaPhoneId = (process.env.META_PHONE_NUMBER_ID || '').trim();
  if (metaToken && metaPhoneId) {
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${metaPhoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${metaToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanTo,
          type: 'image',
          image: {
            link: args.imageUrl,
            caption: args.caption || 'SilaPrecast & EcoSlabs Project',
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          provider: 'meta_cloud',
          error: data?.error?.message || `Meta Cloud Image API HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        provider: 'meta_cloud',
        messageId: data?.messages?.[0]?.id,
      };
    } catch (err: any) {
      return {
        ok: false,
        provider: 'meta_cloud',
        error: err?.message || 'Network error calling Meta Cloud Image API',
      };
    }
  }

  return {
    ok: false,
    provider: 'unconfigured',
    error: 'WhatsApp provider not linked yet.',
  };
}
