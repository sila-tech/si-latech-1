/**
 * @fileoverview Public Official Quote PDF Generator & Streamer (`GET ?quoteId=...`).
 *
 * Used by:
 * 1. YCloud / Meta Cloud API to fetch & attach official PDF quotes directly inside WhatsApp chats.
 * 2. Clients clicking the official quote PDF link shared in WhatsApp.
 * 3. `/admin` WhatsApp AI Inbox & Simulator 1-click PDF downloads.
 *
 * SECURITY: Renders ONLY client-facing quote specifications & retail prices.
 * NEVER exposes Promax factory buy rates, internal profit margins, or VAT breakdowns.
 */

import { NextRequest, NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { generateQuotePdfDetails } from '@/lib/pdf-generator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
  authDomain: 'si-latech.firebaseapp.com',
  projectId: 'si-latech',
};

function getServerDb() {
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  return getFirestore(app);
}

export async function GET(req: NextRequest) {
  try {
    const quoteId = (req.nextUrl.searchParams.get('quoteId') || '').trim();
    const forceDownload = req.nextUrl.searchParams.get('download') === '1';

    if (!quoteId || quoteId.length > 80 || /[^a-zA-Z0-9_-]/.test(quoteId)) {
      return NextResponse.json({ ok: false, error: 'Invalid or missing quoteId.' }, { status: 400 });
    }

    const db = getServerDb();
    const snap = await getDoc(doc(db, 'quotes', quoteId));
    if (!snap.exists()) {
      return NextResponse.json({ ok: false, error: 'Quote not found.' }, { status: 404 });
    }

    const q = snap.data() as Record<string, any>;
    const beamType: 'flat' | 'tbeam' =
      q.beamType === 'tbeam' ||
      q.totals?.beamType === 'tbeam' ||
      String(q.beamSystem || '').toUpperCase().includes('T-BEAM')
        ? 'tbeam'
        : 'flat';

    const rooms =
      Array.isArray(q.rooms) && q.rooms.length > 0
        ? q.rooms
        : [
            {
              id: 'area-1',
              name: `Slab Area (${Number(q.totals?.totalArea || 50).toFixed(1)} m²)`,
              length: Math.sqrt(Math.max(5, Number(q.totals?.totalArea || 50))),
              width: Math.sqrt(Math.max(5, Number(q.totals?.totalArea || 50))),
              beamType,
              singleBeamOnly: true,
            },
          ];

    const rates = q.pricingRates || {};
    const clientInfo = {
      clientName: q.clientName || 'Valued Client',
      clientContact: q.clientContact || '',
      projectLocation: q.projectLocation || '',
      projectName: q.projectName || 'SilaPrecast Slab Quotation',
      invoiceNumber: q.invoiceNumber || `SILA-${quoteId.slice(0, 6).toUpperCase()}`,
      beamType,
      beamPrice: Number(q.totals?.beamPrice) || undefined,
      blockPrice: Number(q.totals?.blockPrice) || undefined,
      beamFlatRate: Number(rates.beamFlatRate) || 520,
      beamTbeamRate: Number(rates.beamTbeamRate) || 1200,
      blockFlatRate: Number(rates.blockFlatRate) || 85,
      blockTbeamRate: Number(rates.blockTbeamRate) || 100,
      profitMarginPercentage:
        typeof q.profitMarginPercentage === 'number'
          ? q.profitMarginPercentage
          : typeof rates.profitMarginPercentage === 'number'
          ? rates.profitMarginPercentage
          : 15,
      flatProfitMarginPercentage:
        typeof q.flatProfitMarginPercentage === 'number'
          ? q.flatProfitMarginPercentage
          : typeof rates.flatProfitMarginPercentage === 'number'
          ? rates.flatProfitMarginPercentage
          : undefined,
      tbeamProfitMarginPercentage:
        typeof q.tbeamProfitMarginPercentage === 'number'
          ? q.tbeamProfitMarginPercentage
          : typeof rates.tbeamProfitMarginPercentage === 'number'
          ? rates.tbeamProfitMarginPercentage
          : undefined,
      singleBeamsOnly: true,
      beamsOnlyOrder: q.beamsOnlyOrder || undefined,
      wallPanelsOrder: q.wallPanelsOrder || undefined,
    };

    const pdf = await generateQuotePdfDetails(clientInfo, rooms);
    const filename =
      q.pdfFilename ||
      `SilaPrecast-Quote-${String(clientInfo.invoiceNumber).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;

    return new NextResponse(new Uint8Array(pdf.buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${forceDownload ? 'attachment' : 'inline'}; filename="${filename}"`,
        'Cache-Control': 'public, max-age=300',
      },
    });
  } catch (err: any) {
    console.error('[Quote PDF API Error]:', err);
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to generate quote PDF.' },
      { status: 500 }
    );
  }
}
