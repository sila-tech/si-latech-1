/**
 * @fileoverview Admin-protected Private WhatsApp AI Training Simulator (`POST`).
 *
 * Lets Simon test and train the SilaPrecast WhatsApp AI Closer directly inside `/admin`
 * BEFORE or AFTER linking YCloud Coexistence — including live product Q&A, measurement
 * extraction, automatic Project + Quote saving in Firestore, and real downloadable PDF generation!
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/meta-server';
import { runWhatsAppAiCloser, type WhatsAppChatTurn } from '@/lib/whatsapp-ai-closer';
import {
  appendWhatsAppMessage,
  getWhatsAppSettings,
  normalizePhone,
  upsertWhatsAppThread,
  type WhatsAppQuoteSummary,
} from '@/lib/whatsapp-provider';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized admin request.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const message = String(body?.message || '').trim();
    if (!message) {
      return NextResponse.json({ ok: false, error: 'Please type a client test message.' }, { status: 400 });
    }

    const settings = await getWhatsAppSettings();
    const phone = normalizePhone(body?.context?.phone || '254700123456') || '254700123456';
    const history: WhatsAppChatTurn[] = Array.isArray(body?.history)
      ? body.history.slice(-12).map((h: any) => ({
          direction: h?.direction === 'outbound' ? 'outbound' : 'inbound',
          sender: h?.sender || (h?.direction === 'outbound' ? 'ai' : 'client'),
          text: String(h?.text || ''),
          timestamp: h?.timestamp,
        }))
      : [];

    const saveToSystem = body?.saveToSystem !== false;
    const mirrorToInbox = Boolean(body?.mirrorToInbox);
    const defaultBeamType: 'flat' | 'tbeam' =
      body?.defaultBeamType === 'tbeam' || body?.defaultBeamType === 'flat'
        ? body.defaultBeamType
        : settings.defaultBeamType;

    const result = await runWhatsAppAiCloser({
      message,
      history,
      context: {
        phone,
        clientName: body?.context?.clientName || undefined,
        location: body?.context?.location || undefined,
        beamType:
          body?.context?.beamType === 'tbeam' || body?.context?.beamType === 'flat'
            ? body.context.beamType
            : undefined,
      },
      defaultBeamType,
      autoSaveQuote: saveToSystem,
      isSimulation: true,
    });

    const quoteSummary: WhatsAppQuoteSummary | undefined = result.savedQuote
      ? {
          projectId: result.savedQuote.projectId,
          quoteId: result.savedQuote.quoteId,
          invoiceNumber: result.savedQuote.invoiceNumber,
          beamType: result.savedQuote.beamType,
          totalArea: result.savedQuote.totalArea,
          totalBlocks: result.savedQuote.totalBlocks,
          totalBeamsM: result.savedQuote.totalBeamsM,
          totalTonnage: result.savedQuote.totalTonnage,
          grandTotal: result.savedQuote.grandTotal,
          pdfFilename: result.savedQuote.pdfFilename,
          pdfUrl: result.savedQuote.pdfUrl,
          createdAt: new Date().toISOString(),
        }
      : undefined;

    // Optional: mirror the simulated chat into Live Inbox so Simon can test Stealth Copilot drafts too
    if (mirrorToInbox) {
      const now = Date.now();
      await appendWhatsAppMessage(phone, {
        direction: 'inbound',
        sender: 'client',
        text: message,
        timestampMs: now,
        deliveryProvider: 'simulator',
      });
      await upsertWhatsAppThread(phone, {
        clientName: result.extractedName || body?.context?.clientName || 'Simulator Client',
        location: result.extractedLocation || body?.context?.location,
        beamType: result.extractedBeamType || body?.context?.beamType || defaultBeamType,
        lastMessageText: message,
        lastMessageDirection: 'inbound',
        lastMessageAt: now,
        lastInboundAt: now,
        freeWindowHours: 24,
        unreadCount: 1,
        pendingDraft: result.replyText,
        pendingQuote: quoteSummary || null,
        ...(quoteSummary ? { latestQuote: quoteSummary } : {}),
        source: 'simulator_test',
      });
    }

    return NextResponse.json({
      ok: true,
      result: {
        intent: result.intent,
        shouldReply: result.shouldReply,
        confidence: result.confidence,
        skipReason: result.skipReason,
        hasPreviousConversation: result.hasPreviousConversation,
        replyText: result.replyText,
        extractedName: result.extractedName,
        extractedLocation: result.extractedLocation,
        extractedBeamType: result.extractedBeamType,
        extractedRooms: result.extractedRooms,
        extractedAreaSqm: result.extractedAreaSqm,
        bothSystemsComparison: result.bothSystemsComparison,
        usedFallback: result.usedFallback,
        savedQuote: quoteSummary,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'WhatsApp AI simulation failed.' },
      { status: 500 }
    );
  }
}
