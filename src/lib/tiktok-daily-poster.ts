/**
 * @fileoverview TikTok Content Posting API v2 (OAuth 2.0) + Daily Auto-Draft Engine.
 *
 * - Option 1 (MEDIA_UPLOAD): Every morning at 8:30 AM EAT alongside FB/IG/WhatsApp/X,
 *   uploads a 2-slide branded 9:16 SilaPrecast Photo Carousel straight to Simon's
 *   TikTok App Inbox as a ready-to-post draft (so Simon gets a push notification,
 *   can pick a trending Kenyan sound, and tap Post in 5 seconds — $0/month, works
 *   immediately on a public TikTok account with no Direct Post audit delay).
 * - Encrypts access/refresh tokens with AES-256-GCM derived from server-only
 *   `TIKTOK_CLIENT_SECRET` before storing in Firestore (`settings/tiktok_oauth_v2`).
 * - Handles TikTok's automatic refresh-token rotation cleanly.
 */

import crypto from 'crypto';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import type { DailyStorySlide } from './daily-story-engine';
import { fetchSafeKenyaTrendingHashtags } from './x-daily-poster';

const TIKTOK_AUTHORIZE_URL = 'https://www.tiktok.com/v2/auth/authorize/';
const TIKTOK_TOKEN_URL = 'https://open.tiktokapis.com/v2/oauth/token/';
const TIKTOK_USER_INFO_URL =
  'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url';
const TIKTOK_CONTENT_INIT_URL = 'https://open.tiktokapis.com/v2/post/publish/content/init/';
const TIKTOK_SCOPES = 'user.info.basic,video.upload';
const SITE_ORIGIN = 'https://silaprecast.co.ke';

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
  authDomain: 'si-latech.firebaseapp.com',
  projectId: 'si-latech',
};

function getServerDb() {
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  return getFirestore(app);
}

export function getTikTokClientCredentials() {
  const clientKey = (process.env.TIKTOK_CLIENT_KEY || '').trim();
  const clientSecret = (process.env.TIKTOK_CLIENT_SECRET || '').trim();
  const redirectUri = (
    process.env.TIKTOK_REDIRECT_URI || `${SITE_ORIGIN}/api/tiktok/callback`
  ).trim();
  const postMode: 'MEDIA_UPLOAD' | 'DIRECT_POST' =
    (process.env.TIKTOK_POST_MODE || 'MEDIA_UPLOAD').trim().toUpperCase() === 'DIRECT_POST'
      ? 'DIRECT_POST'
      : 'MEDIA_UPLOAD';
  return { clientKey, clientSecret, redirectUri, postMode };
}

function deriveEncKey(secret: string): Buffer {
  return crypto.createHash('sha256').update(`silaprecast-tiktok-v2:${secret}`).digest();
}

