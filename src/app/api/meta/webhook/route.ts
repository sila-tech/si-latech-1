import { NextRequest, NextResponse } from 'next/server';
import { handleRealtimeFacebookComment } from '@/lib/meta-comment-responder';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Meta Page Webhook Verification (`GET`) for real-time Facebook Ad & Page comments.
 */
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('hub.mode');
  const token = req.nextUrl.searchParams.get('hub.verify_token');
  const challenge = req.nextUrl.searchParams.get('hub.challenge');
  const expectedToken = (process.env.WHATSAPP_VERIFY_TOKEN || 'silatech_secret_2026').trim();

  if (mode === 'subscribe' && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json(
    { ok: true, service: 'SilaPrecast Facebook & Instagram Ad Comment Webhook' },
    { status: 200 }
  );
}

/**
 * Real-time Meta Page `feed` -> `comment` Webhook Receiver (`POST`).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.object !== 'page' || !Array.isArray(body?.entry)) {
      return NextResponse.json({ ok: true, ignored: true }, { status: 200 });
    }

    const handled: any[] = [];
    for (const entry of body.entry) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        if (change?.field !== 'feed') continue;
        const val = change?.value || {};
        if (val.item !== 'comment' || val.verb !== 'add') continue;

        const commentId = String(val.comment_id || '').trim();
        const postId = String(val.post_id || '').trim();
        const message = String(val.message || '').trim();
        const authorId = String(val.from?.id || '').trim();
        const authorName = String(val.from?.name || '').trim();
        if (!commentId || !message) continue;

        const res = await handleRealtimeFacebookComment({
          commentId,
          postId,
          authorId,
          authorName,
          message,
        });
        handled.push(res);
      }
    }

    return NextResponse.json({ ok: true, handled }, { status: 200 });
  } catch (err: any) {
    console.error('[Meta Comment Webhook Error]:', err);
    return NextResponse.json({ ok: true, error: err?.message || 'error' }, { status: 200 });
  }
}
