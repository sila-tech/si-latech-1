import { NextRequest, NextResponse } from 'next/server';
import {
  verifyAdminRequest,
  getMetaAccessToken,
  getLiveMetaConfig,
  launchClickToWhatsAppAd,
  toggleMetaObjectStatus,
  deleteMetaObject,
} from '@/lib/meta-server';
import type { CustomMetaLocation } from '@/lib/meta-config';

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
            'META_ACCESS_TOKEN is not configured on the server yet. Add your Meta token to launch ads.',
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
    const corridorIds: string[] = Array.isArray(body?.corridorIds) ? body.corridorIds : [];
    const customLocations: CustomMetaLocation[] = Array.isArray(body?.customLocations)
      ? body.customLocations
      : [];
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
      customLocations,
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
    const objectId = String(body?.objectId || body?.adId || body?.campaignId || '').trim();
    const nextStatus = body?.status === 'ACTIVE' ? 'ACTIVE' : 'PAUSED';

    if (!objectId) {
      return NextResponse.json(
        { ok: false, error: 'objectId (adId or campaignId) is required.' },
        { status: 400 }
      );
    }

    const updated = await toggleMetaObjectStatus(objectId, nextStatus, token);
    return NextResponse.json({ ok: true, ...updated });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to update Meta status.' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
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
    const objectId = String(body?.objectId || body?.adId || body?.campaignId || '').trim();
    if (!objectId) {
      return NextResponse.json(
        { ok: false, error: 'objectId (adId or campaignId) is required.' },
        { status: 400 }
      );
    }

    const res = await deleteMetaObject(objectId, token);
    return NextResponse.json({ ok: true, ...res });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to delete Meta ad/campaign.' },
      { status: 400 }
    );
  }
}
