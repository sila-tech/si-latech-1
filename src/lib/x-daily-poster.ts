/**
 * @fileoverview X (Twitter) API v2 OAuth 2.0 + Daily Auto-Tweet & Safe Kenya Trends Engine.
 *
 * - Uses OAuth 2.0 Authorization Code with PKCE (`tweet.read tweet.write users.read media.write offline.access`)
 *   as required for all X apps created on/after Dec 1, 2026.
 * - Encrypts access/refresh tokens with AES-256-GCM derived from server-only `X_CLIENT_SECRET`
 *   before storing in Firestore (`settings/x_oauth_v2`).
 * - Fetches live Kenya daily trends (Google Trends Kenya RSS — $0/mo), applies a strict
 *   brand-safety filter (no politics, crime, tragedies, or off-brand drama), and composes
 *   an English-only, zero-price, zero-URL tweet (keeps X pay-per-use cost at ~$0.015/post
 *   instead of $0.20 link surcharge) with today's real SilaPrecast site photo.
 */

import crypto from 'crypto';
import path from 'path';
import { existsSync, readFileSync } from 'fs';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import type { DailyStorySlide } from './daily-story-engine';

const X_API_BASE = 'https://api.x.com/2';
const X_AUTHORIZE_URL = 'https://x.com/i/oauth2/authorize';
const X_TOKEN_URL = 'https://api.x.com/2/oauth2/token';
const X_SCOPES = 'tweet.read tweet.write users.read media.write offline.access';

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
  authDomain: 'si-latech.firebaseapp.com',
  projectId: 'si-latech',
};

function getServerDb() {
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  return getFirestore(app);
}

export function getXClientCredentials() {
  const clientId = (process.env.X_CLIENT_ID || '').trim();
  const clientSecret = (process.env.X_CLIENT_SECRET || '').trim();
  const redirectUri = (
    process.env.X_REDIRECT_URI || 'https://silaprecast.co.ke/api/x/callback'
  ).trim();
  return { clientId, clientSecret, redirectUri };
}

function deriveEncKey(secret: string): Buffer {
  return crypto.createHash('sha256').update(`silaprecast-x-v2:${secret}`).digest();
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
  if (!ivB64 || !tagB64 || !encB64) throw new Error('Invalid encrypted X token payload');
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

function base64UrlSha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('base64url');
}

export async function buildXConnectUrl(): Promise<{ authorizeUrl: string; state: string }> {
  const { clientId, redirectUri } = getXClientCredentials();
  if (!clientId) throw new Error('Missing X_CLIENT_ID in server environment');

  const state = crypto.randomBytes(16).toString('base64url');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = base64UrlSha256(codeVerifier);

  const db = getServerDb();
  await setDoc(doc(db, 'settings', `x_oauth_pkce_${state}`), {
    codeVerifier,
    createdAtMs: Date.now(),
    expiresAtMs: Date.now() + 15 * 60 * 1000,
  });

  const url = new URL(X_AUTHORIZE_URL);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', X_SCOPES);
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');

  return { authorizeUrl: url.toString(), state };
}

