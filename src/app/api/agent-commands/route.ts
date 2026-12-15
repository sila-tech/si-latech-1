/**
 * @fileoverview Admin-protected Antigravity PC Agent Command Queue API (`GET` / `POST`).
 *
 * Used by Simon's local Antigravity WhatsApp Bridge (or scheduled Antigravity task)
 * to poll `#dev ...` commands sent from Simon's authorized WhatsApp number and
 * send the completed answer straight back to Simon's WhatsApp!
 */

import { NextRequest, NextResponse } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { verifyAdminRequest } from '@/lib/meta-server';
import {
  getWhatsAppSettings,
  sendOutboundWhatsAppText,
} from '@/lib/whatsapp-provider';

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
  if (!verifyAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const statusFilter = req.nextUrl.searchParams.get('status') || 'pending';
    const db = getServerDb();
    const q = query(collection(db, 'agent_commands'), where('status', '==', statusFilter));
    const snap = await getDocs(q);
    const commands = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as any) }))
      .sort((a, b) => Number(a.createdAtMs || 0) - Number(b.createdAtMs || 0));

    return NextResponse.json({ ok: true, commands });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Failed to list commands' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!verifyAdminRequest(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await req.json();
    const id = String(body?.id || '').trim();
    const status = String(body?.status || 'done').trim();
    const replyText = String(body?.replyText || '').trim();

    if (!id) {
      return NextResponse.json({ ok: false, error: 'Command id is required' }, { status: 400 });
    }

    const db = getServerDb();
    const ref = doc(db, 'agent_commands', id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return NextResponse.json({ ok: false, error: 'Command not found' }, { status: 404 });
    }
    const existing = snap.data() as any;

    let whatsappDelivered = false;
    let whatsappError: string | undefined;
    if (replyText && existing.phone) {
      const settings = await getWhatsAppSettings();
      const sendRes = await sendOutboundWhatsAppText(
        existing.phone,
        replyText,
        settings.fromNumber
      );
      whatsappDelivered = sendRes.ok;
      whatsappError = sendRes.error;
    }

    await updateDoc(ref, {
      status,
      ...(replyText ? { replyText } : {}),
      whatsappDelivered,
      ...(whatsappError ? { whatsappError } : {}),
      updatedAt: serverTimestamp(),
      updatedAtMs: Date.now(),
    });

    return NextResponse.json({
      ok: true,
      id,
      status,
      whatsappDelivered,
      ...(whatsappError ? { whatsappError } : {}),
    });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Failed to update command' }, { status: 500 });
  }
}
