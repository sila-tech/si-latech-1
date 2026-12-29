import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/meta-server';
import { DAILY_STORY_SLIDES } from '@/lib/daily-story-engine';
import {
  getXConnectionStatus,
  publishDailyXPost,
  fetchSafeKenyaTrendingHashtags,
} from '@/lib/x-daily-poster';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAuthorized(req: NextRequest): boolean {
  if (verifyAdminRequest(req)) return true;
  const expected = (
    process.env.DAILY_STORY_CRON_SECRET ||
    process.env.WHATSAPP_VERIFY_TOKEN ||
    'silaprecast-daily-story-2026'
  ).trim();
  const provided =
    req.headers.get('x-cron-secret') || req.nextUrl.searchParams.get('secret') || '';
  return Boolean(expected && provided && provided === expected);
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  const run = req.nextUrl.searchParams.get('run') === '1';
  if (!run) {
    const [status, trends] = await Promise.all([
      getXConnectionStatus(),
      fetchSafeKenyaTrendingHashtags('tbeam'),
    ]);
    return NextResponse.json({ ok: true, status, sampleKenyaTrends: trends });
  }

  try {
    const force = req.nextUrl.searchParams.get('force') === '1';
    const slideIdxParam = req.nextUrl.searchParams.get('slide');
    const dayIdx = Math.floor(Date.now() / (24 * 60 * 60 * 1000)) % DAILY_STORY_SLIDES.length;
    const idx =
      slideIdxParam !== null && !Number.isNaN(Number(slideIdxParam))
        ? Math.abs(Math.floor(Number(slideIdxParam))) % DAILY_STORY_SLIDES.length
        : dayIdx;
    const result = await publishDailyXPost(DAILY_STORY_SLIDES[idx], { force });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to publish daily X tweet' },
      { status: 500 }
    );
  }
}