export async function exchangeXCodeAndSave(code: string, state: string): Promise<{
  ok: boolean;
  username?: string;
  userId?: string;
  name?: string;
  error?: string;
}> {
  const { clientId, clientSecret, redirectUri } = getXClientCredentials();
  if (!clientId || !clientSecret) {
    return { ok: false, error: 'Missing X_CLIENT_ID or X_CLIENT_SECRET on server.' };
  }

  const db = getServerDb();
  const pkceRef = doc(db, 'settings', `x_oauth_pkce_${state}`);
  const pkceSnap = await getDoc(pkceRef);
  if (!pkceSnap.exists()) {
    return { ok: false, error: 'Authorization session expired or invalid state. Please reconnect.' };
  }
  const pkceData = pkceSnap.data() as any;
  await deleteDoc(pkceRef).catch(() => {});

  if (Date.now() > Number(pkceData.expiresAtMs || 0)) {
    return { ok: false, error: 'Authorization state expired. Please click Connect X again.' };
  }

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const body = new URLSearchParams({
    code,
    grant_type: 'authorization_code',
    client_id: clientId,
    redirect_uri: redirectUri,
    code_verifier: String(pkceData.codeVerifier),
  });

  const tokenRes = await fetch(X_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${basicAuth}`,
    },
    body: body.toString(),
  });
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData?.access_token) {
    return {
      ok: false,
      error: tokenData?.error_description || tokenData?.error || `X token HTTP ${tokenRes.status}`,
    };
  }

  const accessToken = String(tokenData.access_token);
  const refreshToken = String(tokenData.refresh_token || '');
  const expiresInSec = Number(tokenData.expires_in) || 7200;
  const expiresAtMs = Date.now() + expiresInSec * 1000;

  let username = '';
  let userId = '';
  let name = '';
  try {
    const meRes = await fetch(`${X_API_BASE}/users/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const meData = await meRes.json().catch(() => ({}));
    if (meRes.ok && meData?.data) {
      username = String(meData.data.username || '');
      userId = String(meData.data.id || '');
      name = String(meData.data.name || '');
    }
  } catch {
    // non-fatal
  }

  await setDoc(doc(db, 'settings', 'x_oauth_v2'), {
    connected: true,
    username,
    userId,
    name,
    scope: String(tokenData.scope || X_SCOPES),
    accessTokenEnc: encryptSecret(accessToken, clientSecret),
    refreshTokenEnc: refreshToken ? encryptSecret(refreshToken, clientSecret) : '',
    expiresAtMs,
    connectedAtIso: new Date().toISOString(),
    updatedAtIso: new Date().toISOString(),
  });

  return { ok: true, username, userId, name };
}

export async function getXConnectionStatus(): Promise<{
  connected: boolean;
  username?: string;
  name?: string;
  connectedAtIso?: string;
  lastPostedDate?: string;
  lastTweetId?: string;
}> {
  const db = getServerDb();
  const [authSnap, stateSnap] = await Promise.all([
    getDoc(doc(db, 'settings', 'x_oauth_v2')),
    getDoc(doc(db, 'settings', 'x_daily_state')),
  ]);
  const auth = authSnap.exists() ? (authSnap.data() as any) : null;
  const st = stateSnap.exists() ? (stateSnap.data() as any) : null;
  return {
    connected: Boolean(auth?.connected && auth?.accessTokenEnc),
    username: auth?.username || undefined,
    name: auth?.name || undefined,
    connectedAtIso: auth?.connectedAtIso || undefined,
    lastPostedDate: st?.lastPostedDate || undefined,
    lastTweetId: st?.lastTweetId || undefined,
  };
}

