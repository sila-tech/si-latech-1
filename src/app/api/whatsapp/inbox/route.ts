/**
 * @fileoverview Admin-protected WhatsApp Inbox & Settings API (`GET` & `PATCH`).
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/meta-server';
import {
  getThreadMessages,
  getWhatsAppProviderStatus,
  getWhatsAppSettings,
  listWhatsAppThreads,
  normalizePhone,
  saveWhatsAppSettings,
  updateWhatsAppThreadFields,
} from '@/lib/whatsapp-provider';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized admin request.' }, { status: 401 });
  }

  try {
    const phoneParam = req.nextUrl.searchParams.get('phone');
    const [settings, threads] = await Promise.all([
      getWhatsAppSettings(),
      listWhatsAppThreads(60),
    ]);

    const providerStatus = getWhatsAppProviderStatus(settings.fromNumber);
    const messages = phoneParam ? await getThreadMessages(phoneParam, 80) : undefined;

    return NextResponse.json({
      ok: true,
      providerStatus,
      settings,
      threads,
      ...(messages !== undefined ? { messages } : {}),
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to load WhatsApp inbox.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized admin request.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const scope = body?.scope || 'settings';

    if (scope === 'settings') {
      const settings = await saveWhatsAppSettings({
        aiMode: body.aiMode,
        provider: body.provider,
        fromNumber: body.fromNumber,
        defaultBeamType: body.defaultBeamType,
        autoSendQuotePdf: body.autoSendQuotePdf,
        autoPauseOnHumanReply: body.autoPauseOnHumanReply,
        trainingRules: body.trainingRules,
      });
      return NextResponse.json({
        ok: true,
        settings,
        providerStatus: getWhatsAppProviderStatus(settings.fromNumber),
      });
    }

    if (scope === 'thread') {
      const cleanPhone = normalizePhone(body.phone || '');
      if (!cleanPhone) {
        return NextResponse.json({ ok: false, error: 'Valid phone is required.' }, { status: 400 });
      }
      const patch: Record<string, any> = {};
      if (typeof body.aiPaused === 'boolean') patch.aiPaused = body.aiPaused;
      if (typeof body.unreadCount === 'number') patch.unreadCount = body.unreadCount;
      if (typeof body.clientName === 'string' && body.clientName.trim()) {
        patch.clientName = body.clientName.trim();
      }
      if (typeof body.location === 'string') patch.location = body.location.trim();
      if (body.beamType === 'flat' || body.beamType === 'tbeam') patch.beamType = body.beamType;
      if (body.clearDraft) {
        patch.pendingDraft = null;
        patch.pendingQuote = null;
      }

      await updateWhatsAppThreadFields(cleanPhone, patch);
      return NextResponse.json({ ok: true, phone: cleanPhone, updated: patch });
    }

    return NextResponse.json({ ok: false, error: 'Unsupported PATCH scope.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to update WhatsApp configuration.' },
      { status: 500 }
    );
  }
}
