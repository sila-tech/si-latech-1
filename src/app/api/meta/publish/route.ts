import { NextRequest, NextResponse } from 'next/server';
import {
  verifyAdminRequest,
  getMetaAccessToken,
  getLiveMetaConfig,
  publishToFacebookPage,
  publishToInstagram,
  publishFacebookReel,
  publishInstagramReel,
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
            'META_ACCESS_TOKEN is not configured on the server yet. Add your permanent Meta System User token to enable 1-click publishing.',
        },
        { status: 400 }
      );
    }

    const body = await req.json();
    const mediaType: 'photo' | 'reel' = body?.mediaType === 'reel' ? 'reel' : 'photo';
    const caption = String(body?.caption || '').trim();
    const videoUrl = String(body?.videoUrl || '').trim();
    const imageUrls: string[] = Array.isArray(body?.imageUrls)
      ? body.imageUrls.map((u: any) => String(u || '').trim()).filter(Boolean)
      : [];
    const publishFacebook = body?.publishFacebook !== false;
    const publishInstagram = Boolean(body?.publishInstagram);

    if (mediaType === 'reel' && !videoUrl) {
      return NextResponse.json(
        { ok: false, error: 'Please upload a Reel video (MP4/MOV) first.' },
        { status: 400 }
      );
    }
    if (mediaType === 'photo' && !caption && imageUrls.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Please provide a caption or at least 1 photo.' },
        { status: 400 }
      );
    }
    if (!publishFacebook && !publishInstagram) {
      return NextResponse.json(
        { ok: false, error: 'Select at least one platform (Facebook or Instagram).' },
        { status: 400 }
      );
    }

    const config = await getLiveMetaConfig({
      pageId: body?.pageId,
      instagramAccountId: body?.instagramAccountId,
    });

    const results: {
      facebook?: { ok: boolean; postId?: string; permalinkUrl?: string; error?: string };
      instagram?: { ok: boolean; mediaId?: string; permalinkUrl?: string; error?: string };
    } = {};

    if (publishFacebook) {
      try {
        const fb =
          mediaType === 'reel'
            ? await publishFacebookReel({
                pageId: config.pageId,
                systemToken: token,
                videoUrl,
                caption,
              })
            : await publishToFacebookPage({
                pageId: config.pageId,
                systemToken: token,
                caption,
                imageUrls,
              });
        results.facebook = { ok: true, ...fb };
      } catch (err: any) {
        results.facebook = {
          ok: false,
          error: err?.message || 'Facebook publishing failed.',
        };
      }
    }

    if (publishInstagram) {
      try {
        const ig =
          mediaType === 'reel'
            ? await publishInstagramReel({
                instagramAccountId: config.instagramAccountId,
                token,
                videoUrl,
                caption,
              })
            : await publishToInstagram({
                instagramAccountId: config.instagramAccountId,
                token,
                caption,
                imageUrls,
              });
        results.instagram = { ok: true, ...ig };
      } catch (err: any) {
        results.instagram = {
          ok: false,
          error: err?.message || 'Instagram publishing failed.',
        };
      }
    }

    const anySucceeded = Boolean(results.facebook?.ok || results.instagram?.ok);

    return NextResponse.json(
      {
        ok: anySucceeded,
        results,
        error: anySucceeded
          ? undefined
          : results.facebook?.error || results.instagram?.error || 'Publish failed.',
      },
      { status: anySucceeded ? 200 : 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Unexpected error publishing to Meta.' },
      { status: 500 }
    );
  }
}
