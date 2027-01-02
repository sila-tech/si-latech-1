import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/meta-server';
import { scanAndReplyMetaComments } from '@/lib/meta-comment-responder';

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

/**
 * Scans all active Facebook Ads, Page posts, and Instagram posts and auto-replies
 * to any unanswered customer comments (dry-run unless `?run=1` or POST).
 */
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  const run = req.nextUrl.searchParams.get('run') === '1';
  const maxParam = Number(req.nextUrl.searchParams.get('max') || 15);
  try {
    const result = await scanAndReplyMetaComments({
      dryRun: !run,
      maxReplies: Number.isFinite(maxParam) ? Math.min(30, Math.max(1, maxParam)) : 15,
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 403 });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to scan Meta comments' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const result = await scanAndReplyMetaComments({ dryRun: false, maxReplies: 15 });
    return NextResponse.json(result, { status: result.ok ? 200 : 403 });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to reply to Meta comments' },
      { status: 500 }
    );
  }
}
