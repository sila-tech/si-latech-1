import { NextRequest, NextResponse } from 'next/server';
import {
  verifyAdminRequest,
  getMetaAccessToken,
  getLiveMetaConfig,
  launchClickToWhatsAppAd,
  toggleCampaignStatus,
} from '@/lib/meta-server';

export async function POST(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized: Admin authentication required.' },
      { status: 401 }
    );
  }

  try {
    const token = getMetaAccessToken();
    if (!token) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'META_ACCESS_TOKEN is not configured on the server yet. Add your permanent Meta System User token to launch ads.',
        },
        { status: 400 }
      );
    }

    const body = await req.json();
    const config = await getLiveMetaConfig({
      pageId: body?.pageId,
      instagramAccountId: body?.instagramAccountId,
      adAccountId: body?.adAccountId,
      whatsappNumber: body?.whatsappNumber,
    });

    const dailyBudgetKes = Number(body?.dailyBudgetKes) || config.defaultDailyBudgetKes || 300;
    const durationDays = body?.durationDays ? Number(body.durationDays) : undefined;
    const ageMin = Number(body?.ageMin) || config.defaultAgeMin || 26;
    const ageMax = Number(body?.ageMax) || config.defaultAgeMax || 60;
    const corridorIds: string[] = Array.isArray(body?.corridorIds)
      ? body.corridorIds
      : config.defaultCorridorIds;
    const launchStatus: 'PAUSED' | 'ACTIVE' =
      body?.launchStatus === 'ACTIVE' ? 'ACTIVE' : 'PAUSED';

    const dateStamp = new Date().toISOString().slice(0, 10);
    const campaignName = String(
      body?.campaignName || `SilaPrecast WhatsApp Slabs — ${dateStamp}`
    ).trim();

    const launched = await launchClickToWhatsAppAd({
      config,
      token,
      campaignName,
      postId: body?.postId ? String(body.postId).trim() : undefined,
      fallbackMessage: body?.fallbackMessage ? String(body.fallbackMessage) : undefined,
      fallbackImageUrl: body?.fallbackImageUrl ? String(body.fallbackImageUrl) : undefined,
      dailyBudgetKes,
      durationDays,
      ageMin,
      ageMax,
      corridorIds,
      launchStatus,
    });

    return NextResponse.json({
      ok: true,
      ...launched,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        ok: false,
        error: err?.message || 'Failed to launch Meta Click-to-WhatsApp Ad.',
        metaError: err?.metaError,
      },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized: Admin authentication required.' },
      { status: 401 }
    );
  }

  try {
    const token = getMetaAccessToken();
    if (!token) {
      return NextResponse.json(
        { ok: false, error: 'META_ACCESS_TOKEN is not configured on the server.' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const campaignId = String(body?.campaignId || '').trim();
    const nextStatus = body?.status === 'ACTIVE' ? 'ACTIVE' : 'PAUSED';

    if (!campaignId) {
      return NextResponse.json(
        { ok: false, error: 'campaignId is required.' },
        { status: 400 }
      );
    }

    const updated = await toggleCampaignStatus(campaignId, nextStatus, token);
    return NextResponse.json({ ok: true, ...updated });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to update campaign status.' },
      { status: 400 }
    );
  }
}
