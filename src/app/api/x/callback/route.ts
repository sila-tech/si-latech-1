import { NextRequest, NextResponse } from 'next/server';
import { exchangeXCodeAndSave } from '@/lib/x-daily-poster';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const errorParam = req.nextUrl.searchParams.get('error');
  const errorDesc = req.nextUrl.searchParams.get('error_description');
  if (errorParam) {
    return new NextResponse(
      `<!doctype html><html><body style="font-family:system-ui;padding:40px;max-width:560px;margin:auto">
        <h2 style="color:#b91c1c">X Connection Cancelled</h2>
        <p>${errorDesc || errorParam}</p>
        <p><a href="https://silaprecast.co.ke/admin">Back to SilaPrecast Admin</a></p>
      </body></html>`,
      { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }

  const code = (req.nextUrl.searchParams.get('code') || '').trim();
  const state = (req.nextUrl.searchParams.get('state') || '').trim();
  if (!code || !state) {
    return NextResponse.json({ ok: false, error: 'Missing OAuth code or state.' }, { status: 400 });
  }

  const result = await exchangeXCodeAndSave(code, state);
  if (!result.ok) {
    return new NextResponse(
      `<!doctype html><html><body style="font-family:system-ui;padding:40px;max-width:560px;margin:auto">
        <h2 style="color:#b91c1c">X Connection Failed</h2>
        <p>${result.error || 'Unknown OAuth error'}</p>
      </body></html>`,
      { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }

  return new NextResponse(
    `<!doctype html><html><body style="font-family:system-ui;padding:40px;max-width:560px;margin:auto;color:#111827">
      <div style="border:1px solid #10b981;background:#ecfdf5;padding:24px;border-radius:12px">
        <h2 style="color:#047857;margin-top:0">X Account Connected to SilaPrecast!</h2>
        <p><strong>Account:</strong> ${result.name || 'SilaPrecast & EcoSlabs'} ${result.username ? `(@${result.username})` : ''}</p>
        <p>Daily auto-tweets with real site photos &amp; safe Kenya hashtags are now armed and will run every morning at 8:30 AM alongside your Facebook Story, Instagram Story, and WhatsApp Status!</p>
        <p><a href="https://silaprecast.co.ke/admin" style="color:#095388;font-weight:600">Return to SilaPrecast Admin &rarr;</a></p>
      </div>
    </body></html>`,
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}
