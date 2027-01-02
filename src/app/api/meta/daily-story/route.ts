/**
 * @fileoverview Automated Daily Story Publisher API (`GET`/`POST /api/meta/daily-story`).
 *
 * Protected by admin auth OR `DAILY_STORY_CRON_SECRET` query/header so Cloud Scheduler,
 * external free cron services, or Simon's Admin/Boss Mode can trigger it daily at 8:30 AM EAT.
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/meta-server';
import { publishDailyStory, DAILY_STORY_SLIDES } from '@/lib/daily-story-engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAuthorizedCronOrAdmin(req: NextRequest): boolean {
  if (verifyAdminRequest(req)) return true;
  const expectedSecret = (
    process.env.DAILY_STORY_CRON_SECRET ||
    process.env.WHATSAPP_VERIFY_TOKEN ||
    'silaprecast-daily-story-2026'
  ).trim();
  const provided =
    req.headers.get('x-cron-secret') ||
    req.nextUrl.searchParams.get('secret') ||
    '';
  return Boolean(expectedSecret && provided && provided === expectedSecret);
}

export async function GET(req: NextRequest) {
  if (!isAuthorizedCronOrAdmin(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  const run = req.nextUrl.searchParams.get('run') === '1';
  if (!run) {
    return NextResponse.json({
      ok: true,
      totalSlides: DAILY_STORY_SLIDES.length,
      slides: DAILY_STORY_SLIDES.map((s, idx) => ({
        index: idx,
        id: s.id,
        product: s.product,
        headline: `${s.headlineLine1} ${s.headlineLine2}`,
      })),
    });
  }
  try {
    const force = req.nextUrl.searchParams.get('force') === '1';
    const feedOnly = req.nextUrl.searchParams.get('feedOnly') === '1';
    const result = await publishDailyStory({ force, feedOnly });
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to publish daily story' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedCronOrAdmin(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const result = await publishDailyStory({
      force: Boolean(body?.force),
      feedOnly: Boolean(body?.feedOnly),
      slideIndex: body?.slideIndex !== undefined ? Number(body.slideIndex) : undefined,
      sendToSimonWhatsApp: body?.sendToSimonWhatsApp !== false,
    });
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to publish daily story' },
      { status: 500 }
    );
  }
}