async function getValidXAccessToken(): Promise<{ token?: string; username?: string; error?: string }> {
  const { clientId, clientSecret } = getXClientCredentials();
  if (!clientId || !clientSecret) {
    return { error: 'Missing X_CLIENT_ID / X_CLIENT_SECRET' };
  }

  const db = getServerDb();
  const authRef = doc(db, 'settings', 'x_oauth_v2');
  const snap = await getDoc(authRef);
  if (!snap.exists()) {
    return { error: 'X account not connected yet. Visit /api/x/connect to authorize.' };
  }
  const data = snap.data() as any;
  if (!data?.accessTokenEnc) {
    return { error: 'X account has no stored token. Please reconnect.' };
  }

  const expiresAtMs = Number(data.expiresAtMs || 0);
  if (Date.now() < expiresAtMs - 5 * 60 * 1000) {
    try {
      return {
        token: decryptSecret(data.accessTokenEnc, clientSecret),
        username: data.username || undefined,
      };
    } catch (e: any) {
      return { error: `Failed to decrypt X token: ${e?.message || e}` };
    }
  }

  // Refresh expired OAuth 2.0 access token automatically
  if (!data.refreshTokenEnc) {
    return { error: 'X access token expired and no refresh_token stored. Please reconnect.' };
  }
  let refreshToken: string;
  try {
    refreshToken = decryptSecret(data.refreshTokenEnc, clientSecret);
  } catch (e: any) {
    return { error: `Failed to decrypt X refresh token: ${e?.message || e}` };
  }

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const body = new URLSearchParams({
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
    client_id: clientId,
  });

  const res = await fetch(X_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${basicAuth}`,
    },
    body: body.toString(),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.access_token) {
    return {
      error: json?.error_description || json?.error || `X token refresh HTTP ${res.status}`,
    };
  }

  const newAccess = String(json.access_token);
  const newRefresh = String(json.refresh_token || refreshToken);
  const newExpiresAtMs = Date.now() + (Number(json.expires_in) || 7200) * 1000;

  await setDoc(
    authRef,
    {
      accessTokenEnc: encryptSecret(newAccess, clientSecret),
      refreshTokenEnc: encryptSecret(newRefresh, clientSecret),
      expiresAtMs: newExpiresAtMs,
      updatedAtIso: new Date().toISOString(),
    },
    { merge: true }
  );

  return { token: newAccess, username: data.username || undefined };
}

const UNSAFE_TREND_REGEX =
  /\b(kill|killed|dead|death|murder|accident|crash|protest|riot|arrest|court|ruto|raila|gachagua|parliament|senate|politics|election|mp|governor|corruption|scandal|war|attack|bomb|terror|rape|sex|nude|porn|funeral|mourning|rip|strike|tear\s*gas|shooting|bandit|flood\s*victims)\b/i;

const CORE_KENYA_CONSTRUCTION_TAGS: Record<'flat' | 'tbeam', string[][]> = {
  flat: [
    ['#BuildInKenya', '#PrecastKenya', '#NairobiRealEstate'],
    ['#ConstructionKenya', '#EcoSlabs', '#KenyaBuilders'],
    ['#BuildInKenya', '#HollowPotsKenya', '#RealEstateKenya'],
  ],
  tbeam: [
    ['#BuildInKenya', '#TBeamsKenya', '#ConstructionKenya'],
    ['#PrecastKenya', '#EcoSlabs', '#NairobiRealEstate'],
    ['#KenyaBuilders', '#PrecastSlabs', '#RealEstateKenya'],
  ],
};

/**
 * Fetches live Kenya daily trending topics from Google Trends Kenya RSS ($0/mo),
 * filters out politics/tragedies/sensitive topics, and optionally picks 1 clean,
 * relevant daily Kenya tag via Groq AI to pair with core Kenya construction hashtags.
 */
export async function fetchSafeKenyaTrendingHashtags(product: 'flat' | 'tbeam'): Promise<{
  hashtags: string[];
  rawKenyaTrends: string[];
  pickedTrendTag?: string;
}> {
  const dayOfYear = Math.floor(Date.now() / (24 * 60 * 60 * 1000));
  const corePool = CORE_KENYA_CONSTRUCTION_TAGS[product];
  const baseTags = [...corePool[dayOfYear % corePool.length]];
  const rawKenyaTrends: string[] = [];

  try {
    const res = await fetch('https://trends.google.com/trending/rss?geo=KE', {
      headers: { 'User-Agent': 'SilaPrecastDailyBot/1.0' },
    });
    if (res.ok) {
      const xml = await res.text();
      const matches = [...xml.matchAll(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/gi)];
      for (const m of matches.slice(0, 15)) {
        const title = String(m[1] || '').replace(/&amp;/g, '&').trim();
        if (title && !UNSAFE_TREND_REGEX.test(title)) {
          rawKenyaTrends.push(title);
        }
      }
    }
  } catch {
    // non-fatal: fall back cleanly to core construction hashtags
  }

  let pickedTrendTag: string | undefined;
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  if (groqKey && rawKenyaTrends.length > 0) {
    try {
      const aiRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          reasoning_effort: 'low',
          temperature: 0.1,
          max_tokens: 200,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You pick at most ONE brand-safe Kenyan hashtag from today\'s Kenya trending topics for a professional precast concrete construction company (SilaPrecast & EcoSlabs in Ruiru). ' +
                'ONLY pick a topic if it is 100% positive, safe, and relevant to Kenya business, real estate, housing, infrastructure, Nairobi/Kiambu/Kenya pride, or public holidays. ' +
                'NEVER pick politics, sports matches, celebrities, gossip, crime, accidents, or tragedies. If none fit cleanly, return {"hashtag": null}. ' +
                'Return ONLY JSON: {"hashtag": "#TagName" or null}.',
            },
            {
              role: 'user',
              content: `Today's Kenya trending topics: ${rawKenyaTrends.join(', ')}`,
            },
          ],
        }),
      });
      if (aiRes.ok) {
        const aiData = await aiRes.json().catch(() => ({}));
        const content = String(aiData?.choices?.[0]?.message?.content || '');
        const match = content.match(/"hashtag"\s*:\s*"(#[A-Za-z0-9_]{3,28})"/);
        if (match?.[1] && !UNSAFE_TREND_REGEX.test(match[1])) {
          pickedTrendTag = match[1];
        }
      }
    } catch {
      // non-fatal
    }
  }

  const hashtags = pickedTrendTag ? [baseTags[0], baseTags[1], pickedTrendTag] : baseTags;
  return { hashtags, rawKenyaTrends: rawKenyaTrends.slice(0, 8), pickedTrendTag };
}

