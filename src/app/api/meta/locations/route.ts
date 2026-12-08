import { NextRequest, NextResponse } from 'next/server';
import {
  verifyAdminRequest,
  getMetaAccessToken,
  searchMetaGeoLocations,
} from '@/lib/meta-server';

export async function GET(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized: Admin authentication required.' },
      { status: 401 }
    );
  }

  try {
    const q = (req.nextUrl.searchParams.get('q') || '').trim();
    if (q.length < 2) {
      return NextResponse.json({ ok: true, locations: [] });
    }

    const token = getMetaAccessToken();
    if (!token) {
      return NextResponse.json(
        { ok: false, error: 'META_ACCESS_TOKEN is not configured on the server.' },
        { status: 400 }
      );
    }

    const locations = await searchMetaGeoLocations(q, token);
    return NextResponse.json({ ok: true, locations });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to search Meta locations.' },
      { status: 400 }
    );
  }
}
