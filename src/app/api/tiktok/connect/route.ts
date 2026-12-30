import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/meta-server';
import { buildTikTokConnectUrl } from '@/lib/tiktok-daily-poster';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAuthorized(req: NextRequest): boolean {
  if (verifyAdminRequest(req)) return true;
  const expected = (
    process.env.DAILY_STORY_CRON_SECRET ||
    process.env.WHATSAPP_VERIFY_TOKEN ||
    'silaprecast-daily-story-2026'
  ).trim();
  const provided = req.nextUrl.searchParams.get('secret') || '';
  return Boolean(expected && provided && provided === expected);
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const { authorizeUrl } = await buildTikTokConnectUrl();
    return NextResponse.redirect(authorizeUrl);
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to build TikTok connect URL' },
      { status: 500 }
    );
  }
}
