/**
 * @fileoverview Admin-protected WhatsApp Outbound Reply & Quick-Quote Sender (`POST`).
 *
 * STRICT KES 0 BILLING GUARD:
 * Rejects paid API sends when the 24h/72h customer service window is closed,
 * returning `windowClosed: true` and a 1-click free `waMeUrl` so Simon can follow up
 * from his phone WhatsApp Business app at KES 0.
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/meta-server';
import {
  appendWhatsAppMessage,
  buildWaMeUrl,
  getFreeWindowInfo,
  getWhatsAppSettings,
  getWhatsAppThread,
  normalizePhone,
  sendOutboundWhatsAppDocument,
  sendOutboundWhatsAppText,
  upsertWhatsAppThread,
  type WhatsAppQuoteSummary,
} from '@/lib/whatsapp-provider';
import { createAndSaveWhatsAppQuote, loadLivePricingRates } from '@/lib/whatsapp-ai-closer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized admin request.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = body?.action || 'send_reply';
    const cleanPhone = normalizePhone(body?.phone || '');

    if (!cleanPhone) {
      return NextResponse.json({ ok: false, error: 'Valid client phone is required.' }, { status: 400 });
    }

    const settings = await getWhatsAppSettings();
    const thread = await getWhatsAppThread(cleanPhone);

    // === ACTION 1: Quick-generate Official Quote (saves Project + Quote + PDF) and optionally send ===
    if (action === 'generate_and_send_quote') {
      const beamType: 'flat' | 'tbeam' =
        body.beamType === 'tbeam' ? 'tbeam' : body.beamType === 'flat' ? 'flat' : settings.defaultBeamType;
      const areaSqm = body.areaSqm ? Number(body.areaSqm) : undefined;
      const rooms = Array.isArray(body.rooms) ? body.rooms : undefined;

      if ((!rooms || rooms.length === 0) && (!areaSqm || areaSqm < 5)) {
        return NextResponse.json(
          { ok: false, error: 'Enter a valid slab area (min 5 m²) or room dimensions.' },
          { status: 400 }
        );
      }

      const rates = await loadLivePricingRates();
      const saved = await createAndSaveWhatsAppQuote({
        phone: cleanPhone,
        clientName: body.clientName || thread?.clientName || `+${cleanPhone}`,
        location: body.location || thread?.location || '',
        beamType,
        rooms,
        areaSqm,
        rates,
        isSimulation: false,
      });

      const quoteSummary: WhatsAppQuoteSummary = {
        projectId: saved.projectId,
        quoteId: saved.quoteId,
        invoiceNumber: saved.invoiceNumber,
        beamType: saved.beamType,
        totalArea: saved.totalArea,
        totalBlocks: saved.totalBlocks,
        totalBeamsM: saved.totalBeamsM,
        totalTonnage: saved.totalTonnage,
        grandTotal: saved.grandTotal,
        pdfFilename: saved.pdfFilename,
        pdfUrl: saved.pdfUrl,
        createdAt: new Date().toISOString(),
      };

      const sysLabel =
        beamType === 'tbeam'
          ? 'Prestressed T-Beams (Zero Formwork)'
          : 'Flat Precast Beams (No Trappers · Fewer Props)';
      const perSqm = saved.totalArea > 0 ? Math.round(saved.grandTotal / saved.totalArea) : 0;

      const summaryText =
        `Here is your official *SilaPrecast & EcoSlabs* quotation! 🏗️\n\n` +
        `• *Ref:* ${saved.invoiceNumber}\n` +
        `• *System:* ${sysLabel}\n` +
        `• *Slab Area:* ${saved.totalArea.toFixed(2)} m²${body.location || thread?.location ? ` (${body.location || thread?.location})` : ''}\n` +
        `• *Precast Beams:* ${saved.totalBeamsM.toFixed(2)} m\n` +
        `• *Hollow Blocks:* ${saved.totalBlocks.toLocaleString()} pcs\n` +
        `• *Est. Tonnage:* ${saved.totalTonnage.toFixed(2)} Tonnes\n` +
        `• *Total (Beams & Blocks):* *KES ${saved.grandTotal.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}* (~KES ${perSqm.toLocaleString()}/m²)\n\n` +
        `📄 *Official Quote PDF:* ${saved.pdfUrl}`;

      const windowInfo = thread
        ? getFreeWindowInfo(thread)
        : { isOpen: false, waMeUrl: buildWaMeUrl(cleanPhone, summaryText) };

      let delivered = false;
      let deliveryNote = 'Saved to Projects & Quotes.';
      const shouldSendNow = body.sendNow !== false;

      if (shouldSendNow && windowInfo.isOpen) {
        const textRes = await sendOutboundWhatsAppText(cleanPhone, summaryText, settings.fromNumber);
        if (textRes.ok) {
          delivered = true;
          const docRes = await sendOutboundWhatsAppDocument({
            toPhone: cleanPhone,
            pdfUrl: saved.pdfUrl,
            filename: saved.pdfFilename,
            caption: `Official Quote ${saved.invoiceNumber} — KES ${saved.grandTotal.toLocaleString('en-KE')}`,
            fromNumberOverride: settings.fromNumber,
          });
          deliveryNote = docRes.ok
            ? 'Quote saved to system and PDF sent directly on WhatsApp.'
            : `Quote saved & summary sent on WhatsApp (PDF link included; doc attach note: ${docRes.error || 'n/a'}).`;
        } else {
          deliveryNote = `Quote saved to system, but WhatsApp send did not complete: ${textRes.error}`;
        }

        const now = Date.now();
        await appendWhatsAppMessage(cleanPhone, {
          externalId: textRes.messageId,
          direction: 'outbound',
          sender: 'admin',
          text: summaryText,
          timestampMs: now,
          quote: quoteSummary,
          deliveryProvider: textRes.provider,
          deliveryError: textRes.ok ? undefined : textRes.error,
        });

        await upsertWhatsAppThread(cleanPhone, {
          clientName: body.clientName || thread?.clientName || `+${cleanPhone}`,
          location: body.location || thread?.location,
          beamType,
          lastMessageText: summaryText,
          lastMessageDirection: 'outbound',
          lastMessageAt: now,
          latestQuote: quoteSummary,
          pendingDraft: null,
          pendingQuote: null,
          unreadCount: 0,
        });
      } else {
        await upsertWhatsAppThread(cleanPhone, {
          clientName: body.clientName || thread?.clientName || `+${cleanPhone}`,
          location: body.location || thread?.location,
          beamType,
          latestQuote: quoteSummary,
        });
        deliveryNote =
          'Quote saved to Projects & Quotes! Because the 24h free API window is closed, click "Follow Up Free on Phone WhatsApp" to share it at KES 0.';
      }

      return NextResponse.json({
        ok: true,
        delivered,
        note: deliveryNote,
        quote: quoteSummary,
        waMeUrl: buildWaMeUrl(cleanPhone, summaryText),
      });
    }

    // === ACTION 2: Send Admin Reply OR Approve Stealth Copilot Draft ===
    const text = String(body?.text || '').trim();
    const approveDraft = Boolean(body?.approveDraft);
    const attachQuote: WhatsAppQuoteSummary | null = body?.attachQuote || null;

    if (!text) {
      return NextResponse.json({ ok: false, error: 'Message text cannot be empty.' }, { status: 400 });
    }

    // STRICT KES 0 BILLING GUARD — block paid API sends outside the free customer service window
    const windowInfo = thread
      ? getFreeWindowInfo(thread)
      : {
          isOpen: false,
          windowHours: 24,
          expiresAt: 0,
          hoursLeft: 0,
          minutesLeft: 0,
          waMeUrl: buildWaMeUrl(cleanPhone, text),
        };

    if (!windowInfo.isOpen) {
      return NextResponse.json(
        {
          ok: false,
          windowClosed: true,
          waMeUrl: buildWaMeUrl(cleanPhone, text),
          error:
            'The free 24-hour WhatsApp reply window has expired. API sending is blocked to keep your bill at KES 0 — click "Follow Up Free on Phone WhatsApp" instead.',
        },
        { status: 400 }
      );
    }

    const sendRes = await sendOutboundWhatsAppText(cleanPhone, text, settings.fromNumber);
    let docError: string | undefined;

    if (sendRes.ok && attachQuote?.pdfUrl && settings.autoSendQuotePdf) {
      const docRes = await sendOutboundWhatsAppDocument({
        toPhone: cleanPhone,
        pdfUrl: attachQuote.pdfUrl,
        filename: attachQuote.pdfFilename || `SilaPrecast-Quote-${attachQuote.invoiceNumber}.pdf`,
        caption: `Official SilaPrecast & EcoSlabs Quote ${attachQuote.invoiceNumber}`,
        fromNumberOverride: settings.fromNumber,
      });
      if (!docRes.ok) docError = docRes.error;
    }

    const now = Date.now();
    const savedMsg = await appendWhatsAppMessage(cleanPhone, {
      externalId: sendRes.messageId,
      direction: 'outbound',
      sender: approveDraft ? 'ai' : 'admin',
      text,
      timestampMs: now,
      quote: attachQuote,
      deliveryProvider: sendRes.provider,
      deliveryError: sendRes.ok ? docError : sendRes.error,
    });

    await upsertWhatsAppThread(cleanPhone, {
      lastMessageText: text,
      lastMessageDirection: 'outbound',
      lastMessageAt: now,
      unreadCount: 0,
      needsHumanReview: false,
      skipReason: null,
      pendingDraft: null,
      pendingQuote: null,
      ...(attachQuote ? { latestQuote: attachQuote } : {}),
      // Manual takeover pauses AI for this thread if auto-pause is enabled
      ...(!approveDraft && settings.autoPauseOnHumanReply ? { aiPaused: true } : {}),
    });

    if (!sendRes.ok) {
      return NextResponse.json(
        {
          ok: false,
          loggedLocally: true,
          provider: sendRes.provider,
          message: savedMsg,
          waMeUrl: buildWaMeUrl(cleanPhone, text),
          error: sendRes.error || 'Failed to deliver via WhatsApp provider.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      provider: sendRes.provider,
      message: savedMsg,
      docError,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to send WhatsApp message.' },
      { status: 500 }
    );
  }
}