/**
 * Composes a sharp, English-only, zero-price, zero-URL tweet (<= 275 chars)
 * so each post avoids X's $0.20 link surcharge and stays at ~$0.015/post.
 */
export function composeDailyXTweet(slide: DailyStorySlide, hashtags: string[]): string {
  const headline = `${slide.headlineLine1} ${slide.headlineLine2}`.replace(/\s+/g, ' ').trim();
  const productTag =
    slide.product === 'tbeam' ? 'Prestressed T-Beams' : 'Prestressed Flat Beams';
  const cta = 'WhatsApp 0185 218 251 for a free slab quote | Ruiru Yard (Nationwide Delivery)';
  const tagsLine = hashtags.join(' ');

  let tweet = `${productTag}: ${headline}.\n\n${slide.subline}\n\n${cta}\n\n${tagsLine}`;
  if (tweet.length > 278) {
    tweet = `${headline} — ${slide.subline}\n\n${cta}\n\n${tagsLine}`;
  }
  if (tweet.length > 278) {
    tweet = `${headline}.\n${slide.subline}\nWhatsApp 0185 218 251 (Ruiru Yard)\n${tagsLine}`;
  }
  return tweet.slice(0, 280);
}

/**
 * Uploads a JPEG site photo via X API v2 chunked media endpoints (`media.write` scope).
 */
