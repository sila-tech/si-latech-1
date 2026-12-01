import { NextRequest, NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import {
  buildLeadAlertEmail,
  buildTestEmail,
  type LeadAlertPayload,
} from '@/lib/email-templates';

const FROM_ADDRESS = 'SilaPrecast & EcoSlabs <sales@silaprecast.co.ke>';
const REPLY_TO_ADDRESS = 'sales@silaprecast.co.ke';
const FALLBACK_ALERT_INBOX = 'simonmaina4927@gmail.com';

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
  authDomain: 'si-latech.firebaseapp.com',
  projectId: 'si-latech',
};

async function resolveAlertRecipients(explicitTo?: string | string[]): Promise<string[]> {
  if (explicitTo) {
    const list = Array.isArray(explicitTo) ? explicitTo : explicitTo.split(',');
    const cleaned = list.map((e) => e.trim()).filter((e) => e.includes('@'));
    if (cleaned.length > 0) return cleaned;
  }

  try {
    const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
    const db = getFirestore(app);
    const snap = await getDoc(doc(db, 'settings', 'email'));
    if (snap.exists()) {
      const raw = String(snap.data()?.salesAlertEmail || '');
      const cleaned = raw
        .split(',')
        .map((e) => e.trim())
        .filter((e) => e.includes('@'));
      if (cleaned.length > 0) return cleaned;
    }
  } catch {
    // Fall back silently to default alert inbox
  }

  const envFallback = (process.env.SALES_ALERT_EMAIL || FALLBACK_ALERT_INBOX)
    .split(',')
    .map((e) => e.trim())
    .filter((e) => e.includes('@'));

  return envFallback.length > 0 ? envFallback : [FALLBACK_ALERT_INBOX];
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { ok: false, error: 'RESEND_API_KEY is not configured on the server.' },
        { status: 500 }
      );
    }

    const body = await req.json();
    const action = body?.action || 'lead_alert';

    let subject = '';
    let html = '';
    let text = '';

    if (action === 'test') {
      const built = buildTestEmail();
      subject = built.subject;
      html = built.html;
      text = built.text;
    } else if (action === 'lead_alert') {
      const payload: LeadAlertPayload = {
        kind: body.kind || 'contact',
        clientName: body.clientName || 'Website Visitor',
        clientPhone: body.clientPhone,
        location: body.location,
        projectName: body.projectName,
        beamSystem: body.beamSystem,
        slabArea: typeof body.slabArea === 'number' ? body.slabArea : undefined,
        totalBlocks: typeof body.totalBlocks === 'number' ? body.totalBlocks : undefined,
        totalBeamsM: typeof body.totalBeamsM === 'number' ? body.totalBeamsM : undefined,
        estimatedTotalKes:
          typeof body.estimatedTotalKes === 'number' ? body.estimatedTotalKes : undefined,
        invoiceNumber: body.invoiceNumber,
        notes: body.notes,
        leadSource: body.leadSource,
        utmCampaign: body.utmCampaign,
        utmTerm: body.utmTerm,
      };
      const built = buildLeadAlertEmail(payload);
      subject = built.subject;
      html = built.html;
      text = built.text;
    } else {
      return NextResponse.json({ ok: false, error: 'Unsupported email action.' }, { status: 400 });
    }

    const to = await resolveAlertRecipients(body?.to);

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: FROM_ADDRESS,
        to,
        reply_to: REPLY_TO_ADDRESS,
        subject,
        html,
        text,
      }),
    });

    const resendData = await resendRes.json().catch(() => ({}));

    if (!resendRes.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: resendData?.message || `Resend returned HTTP ${resendRes.status}`,
          details: resendData,
        },
        { status: resendRes.status }
      );
    }

    return NextResponse.json({
      ok: true,
      id: resendData?.id,
      from: FROM_ADDRESS,
      to,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Unexpected error sending email.' },
      { status: 500 }
    );
  }
}
