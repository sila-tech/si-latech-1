import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/meta-server';
import { runAutoQuoteFollowUps } from '@/lib/hot-deals';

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
 * Triggers automatic FREE-window (14–22h) WhatsApp check-ins for quoted clients
 * who haven't booked a site visit or replied yet ($0 Meta messaging cost).
 */
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  const dryRun = req.nextUrl.searchParams.get('dry') === '1';
  const minHoursParam = Number(req.nextUrl.searchParams.get('minHours') || 14);
  try {
    const result = await runAutoQuoteFollowUps({
      dryRun,
      minHoursSinceLastReply: Number.isFinite(minHoursParam) ? minHoursParam : 14,
      maxSend: 12,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to run quote follow-ups' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return GET(req);
}