async function uploadXMediaV2(accessToken: string, jpegBuf: Buffer): Promise<string | null> {
  try {
    // 1. Initialize
    const initRes = await fetch(`${X_API_BASE}/media/upload/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        media_type: 'image/jpeg',
        total_bytes: jpegBuf.length,
        media_category: 'tweet_image',
      }),
    });
    const initJson = await initRes.json().catch(() => ({}));
    const mediaId = String(initJson?.data?.id || initJson?.media_id_string || '');
    if (!initRes.ok || !mediaId) {
      return null;
    }

    // 2. Append (single chunk for JPEG < 5MB)
    const form = new FormData();
    form.append('segment_index', '0');
    form.append('media', new Blob([new Uint8Array(jpegBuf)], { type: 'image/jpeg' }), 'silaprecast-site.jpg');
    const appendRes = await fetch(`${X_API_BASE}/media/upload/${encodeURIComponent(mediaId)}/append`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    });
    if (!appendRes.ok) {
      return null;
    }

    // 3. Finalize
    const finRes = await fetch(`${X_API_BASE}/media/upload/${encodeURIComponent(mediaId)}/finalize`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!finRes.ok) {
      return null;
    }
    return mediaId;
  } catch {
    return null;
  }
}

export interface DailyXPublishResult {
  ok: boolean;
  skipped?: boolean;
  skipReason?: string;
  tweetId?: string;
  tweetUrl?: string;
  username?: string;
  tweetText?: string;
  hashtags?: string[];
  mediaAttached?: boolean;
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

export async function publishDailyXPost(
  slide: DailyStorySlide,
  options?: { force?: boolean; customImageBuffer?: Buffer }
): Promise<DailyXPublishResult> {
  const dateKey = getNairobiDateKey();
  const db = getServerDb();
  const stateRef = doc(db, 'settings', 'x_daily_state');
  const stateSnap = await getDoc(stateRef);
  const prevState = stateSnap.exists() ? (stateSnap.data() as any) : {};

  if (!options?.force && prevState.lastPostedDate === dateKey) {
    return {
      ok: true,
      skipped: true,
      skipReason: `Already posted today's X tweet (${dateKey}).`,
      tweetId: prevState.lastTweetId,
      username: prevState.username,
    };
  }

  const auth = await getValidXAccessToken();
  if (!auth.token) {
    return { ok: false, error: auth.error || 'X not connected' };
  }

  const { hashtags, pickedTrendTag } = await fetchSafeKenyaTrendingHashtags(slide.product);
  const tweetText = composeDailyXTweet(slide, hashtags);

  // Prepare raw site photo (landscape/square works best in X feed!)
  let mediaId: string | null = null;
  try {
    let imgBuf = options?.customImageBuffer;
    if (!imgBuf) {
      const absPath = path.join(process.cwd(), 'public', slide.imageRelPath);
      if (existsSync(absPath)) {
        const sharpMod = await import('sharp');
        const sharp = sharpMod.default || (sharpMod as any);
        imgBuf = await sharp(readFileSync(absPath))
          .rotate()
          .resize(1200, 900, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 86, mozjpeg: true })
          .toBuffer();
      }
    }
    if (imgBuf && imgBuf.length <= 4.5 * 1024 * 1024) {
      mediaId = await uploadXMediaV2(auth.token, imgBuf);
    }
  } catch {
    mediaId = null;
  }

  const tweetPayload: Record<string, any> = { text: tweetText };
  if (mediaId) {
    tweetPayload.media = { media_ids: [mediaId] };
  }

  const postRes = await fetch(`${X_API_BASE}/tweets`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(tweetPayload),
  });
  const postData = await postRes.json().catch(() => ({}));

  if (!postRes.ok || !postData?.data?.id) {
    const errMsg =
      postData?.detail ||
      postData?.title ||
      postData?.errors?.[0]?.message ||
      `X post HTTP ${postRes.status}`;
    return {
      ok: false,
      tweetText,
      hashtags,
      mediaAttached: Boolean(mediaId),
      error: errMsg,
    };
  }

  const tweetId = String(postData.data.id);
  const tweetUrl = auth.username
    ? `https://x.com/${auth.username}/status/${tweetId}`
    : `https://x.com/i/web/status/${tweetId}`;

  const prevHistory = Array.isArray(prevState.history) ? prevState.history.slice(-20) : [];
  await setDoc(
    stateRef,
    {
      lastPostedDate: dateKey,
      lastTweetId: tweetId,
      lastTweetUrl: tweetUrl,
      lastSlideId: slide.id,
      username: auth.username || '',
      lastPostedAtIso: new Date().toISOString(),
      history: [
        ...prevHistory,
        {
          dateKey,
          slideId: slide.id,
          tweetId,
          hashtags,
          pickedTrendTag: pickedTrendTag || null,
          mediaAttached: Boolean(mediaId),
        },
      ],
    },
    { merge: true }
  ).catch(() => {});

  return {
    ok: true,
    tweetId,
    tweetUrl,
    username: auth.username,
    tweetText,
    hashtags,
    mediaAttached: Boolean(mediaId),
  };
}
