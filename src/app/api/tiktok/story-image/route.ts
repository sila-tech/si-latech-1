import { NextRequest, NextResponse } from 'next/server';
import { DAILY_STORY_SLIDES, renderStoryImageBuffer } from '@/lib/daily-story-engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Public, zero-redirect JPEG endpoint hosted on https://silaprecast.co.ke
 * so TikTok's PULL_FROM_URL photo uploader can fetch today's branded 1080x1920 Story card.
 */
export async function GET(req: NextRequest) {
  const slideId = (req.nextUrl.searchParams.get('slide') || '').trim();
  const slide =
    DAILY_STORY_SLIDES.find((s) => s.id === slideId) || DAILY_STORY_SLIDES[0];

  try {
    const buf = await renderStoryImageBuffer(slide);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Content-Length': String(buf.length),
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to render story image' },
      { status: 500 }
    );
  }
}
