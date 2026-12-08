import { NextRequest, NextResponse } from 'next/server';
import {
  verifyAdminRequest,
  getMetaAccessToken,
  getLiveMetaConfig,
  fetchMetaDashboardData,
} from '@/lib/meta-server';
import type { MetaDatePreset } from '@/lib/meta-config';

export async function GET(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized: Admin authentication required.' },
      { status: 401 }
    );
  }

  try {
    const adAccountOverride = req.nextUrl.searchParams.get('adAccountId') || undefined;
    const datePreset = (req.nextUrl.searchParams.get('datePreset') || 'last_7d') as MetaDatePreset;
    const config = await getLiveMetaConfig(
      adAccountOverride ? { adAccountId: adAccountOverride } : undefined
    );
    const token = getMetaAccessToken();

    if (!token) {
      return NextResponse.json({
        ok: true,
        configured: false,
        config,
        message: 'META_ACCESS_TOKEN is not yet configured on the server.',
      });
    }

    const data = await fetchMetaDashboardData(config, token, datePreset);
    return NextResponse.json({
      ok: true,
      configured: true,
      config,
      ...data,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to inspect Meta connection.' },
      { status: 500 }
    );
  }
}