function encryptSecret(plain: string, secret: string): string {
  const key = deriveEncKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${enc.toString('base64url')}`;
}

function decryptSecret(payload: string, secret: string): string {
  const [ivB64, tagB64, encB64] = String(payload || '').split('.');
  if (!ivB64 || !tagB64 || !encB64) throw new Error('Invalid encrypted TikTok token payload');
  const key = deriveEncKey(secret);
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivB64, 'base64url')
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  const dec = Buffer.concat([
    decipher.update(Buffer.from(encB64, 'base64url')),
    decipher.final(),
  ]);
  return dec.toString('utf8');
}

export async function buildTikTokConnectUrl(): Promise<{ authorizeUrl: string; state: string }> {
  const { clientKey, redirectUri, postMode } = getTikTokClientCredentials();
  if (!clientKey) throw new Error('Missing TIKTOK_CLIENT_KEY in server environment');

  const state = crypto.randomBytes(16).toString('base64url');
  const db = getServerDb();
  await setDoc(doc(db, 'settings', `tiktok_oauth_state_${state}`), {
    createdAtMs: Date.now(),
    expiresAtMs: Date.now() + 15 * 60 * 1000,
  });

  const scopes =
    postMode === 'DIRECT_POST' ? `${TIKTOK_SCOPES},video.publish` : TIKTOK_SCOPES;

  const url = new URL(TIKTOK_AUTHORIZE_URL);
  url.searchParams.set('client_key', clientKey);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', scopes);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', state);

  return { authorizeUrl: url.toString(), state };
}

export async function exchangeTikTokCodeAndSave(code: string, state: string): Promise<{
  ok: boolean;
  openId?: string;
  displayName?: string;
  error?: string;
}> {
  const { clientKey, clientSecret, redirectUri } = getTikTokClientCredentials();
  if (!clientKey || !clientSecret) {
    return { ok: false, error: 'Missing TIKTOK_CLIENT_KEY or TIKTOK_CLIENT_SECRET on server.' };
  }

  const db = getServerDb();
  const stateRef = doc(db, 'settings', `tiktok_oauth_state_${state}`);
  const stateSnap = await getDoc(stateRef);
  if (!stateSnap.exists()) {
    return {
      ok: false,
      error: 'Authorization session expired or invalid state. Please click Connect TikTok again.',
    };
  }
  const stateData = stateSnap.data() as any;
  await deleteDoc(stateRef).catch(() => {});

  if (Date.now() > Number(stateData.expiresAtMs || 0)) {
    return { ok: false, error: 'Authorization state expired. Please reconnect.' };
  }

  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    code,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
  });

  const tokenRes = await fetch(TIKTOK_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData?.access_token) {
    return {
      ok: false,
      error:
        tokenData?.error_description ||
        tokenData?.error ||
        `TikTok token HTTP ${tokenRes.status}`,
    };
  }

  const accessToken = String(tokenData.access_token);
  const refreshToken = String(tokenData.refresh_token || '');
  const openId = String(tokenData.open_id || '');
  const expiresInSec = Number(tokenData.expires_in) || 86400;
  const refreshExpiresInSec = Number(tokenData.refresh_expires_in) || 365 * 24 * 3600;
  const expiresAtMs = Date.now() + expiresInSec * 1000;
  const refreshExpiresAtMs = Date.now() + refreshExpiresInSec * 1000;

  let displayName = '';
  try {
    const meRes = await fetch(TIKTOK_USER_INFO_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const meData = await meRes.json().catch(() => ({}));
    if (meRes.ok && meData?.data?.user) {
      displayName = String(meData.data.user.display_name || '');
    }
  } catch {
    // non-fatal
  }

  await setDoc(doc(db, 'settings', 'tiktok_oauth_v2'), {
    connected: true,
    openId,
    displayName,
    scope: String(tokenData.scope || TIKTOK_SCOPES),
    accessTokenEnc: encryptSecret(accessToken, clientSecret),
    refreshTokenEnc: refreshToken ? encryptSecret(refreshToken, clientSecret) : '',
    expiresAtMs,
    refreshExpiresAtMs,
    connectedAtIso: new Date().toISOString(),
    updatedAtIso: new Date().toISOString(),
  });

  return { ok: true, openId, displayName };
}

export async function getTikTokConnectionStatus(): Promise<{
  connected: boolean;
  displayName?: string;
  openId?: string;
  postMode: 'MEDIA_UPLOAD' | 'DIRECT_POST';
  connectedAtIso?: string;
  lastPostedDate?: string;
  lastPublishId?: string;
}> {
  const { postMode } = getTikTokClientCredentials();
  const db = getServerDb();
  const [authSnap, stateSnap] = await Promise.all([
    getDoc(doc(db, 'settings', 'tiktok_oauth_v2')),
    getDoc(doc(db, 'settings', 'tiktok_daily_state')),
  ]);
  const auth = authSnap.exists() ? (authSnap.data() as any) : null;
  const st = stateSnap.exists() ? (stateSnap.data() as any) : null;
  return {
    connected: Boolean(auth?.connected && auth?.accessTokenEnc),
    displayName: auth?.displayName || undefined,
    openId: auth?.openId || undefined,
    postMode,
    connectedAtIso: auth?.connectedAtIso || undefined,
    lastPostedDate: st?.lastPostedDate || undefined,
    lastPublishId: st?.lastPublishId || undefined,
  };
}

async function getValidTikTokAccessToken(): Promise<{
  token?: string;
  displayName?: string;
  error?: string;
}> {
  const { clientKey, clientSecret } = getTikTokClientCredentials();
  if (!clientKey || !clientSecret) {
    return { error: 'Missing TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET' };
  }

  const db = getServerDb();
  const authRef = doc(db, 'settings', 'tiktok_oauth_v2');
  const snap = await getDoc(authRef);
  if (!snap.exists()) {
    return { error: 'TikTok account not connected yet. Visit /api/tiktok/connect to authorize.' };
  }
  const data = snap.data() as any;
  if (!data?.accessTokenEnc) {
    return { error: 'TikTok account has no stored token. Please reconnect.' };
  }

  const expiresAtMs = Number(data.expiresAtMs || 0);
  if (Date.now() < expiresAtMs - 10 * 60 * 1000) {
    try {
      return {
        token: decryptSecret(data.accessTokenEnc, clientSecret),
        displayName: data.displayName || undefined,
      };
    } catch (e: any) {
      return { error: `Failed to decrypt TikTok token: ${e?.message || e}` };
    }
  }

  // Refresh expired access token automatically (and persist TikTok's rotated refresh_token)
  if (!data.refreshTokenEnc) {
    return { error: 'TikTok access token expired and no refresh_token stored. Please reconnect.' };
  }
  let refreshToken: string;
  try {
    refreshToken = decryptSecret(data.refreshTokenEnc, clientSecret);
  } catch (e: any) {
    return { error: `Failed to decrypt TikTok refresh token: ${e?.message || e}` };
  }

  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });

  const res = await fetch(TIKTOK_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.access_token) {
    return {
      error: json?.error_description || json?.error || `TikTok token refresh HTTP ${res.status}`,
    };
  }

  const newAccess = String(json.access_token);
  const newRefresh = String(json.refresh_token || refreshToken);
  const newExpiresAtMs = Date.now() + (Number(json.expires_in) || 86400) * 1000;
  const newRefreshExpiresAtMs =
    Date.now() + (Number(json.refresh_expires_in) || 365 * 24 * 3600) * 1000;

  await setDoc(
    authRef,
    {
      accessTokenEnc: encryptSecret(newAccess, clientSecret),
      refreshTokenEnc: encryptSecret(newRefresh, clientSecret),
      expiresAtMs: newExpiresAtMs,
      refreshExpiresAtMs: newRefreshExpiresAtMs,
      updatedAtIso: new Date().toISOString(),
    },
    { merge: true }
  );

  return { token: newAccess, displayName: data.displayName || undefined };
}

export function composeDailyTikTokCaption(
  slide: DailyStorySlide,
  hashtags: string[]
): { title: string; description: string } {
  const headline = `${slide.headlineLine1} ${slide.headlineLine2}`.replace(/\s+/g, ' ').trim();
  const productTag =
    slide.product === 'tbeam' ? 'Prestressed T-Beams' : 'Prestressed Flat Beams';
  const title = `${productTag}: ${headline}`.slice(0, 90);
  const extraTags = ['#TikTokKenya', '#KenyanBuilders', '#Ruiru'];
  const allTags = Array.from(new Set([...hashtags, ...extraTags])).join(' ');

  const description = [
    `${productTag} — ${headline}.`,
    slide.subline,
    'WhatsApp +254 185 218 251 for a free instant slab quote | Factory Yard: Ruiru (Nationwide Delivery across Kenya).',
    allTags,
  ]
    .join('\n\n')
    .slice(0, 3900);

  return { title, description };
}

export interface DailyTikTokPublishResult {
  ok: boolean;
  skipped?: boolean;
  skipReason?: string;
  postMode?: 'MEDIA_UPLOAD' | 'DIRECT_POST';
  publishId?: string;
  displayName?: string;
  title?: string;
  description?: string;
  photoImages?: string[];
  hashtags?: string[];
  error?: string;
}

function getNairobiDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export async function publishDailyTikTokPost(
  slide: DailyStorySlide,
  options?: { force?: boolean }
): Promise<DailyTikTokPublishResult> {
  const { postMode } = getTikTokClientCredentials();
  const dateKey = getNairobiDateKey();
  const db = getServerDb();
  const stateRef = doc(db, 'settings', 'tiktok_daily_state');
  const stateSnap = await getDoc(stateRef);
  const prevState = stateSnap.exists() ? (stateSnap.data() as any) : {};

  if (!options?.force && prevState.lastPostedDate === dateKey) {
    return {
      ok: true,
      skipped: true,
      skipReason: `Already sent today's TikTok draft (${dateKey}).`,
      postMode,
      publishId: prevState.lastPublishId,
      displayName: prevState.displayName,
    };
  }

  const auth = await getValidTikTokAccessToken();
  if (!auth.token) {
    return { ok: false, postMode, error: auth.error || 'TikTok not connected' };
  }

  const { hashtags, pickedTrendTag } = await fetchSafeKenyaTrendingHashtags(slide.product);
  const { title, description } = composeDailyTikTokCaption(slide, hashtags);

  // Both image URLs live on our verified https://silaprecast.co.ke domain (JPEG, zero redirects):
  // Slide 1: Branded 9:16 SilaPrecast Story card (headline + WhatsApp CTA)
  // Slide 2: Raw high-res site photo so TikTok viewers can swipe and inspect the real installation
  const brandedStoryUrl = `${SITE_ORIGIN}/api/tiktok/story-image?slide=${encodeURIComponent(slide.id)}`;
  const rawSitePhotoUrl = `${SITE_ORIGIN}/${slide.imageRelPath.replace(/^\/+/, '')}`;
  const photoImages = [brandedStoryUrl, rawSitePhotoUrl];

  const payload: Record<string, any> = {
    post_info: {
      title,
      description,
      ...(postMode === 'DIRECT_POST'
        ? {
            privacy_level: 'PUBLIC_TO_EVERYONE',
            disable_comment: false,
            auto_add_music: true,
          }
        : {}),
    },
    source_info: {
      source: 'PULL_FROM_URL',
      photo_cover_index: 0,
      photo_images: photoImages,
    },
    post_mode: postMode,
    media_type: 'PHOTO',
  };

  const res = await fetch(TIKTOK_CONTENT_INIT_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  const errCode = String(data?.error?.code || '');
  const publishId = String(data?.data?.publish_id || '');

  if (!res.ok || (errCode && errCode !== 'ok') || !publishId) {
    const errMsg =
      data?.error?.message ||
      data?.error_description ||
      errCode ||
      `TikTok publish HTTP ${res.status}`;
    return {
      ok: false,
      postMode,
      title,
      description,
      photoImages,
      hashtags,
      error: errMsg,
    };
  }

  const prevHistory = Array.isArray(prevState.history) ? prevState.history.slice(-20) : [];
  await setDoc(
    stateRef,
    {
      lastPostedDate: dateKey,
      lastPublishId: publishId,
      lastSlideId: slide.id,
      postMode,
      displayName: auth.displayName || '',
      lastPostedAtIso: new Date().toISOString(),
      history: [
        ...prevHistory,
        {
          dateKey,
          slideId: slide.id,
          publishId,
          postMode,
          hashtags,
          pickedTrendTag: pickedTrendTag || null,
        },
      ],
    },
    { merge: true }
  ).catch(() => {});

  return {
    ok: true,
    postMode,
    publishId,
    displayName: auth.displayName,
    title,
    description,
    photoImages,
    hashtags,
  };
}
