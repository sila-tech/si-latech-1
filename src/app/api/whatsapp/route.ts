/**
 * @fileoverview Universal WhatsApp Webhook for SilaPrecast & EcoSlabs.
 *
 * Supports:
 * 1. Official Meta WhatsApp Business App Coexistence via YCloud ($0/mo Free Plan):
 *    - `whatsapp.inbound_message.received` (incoming customer messages)
 *    - `whatsapp.smb.message.echoes` (Simon's manual replies on his phone app → logs + auto-pauses AI!)
 * 2. Direct Meta WhatsApp Cloud API (`object === 'whatsapp_business_account'`)
 *    - Incoming messages + `smb_message_echoes`
 *
 * Enforces strict KES 0 billing protection: AI only replies inside active 24h (or 72h CTWA ad) windows.
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  appendWhatsAppMessage,
  getFreeWindowInfo,
  getThreadMessages,
  getWhatsAppSettings,
  getWhatsAppThread,
  listWhatsAppThreads,
  normalizePhone,
  sendOutboundWhatsAppDocument,
  sendOutboundWhatsAppImage,
  sendOutboundWhatsAppText,
  upsertWhatsAppThread,
  verifyYCloudSignature,
  type WhatsAppQuoteSummary,
} from '@/lib/whatsapp-provider';
import { runWhatsAppAiCloser, type WhatsAppChatTurn } from '@/lib/whatsapp-ai-closer';
import {
  extractAppointmentDate,
  extractCastingSignals,
  isTargetCorridorLocation,
  recordHotDealOrAppointment,
} from '@/lib/hot-deals';
import {
  isAuthorizedBossPhone,
  parseBossCommand,
  runCloudBossCommand,
} from '@/lib/whatsapp-boss-mode';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';

function getAgentQueueDb() {
  const app = getApps().length
    ? getApp()
    : initializeApp({
        apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
        authDomain: 'si-latech.firebaseapp.com',
        projectId: 'si-latech',
      });
  return getFirestore(app);
}

const BOSS_ALERT_PHONE = normalizePhone(process.env.BOSS_ALERT_PHONE || '254741557960');

async function notifySimonPendingQueries(args: {
  clientPhone: string;
  clientName: string;
  location?: string;
  reason?: 'SITE_VISIT' | 'NEEDS_TEAM' | 'CALL_REQUEST' | 'HOUSE_PLAN' | 'HOT_SLAB_DEAL';
  clientMessage: string;
  fromNumber?: string;
  appointmentDate?: string;
  areaSqm?: number;
  estimatedValueKes?: number;
}) {
  if (!BOSS_ALERT_PHONE || normalizePhone(args.clientPhone) === BOSS_ALERT_PHONE) {
    return;
  }
  try {
    const reasonLabel =
      args.reason === 'SITE_VISIT'
        ? args.appointmentDate
          ? `APPOINTMENT BOOKED (${args.appointmentDate})`
          : 'SITE / YARD VISIT REQUEST'
        : args.reason === 'HOT_SLAB_DEAL'
        ? 'HOT SLAB DEAL — CALL NOW'
        : args.reason === 'CALL_REQUEST'
        ? 'CLIENT REQUESTED A CALL'
        : args.reason === 'HOUSE_PLAN'
        ? 'HOUSE PLAN FOR TEAM REVIEW'
        : 'TEAM FOLLOW-UP NEEDED';

    const threads = await listWhatsAppThreads(40);
    const now = Date.now();
    const pendingList = threads.filter(
      (t) =>
        !isAuthorizedBossPhone(t.phone) &&
        now - t.lastMessageAt <= 72 * 60 * 60 * 1000 &&
        (t.needsHumanReview ||
          (t.lastMessageDirection === 'inbound' &&
            !/^(ok|okay|thanks|thank you|asante|sawa|👍|🙏|👌)[\s.!]*$/i.test(t.lastMessageText || '')))
    );

    const previewMsg = (args.clientMessage || '').replace(/\s+/g, ' ').slice(0, 140);
    const pendingLines = pendingList.slice(0, 8).map((t, idx) => {
      const pMsg = (t.lastMessageText || '').replace(/\s+/g, ' ').slice(0, 50);
      const loc = t.location ? ` (${t.location})` : '';
      return `${idx + 1}. ${t.clientName} (+${t.phone})${loc}: "${pMsg}"`;
    });

    const alertText =
      `Sila AI Alert — ${reasonLabel}\n` +
      `Client: ${args.clientName} (+${args.clientPhone})\n` +
      (args.location ? `Site: ${args.location}\n` : '') +
      (args.appointmentDate ? `Appointment: ${args.appointmentDate}\n` : '') +
      (args.areaSqm ? `Slab Size: ${args.areaSqm.toFixed(1)} m²\n` : '') +
      (args.estimatedValueKes
        ? `Est. Quote: KES ${Math.round(args.estimatedValueKes).toLocaleString('en-KE')}\n`
        : '') +
      `Message: "${previewMsg}"\n` +
      `Saved to Dashboard -> Hot Deals & Visits.\n` +
      (pendingLines.length > 0
        ? `\nAll Pending Queries (${pendingList.length}):\n${pendingLines.join('\n')}`
        : '') +
      `\n\nText "pending" anytime to view all pending queries.`;

    await sendOutboundWhatsAppText(BOSS_ALERT_PHONE, alertText, args.fromNumber);
  } catch (err) {
    console.warn('Failed to send Sila AI alert to Simon:', err);
  }
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Meta Webhook Challenge Verification (GET)
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');
  const expectedToken = (process.env.WHATSAPP_VERIFY_TOKEN || 'silatech_secret_2026').trim();

  if (mode === 'subscribe' && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json(
    { ok: true, service: 'SilaPrecast WhatsApp Coexistence & AI Webhook' },
    { status: 200 }
  );
}

interface NormalizedInbound {
  phone: string;
  clientName?: string;
  text: string;
  mediaUrl?: string;
  mediaMimeType?: string;
  externalId?: string;
  isAdReferral?: boolean;
  source: 'ycloud' | 'meta_cloud';
}

interface NormalizedPhoneEcho {
  phone: string;
  text: string;
  externalId?: string;
  source: 'ycloud' | 'meta_cloud';
}

function extractInboundMessageText(msg: any): string {
  if (!msg) return '';
  if (msg.type === 'text' && msg.text?.body) return String(msg.text.body).trim();
  if (msg.type === 'button' && msg.button?.text) return String(msg.button.text).trim();
  if (msg.type === 'interactive') {
    return String(
      msg.interactive?.button_reply?.title ||
        msg.interactive?.list_reply?.title ||
        '[Interactive reply]'
    ).trim();
  }
  if (msg.type === 'image') {
    const cap = msg.image?.caption ? `: ${msg.image.caption}` : '';
    return `[Client sent a photo/plan${cap}]`;
  }
  if (msg.type === 'document') {
    const cap = msg.document?.caption || msg.document?.filename || '';
    return `[Client sent a document${cap ? `: ${cap}` : ''}]`;
  }
  if (msg.type === 'audio') return '[Client sent a voice note]';
  if (msg.type === 'location') {
    const loc = msg.location?.name || msg.location?.address || '';
    return `[Client shared location${loc ? `: ${loc}` : ''}]`;
  }
  if (msg.text?.body) return String(msg.text.body).trim();
  // Meta/YCloud Coexistence often sends Click-to-WhatsApp Ad click cards as type="unsupported" with referral metadata
  if (msg.referral?.sourceType === 'ad' || msg.referral?.sourceUrl || msg.referral?.headline) {
    return 'Hello! Can I get more info on this?';
  }
  return `[${msg.type || 'message'}]`;
}

async function handlePhoneEcho(echo: NormalizedPhoneEcho) {
  const cleanPhone = normalizePhone(echo.phone);
  if (!cleanPhone || !echo.text) return;

  const settings = await getWhatsAppSettings();
  const now = Date.now();

  await appendWhatsAppMessage(cleanPhone, {
    externalId: echo.externalId,
    direction: 'outbound',
    sender: 'phone',
    text: echo.text,
    timestampMs: now,
    deliveryProvider: `${echo.source}_phone_echo`,
  });

  // Do NOT auto-pause AI when the phone only sent WhatsApp Business App's automated greeting/away message
  // OR a short greeting like "Good morning.." / "Hello" / "Hi"!
  const isAutomatedPhoneGreeting =
    /thank\s*you for reaching out|si-latech\.com|silaprecast\.co\.ke|away right now|currently unavailable/i.test(
      echo.text
    ) ||
    /^(?:hi|hello|hey|habari|good\s*(?:morning|afternoon|evening)|morning|afternoon|evening)[\s.!🙏👋]*$/i.test(
      echo.text.trim()
    );

  await upsertWhatsAppThread(cleanPhone, {
    lastMessageText: echo.text,
    lastMessageDirection: 'outbound',
    lastMessageAt: now,
    unreadCount: 0,
    needsHumanReview: false,
    skipReason: null,
    pendingDraft: null,
    pendingQuote: null,
    ...(settings.autoPauseOnHumanReply && !isAutomatedPhoneGreeting ? { aiPaused: true } : {}),
  });
}

async function handleInboundClientMessage(inbound: NormalizedInbound) {
  const cleanPhone = normalizePhone(inbound.phone);
  if (!cleanPhone || !inbound.text) return;

  const now = Date.now();
  const settings = await getWhatsAppSettings();
  const existingThread = await getWhatsAppThread(cleanPhone);

  // Deduplicate exact same webhook delivery ID if already saved recently — also load up to 25 previous messages to check prior conversation history!
  const recentMessages = await getThreadMessages(cleanPhone, 25);
  if (inbound.externalId && recentMessages.some((m) => m.externalId === inbound.externalId)) {
    return;
  }

  // === AUTHORIZED BOSS MODE (#admin 24/7 Cloud) & ANTIGRAVITY AGENT QUEUE (#dev PC Bridge) ===
  if (isAuthorizedBossPhone(cleanPhone)) {
    const bossCmd = parseBossCommand(inbound.text);
    if (bossCmd) {
      if (bossCmd.mode === 'admin') {
        const result = await runCloudBossCommand(cleanPhone, bossCmd.command);
        await sendOutboundWhatsAppText(cleanPhone, result.replyText, settings.fromNumber);
        if (result.pdfAttachment) {
          await sendOutboundWhatsAppDocument({
            toPhone: cleanPhone,
            pdfUrl: result.pdfAttachment.pdfUrl,
            filename: result.pdfAttachment.filename,
            caption: result.pdfAttachment.caption,
            fromNumberOverride: settings.fromNumber,
          }).catch(() => {});
        }
        return;
      }

      if (bossCmd.mode === 'dev') {
        if (!bossCmd.command) {
          await sendOutboundWhatsAppText(
            cleanPhone,
            'Send a task after #dev, e.g. "#dev check unanswered whatsapp leads and fix any issue".',
            settings.fromNumber
          );
          return;
        }
        const qDb = getAgentQueueDb();
        const docRef = await addDoc(collection(qDb, 'agent_commands'), {
          phone: cleanPhone,
          command: bossCmd.command,
          status: 'pending',
          createdAt: serverTimestamp(),
          createdAtMs: now,
        });
        await sendOutboundWhatsAppText(
          cleanPhone,
          `Queued for your Antigravity PC Agent (ID: ${docRef.id.slice(0, 6)}): "${bossCmd.command}". Keep your PC & Antigravity bridge open — I will reply here once done.`,
          settings.fromNumber
        );
        return;
      }
    }
  }

  // If a brand-new contact's very first message arrives as `[unsupported]` (common for Meta Click-to-WhatsApp ad cards
  // in Coexistence where Meta strips the referral object), treat it as an ad inquiry instead of going silent!
  const isFirstMessageUnsupportedAd =
    inbound.text === '[unsupported]' && recentMessages.length === 0 && !existingThread;
  const effectiveInboundText = isFirstMessageUnsupportedAd
    ? 'Hello! Can I get more info on this?'
    : inbound.text;

  const isAdLead =
    Boolean(inbound.isAdReferral) ||
    isFirstMessageUnsupportedAd ||
    existingThread?.source === 'click_to_whatsapp_ad' ||
    /saw your (?:slab )?ad|from (?:your )?(?:facebook|instagram|fb|ig) ad/i.test(effectiveInboundText);

  const freeWindowHours = inbound.isAdReferral
    ? 72
    : Math.max(24, existingThread?.freeWindowHours || 24);

  // 1. Save inbound message immediately into Firestore
  await appendWhatsAppMessage(cleanPhone, {
    externalId: inbound.externalId,
    direction: 'inbound',
    sender: 'client',
    text: effectiveInboundText,
    timestampMs: now,
    deliveryProvider: inbound.source,
    mediaUrl: inbound.mediaUrl,
    mediaMimeType: inbound.mediaMimeType,
  });

  const resolvedName =
    (existingThread?.clientName && !existingThread.clientName.startsWith('+')
      ? existingThread.clientName
      : undefined) ||
    (inbound.clientName && inbound.clientName.trim()) ||
    `+${cleanPhone}`;

  const updatedThread = await upsertWhatsAppThread(cleanPhone, {
    clientName: resolvedName,
    lastMessageText: effectiveInboundText,
    lastMessageDirection: 'inbound',
    lastMessageAt: now,
    lastInboundAt: now,
    freeWindowHours,
    unreadCount: (existingThread?.unreadCount || 0) + 1,
    source: isAdLead ? 'click_to_whatsapp_ad' : existingThread?.source || inbound.source,
    ...(inbound.mediaUrl ? { lastPlanUrl: inbound.mediaUrl } : {}),
  });

  // 2. Respect AI Mode & per-chat pause switch
  if (settings.aiMode === 'off' || updatedThread.aiPaused) {
    return;
  }

  // Build full recent chat history (up to 25 messages) so AI always understands earlier conversations
  const history: WhatsAppChatTurn[] = recentMessages.slice(-25).map((m) => ({
    direction: m.direction,
    sender: m.sender,
    text: m.text,
    timestamp: m.timestampIso,
  }));

  // 3. Run SilaPrecast AI Sales Closer + Auto Quote Engine
  const aiResult = await runWhatsAppAiCloser({
    message: effectiveInboundText,
    mediaUrl: inbound.mediaUrl,
    mediaMimeType: inbound.mediaMimeType,
    history,
    context: {
      phone: cleanPhone,
      clientName:
        resolvedName && !resolvedName.startsWith('+') ? resolvedName : undefined,
      location: updatedThread.location,
      beamType: updatedThread.beamType,
      leadSource: isAdLead ? 'meta_whatsapp_ad' : 'whatsapp_ai',
      pendingAreaSqm: updatedThread.pendingAreaSqm ?? undefined,
      pendingRooms: updatedThread.pendingRooms ?? undefined,
      pendingBeamsOnly: (updatedThread as any).pendingBeamsOnly ?? undefined,
      pendingWallPanels: (updatedThread as any).pendingWallPanels ?? undefined,
      lastQuotedAreaSqm: updatedThread.latestQuote?.totalArea ?? undefined,
      lastQuotedBeamType: updatedThread.latestQuote?.beamType ?? undefined,
      hasUploadedPlan: Boolean(updatedThread.lastPlanUrl),
    },
    defaultBeamType: settings.defaultBeamType,
    autoSaveQuote: true,
    isSimulation: false,
  });

  const quoteSummary: WhatsAppQuoteSummary | null = aiResult.savedQuote
    ? {
        projectId: aiResult.savedQuote.projectId,
        quoteId: aiResult.savedQuote.quoteId,
        invoiceNumber: aiResult.savedQuote.invoiceNumber,
        beamType: aiResult.savedQuote.beamType,
        totalArea: aiResult.savedQuote.totalArea,
        totalBlocks: aiResult.savedQuote.totalBlocks,
        totalBeamsM: aiResult.savedQuote.totalBeamsM,
        totalTonnage: aiResult.savedQuote.totalTonnage,
        grandTotal: aiResult.savedQuote.grandTotal,
        pdfFilename: aiResult.savedQuote.pdfFilename,
        pdfUrl: aiResult.savedQuote.pdfUrl,
        createdAt: new Date().toISOString(),
      }
    : null;

  const threadUpdates: Record<string, any> = {};
  if (aiResult.extractedName) threadUpdates.clientName = aiResult.extractedName;
  if (aiResult.extractedLocation) threadUpdates.location = aiResult.extractedLocation;
  if (aiResult.extractedBeamType) threadUpdates.beamType = aiResult.extractedBeamType;
  if (quoteSummary) {
    threadUpdates.latestQuote = quoteSummary;
    const isWallPanelsQuote = /(?:wall\s*panels?|perimeter\s*wall|house\s*walling)\s*quote/i.test(aiResult.replyText || '');
    const isBeamsOnlyQuote = /pcs\s*x\s*[\d.]+m/i.test(aiResult.replyText || '');
    if (isWallPanelsQuote) {
      threadUpdates.pendingWallPanels = null;
      // Preserve pendingAreaSqm / pendingRooms so a client who asks for wall panels AND slab
      // still gets their slab Quote PDF as soon as they choose flat vs T-beams!
    } else if (isBeamsOnlyQuote) {
      threadUpdates.pendingBeamsOnly = null;
    } else {
      threadUpdates.pendingAreaSqm = null;
      threadUpdates.pendingRooms = null;
      threadUpdates.pendingBeamsOnly = null;
    }
  } else if (
    aiResult.extractedRooms?.length ||
    aiResult.extractedAreaSqm ||
    aiResult.extractedBeamsOnly ||
    aiResult.extractedWallPanels
  ) {
    // Remember measurements / beams-only / wall-panel dimensions while waiting for client's product choice!
    if (aiResult.extractedAreaSqm) threadUpdates.pendingAreaSqm = aiResult.extractedAreaSqm;
    if (aiResult.extractedRooms?.length) threadUpdates.pendingRooms = aiResult.extractedRooms;
    if (aiResult.extractedBeamsOnly) threadUpdates.pendingBeamsOnly = aiResult.extractedBeamsOnly;
    if (aiResult.extractedWallPanels) threadUpdates.pendingWallPanels = aiResult.extractedWallPanels;
  }

  // Rule 2: If AI intentionally stayed silent (e.g. short closing "thanks"/"ok"), don't pollute Simon's pending list!
  if (!aiResult.shouldReply || !aiResult.replyText.trim()) {
    const isClosingAck = /closing\s+acknowledgement/i.test(aiResult.skipReason || '');
    await upsertWhatsAppThread(cleanPhone, {
      ...threadUpdates,
      needsHumanReview: !isClosingAck,
      skipReason: isClosingAck
        ? null
        : aiResult.skipReason || 'Unclear client request — left silent for Simon to handle.',
    });
    return;
  }

  // 4A. Stealth Copilot Mode: save draft + saved quote in /admin for Simon to approve in 1 click
  if (settings.aiMode === 'copilot') {
    await upsertWhatsAppThread(cleanPhone, {
      ...threadUpdates,
      needsHumanReview: false,
      skipReason: null,
      pendingDraft: aiResult.replyText,
      pendingQuote: quoteSummary,
    });
    return;
  }

  // 4B. Full Auto-Pilot Mode: strictly verify 24h/72h FREE window before sending
  const windowInfo = getFreeWindowInfo(updatedThread);
  if (!windowInfo.isOpen) {
    await upsertWhatsAppThread(cleanPhone, {
      ...threadUpdates,
      pendingDraft: aiResult.replyText,
      pendingQuote: quoteSummary,
    });
    return;
  }

  const textSend = await sendOutboundWhatsAppText(
    cleanPhone,
    aiResult.replyText,
    settings.fromNumber
  );

  let docSendError: string | undefined;
  if (quoteSummary && settings.autoSendQuotePdf && textSend.ok) {
    const labelPrefix = aiResult.extraSavedQuotes?.length
      ? `${quoteSummary.beamType === 'tbeam' ? 'T-Beams' : 'Flat Beams'} quote`
      : 'Here is your quote';
    const docSend = await sendOutboundWhatsAppDocument({
      toPhone: cleanPhone,
      pdfUrl: quoteSummary.pdfUrl,
      filename: quoteSummary.pdfFilename,
      caption: `${labelPrefix} (${quoteSummary.invoiceNumber})`,
      fromNumberOverride: settings.fromNumber,
    });
    if (!docSend.ok) docSendError = docSend.error;

    if (aiResult.extraSavedQuotes?.length) {
      for (const extra of aiResult.extraSavedQuotes) {
        const extraLabel = extra.beamType === 'tbeam' ? 'T-Beams quote' : 'Flat Beams quote';
        await sendOutboundWhatsAppDocument({
          toPhone: cleanPhone,
          pdfUrl: extra.pdfUrl,
          filename: extra.pdfFilename,
          caption: `${extraLabel} (${extra.invoiceNumber})`,
          fromNumberOverride: settings.fromNumber,
        }).catch(() => {});
      }
    }
  }

  if (aiResult.photoAttachments?.length && textSend.ok) {
    for (const photo of aiResult.photoAttachments.slice(0, 3)) {
      await sendOutboundWhatsAppImage({
        toPhone: cleanPhone,
        imageUrl: photo.url,
        caption: photo.caption,
        fromNumberOverride: settings.fromNumber,
      }).catch(() => {});
    }
  }

  const replyTs = Date.now();
  await appendWhatsAppMessage(cleanPhone, {
    externalId: textSend.messageId,
    direction: 'outbound',
    sender: 'ai',
    text: aiResult.replyText,
    timestampMs: replyTs,
    quote: quoteSummary,
    deliveryProvider: textSend.provider,
    deliveryError: textSend.ok ? docSendError : textSend.error,
  });

  await upsertWhatsAppThread(cleanPhone, {
    ...threadUpdates,
    lastMessageText: aiResult.replyText,
    lastMessageDirection: 'outbound',
    lastMessageAt: replyTs,
    needsHumanReview: Boolean(aiResult.notifyTeam),
    skipReason: aiResult.notifyTeam ? aiResult.notifyTeamSummary || aiResult.notifyTeamReason || null : null,
    pendingDraft: null,
    pendingQuote: null,
  });

  // Record Hot Deals & Appointments automatically in Firestore for the Admin Dashboard!
  const effectiveLocation = aiResult.extractedLocation || updatedThread.location || '';
  const castingSig = extractCastingSignals(effectiveInboundText);
  const apptDate = aiResult.extractedAppointmentDate || extractAppointmentDate(effectiveInboundText);
  const quotedArea = quoteSummary?.totalArea || updatedThread.latestQuote?.totalArea;
  const quotedValue = quoteSummary?.grandTotal || updatedThread.latestQuote?.grandTotal;
  const isHotQuotedSlab = Boolean(
    quoteSummary &&
      ((quotedArea && quotedArea >= 40) ||
        (quotedValue && quotedValue >= 120000) ||
        isTargetCorridorLocation(effectiveLocation) ||
        castingSig.isApartmentProject ||
        castingSig.isReadySoon)
  );
  const shouldRecordDeal = Boolean(
    !isAuthorizedBossPhone(cleanPhone) &&
      (aiResult.notifyTeamReason === 'SITE_VISIT' ||
        aiResult.notifyTeamReason === 'CALL_REQUEST' ||
        Boolean(apptDate) ||
        castingSig.isSiteVisit ||
        castingSig.isYardVisit ||
        castingSig.isApartmentProject ||
        isHotQuotedSlab)
  );

  if (shouldRecordDeal) {
    const dealType =
      apptDate || aiResult.notifyTeamReason === 'SITE_VISIT' || castingSig.isSiteVisit
        ? 'site_visit'
        : castingSig.isYardVisit
        ? 'yard_visit'
        : castingSig.isApartmentProject
        ? 'apartment_project'
        : aiResult.notifyTeamReason === 'CALL_REQUEST'
        ? 'call_request'
        : 'hot_slab_quote';

    await recordHotDealOrAppointment({
      phone: cleanPhone,
      clientName: aiResult.extractedName || resolvedName,
      location: effectiveLocation,
      dealType,
      productType: aiResult.extraSavedQuotes?.length
        ? 'both'
        : quoteSummary?.beamType || updatedThread.beamType,
      areaSqm: quotedArea,
      estimatedValueKes: quotedValue,
      invoiceNumber: quoteSummary?.invoiceNumber || updatedThread.latestQuote?.invoiceNumber,
      appointmentDate: apptDate,
      castingTimeline: aiResult.extractedCastingTimeline || castingSig.castingTimeline,
      notes: aiResult.notifyTeamSummary || (quoteSummary ? `Auto-quoted ${quoteSummary.invoiceNumber}` : undefined),
      lastClientMessage: effectiveInboundText,
      source: isAdLead ? 'meta_whatsapp_ad' : 'whatsapp_ai',
    }).catch(() => {});
  }

  // Notify Simon (0741557960) immediately for site visits, appointments, call requests, OR hot slab quotes (>=45 m² / KES 150K+)!
  const shouldAlertBossForHotDeal = Boolean(
    !aiResult.notifyTeam &&
      quoteSummary &&
      ((quotedArea && quotedArea >= 45) ||
        (quotedValue && quotedValue >= 150000) ||
        castingSig.isApartmentProject ||
        castingSig.isReadySoon)
  );

  if (aiResult.notifyTeam || shouldAlertBossForHotDeal) {
    await notifySimonPendingQueries({
      clientPhone: cleanPhone,
      clientName: aiResult.extractedName || resolvedName,
      location: effectiveLocation || undefined,
      reason: aiResult.notifyTeam ? aiResult.notifyTeamReason : 'HOT_SLAB_DEAL',
      clientMessage: effectiveInboundText,
      fromNumber: settings.fromNumber,
      appointmentDate: apptDate,
      areaSqm: quotedArea,
      estimatedValueKes: quotedValue,
    });
  }
}

/**
 * Inbound Webhook Handler (POST) — YCloud Coexistence & Direct Meta Cloud API
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const ycloudSig = request.headers.get('ycloud-signature') || request.headers.get('YCloud-Signature');

    if (ycloudSig && !verifyYCloudSignature(rawBody, ycloudSig)) {
      return NextResponse.json({ ok: false, error: 'Invalid webhook signature' }, { status: 401 });
    }

    const body = JSON.parse(rawBody || '{}');

    // === FORMAT 1: YCloud Coexistence Webhook ===
    if (typeof body?.type === 'string' && body.type.startsWith('whatsapp.')) {
      if (body.type === 'whatsapp.inbound_message.received' && body.whatsappInboundMessage) {
        const msg = body.whatsappInboundMessage;
        const text = extractInboundMessageText(msg);
        const senderId = msg.from || msg.fromUserId || msg.from_user_id || '';
        const displayName =
          msg.customerProfile?.name ||
          (msg.customerProfile?.username ? `@${msg.customerProfile.username}` : undefined);
        if (senderId && text) {
          const mediaUrl = msg.image?.link || msg.document?.link || undefined;
          const mediaMimeType =
            msg.image?.mime_type ||
            msg.image?.mimeType ||
            msg.document?.mime_type ||
            msg.document?.mimeType ||
            (msg.type === 'image' ? 'image/jpeg' : msg.type === 'document' ? 'application/pdf' : undefined);
          await handleInboundClientMessage({
            phone: senderId,
            clientName: displayName,
            text,
            mediaUrl,
            mediaMimeType,
            externalId: msg.wamid || msg.id,
            isAdReferral: Boolean(msg.referral?.sourceType === 'ad' || msg.referral?.sourceUrl),
            source: 'ycloud',
          });
        }
        return NextResponse.json({ ok: true, handled: 'ycloud_inbound' }, { status: 200 });
      }

      if (body.type === 'whatsapp.smb.message.echoes') {
        const echoMsg = body.whatsappMessage || body.whatsappSmbMessageEcho || body.message;
        const text = extractInboundMessageText(echoMsg);
        const toPhone = echoMsg?.to || echoMsg?.toUserId || echoMsg?.to_user_id || echoMsg?.recipient;
        if (toPhone && text) {
          await handlePhoneEcho({
            phone: toPhone,
            text,
            externalId: echoMsg?.wamid || echoMsg?.id,
            source: 'ycloud',
          });
        }
        return NextResponse.json({ ok: true, handled: 'ycloud_phone_echo' }, { status: 200 });
      }

      return NextResponse.json({ ok: true, ignored: body.type }, { status: 200 });
    }

    // === FORMAT 2: Direct Meta WhatsApp Cloud API Webhook ===
    if (body?.object === 'whatsapp_business_account') {
      const entries = Array.isArray(body.entry) ? body.entry : [];
      for (const entry of entries) {
        const changes = Array.isArray(entry?.changes) ? entry.changes : [];
        for (const change of changes) {
          const value = change?.value || {};

          // Direct phone app echo via Meta Coexistence
          if (change?.field === 'smb_message_echoes' && Array.isArray(value.message_echoes)) {
            for (const echoMsg of value.message_echoes) {
              const text = extractInboundMessageText(echoMsg);
              if (echoMsg?.to && text) {
                await handlePhoneEcho({
                  phone: echoMsg.to,
                  text,
                  externalId: echoMsg.id,
                  source: 'meta_cloud',
                });
              }
            }
            continue;
          }

          // Standard inbound client messages
          if (Array.isArray(value.messages)) {
            const contactName = value.contacts?.[0]?.profile?.name;
            for (const msg of value.messages) {
              const text = extractInboundMessageText(msg);
              if (msg?.from && text) {
                await handleInboundClientMessage({
                  phone: msg.from,
                  clientName: contactName,
                  text,
                  externalId: msg.id,
                  isAdReferral: Boolean(msg.referral?.source_type === 'ad' || msg.referral?.ctwa_clid),
                  source: 'meta_cloud',
                });
              }
            }
          }
        }
      }

      return NextResponse.json({ ok: true, handled: 'meta_cloud' }, { status: 200 });
    }

    return NextResponse.json({ ok: true, ignored: true }, { status: 200 });
  } catch (error: any) {
    console.error('[WhatsApp Webhook Error]:', error);
    // Always return 200 on malformed payloads only after logging, or 500 on unexpected errors
    return NextResponse.json(
      { ok: false, error: error?.message || 'Webhook processing error' },
      { status: 500 }
    );
  }
}
