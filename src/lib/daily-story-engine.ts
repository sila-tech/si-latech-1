/**
 * @fileoverview Automated Daily 9:16 Story Engine for SilaPrecast & EcoSlabs.
 *
 * Rotates through Simon's real site photos (Flat Beams & Prestressed T-Beams),
 * renders a crisp 1080x1920 vertical Story graphic with 1 clear customer advantage
 * (zero prices, English only), and publishes automatically to:
 *   1. Facebook Page Story (/{pageId}/photo_stories)
 *   2. Instagram Story (/{igAccountId}/media -> media_type=STORIES)
 *   3. Simon's WhatsApp (0741557960) for 1-tap Forward -> My Status
 */

import path from 'path';
import { existsSync, readFileSync } from 'fs';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import {
  getMetaAccessToken,
  getLiveMetaConfig,
  resolvePageAccessToken,
} from './meta-server';
import { sendOutboundWhatsAppImage, normalizePhone } from './whatsapp-provider';
import { publishDailyXPost, type DailyXPublishResult } from './x-daily-poster';
import {
  publishDailyTikTokPost,
  type DailyTikTokPublishResult,
} from './tiktok-daily-poster';
import { runAutoQuoteFollowUps, type AutoFollowUpRunResult } from './hot-deals';
import {
  scanAndReplyMetaComments,
  type MetaCommentsScanResult,
} from './meta-comment-responder';

const GRAPH_BASE = 'https://graph.facebook.com/v22.0';
const SIMON_WHATSAPP_PHONE = normalizePhone(process.env.BOSS_ALERT_PHONE || '254741557960');

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
  authDomain: 'si-latech.firebaseapp.com',
  projectId: 'si-latech',
};

function getServerDb() {
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  return getFirestore(app);
}

export interface DailyStorySlide {
  id: string;
  product: 'flat' | 'tbeam';
  badge: string;
  imageRelPath: string; // relative to public/
  headlineLine1: string;
  headlineLine2: string;
  subline: string;
}

/**
 * 26 alternating real site photos (Flat Beams & Prestressed T-Beams) —
 * 1 distinct customer advantage per day, zero prices, English only.
 */
export const DAILY_STORY_SLIDES: DailyStorySlide[] = [
  {
    id: 'flat-01',
    product: 'flat',
    badge: 'PRESTRESSED FLAT BEAMS',
    imageRelPath: 'visuals/library/flat-beams/flatbeam-01-propping-and-beams.jpg',
    headlineLine1: 'Save Up to 40%',
    headlineLine2: 'On Your Slab',
    subline: 'No plywood trappers and far fewer props than traditional solid slabs.',
  },
  {
    id: 'tbeam-01',
    product: 'tbeam',
    badge: 'PRESTRESSED T-BEAMS',
    imageRelPath: 'visuals/library/t-beams/tbeam-08.jpg',
    headlineLine1: 'ZERO Timber',
    headlineLine2: 'Formwork Needed',
    subline: '100% self-supporting inverted T-beams — save up to 30% on your build.',
  },
  {
    id: 'flat-02',
    product: 'flat',
    badge: 'PRESTRESSED FLAT BEAMS',
    imageRelPath: 'visuals/library/flat-beams/flatbeam-04-workers-laying-blocks.jpg',
    headlineLine1: 'Slab Installed in',
    headlineLine2: 'Just 1 to 2 Days',
    subline: 'Factory-cast beams and hollow blocks laid fast with our qualified technicians.',
  },
  {
    id: 'tbeam-02',
    product: 'tbeam',
    badge: 'PRESTRESSED T-BEAMS',
    imageRelPath: 'visuals/library/t-beams/tbeam-06.jpg',
    headlineLine1: 'Precision Factory',
    headlineLine2: 'Interlocking Fit',
    subline: 'Hollow infill blocks lock securely onto the inverted T-beam ledges.',
  },
  {
    id: 'flat-03',
    product: 'flat',
    badge: 'PRESTRESSED FLAT BEAMS',
    imageRelPath: 'visuals/library/flat-beams/flatbeam-10-closeup-blocks-and-beams.jpg',
    headlineLine1: 'Smooth, Level',
    headlineLine2: 'Ceiling Finish',
    subline: 'Clean flat soffit underneath with superior sound and heat insulation.',
  },
  {
    id: 'tbeam-03',
    product: 'tbeam',
    badge: 'PRESTRESSED T-BEAMS',
    imageRelPath: 'visuals/library/t-beams/tbeam-13.jpg',
    headlineLine1: 'Single up to 4.2m',
    headlineLine2: 'Doubled Above 4.2m',
    subline: 'Engineered BS 8110 (C50/60) strength for apartments and maisonettes.',
  },
  {
    id: 'flat-04',
    product: 'flat',
    badge: 'PRESTRESSED FLAT BEAMS',
    imageRelPath: 'visuals/library/flat-beams/flatbeam-09-brc-mesh-and-conduits.jpg',
    headlineLine1: 'Easy Electrical &',
    headlineLine2: 'Plumbing Routing',
    subline: 'Ready for BRC A142 mesh and a clean 50mm concrete topping.',
  },
  {
    id: 'tbeam-04',
    product: 'tbeam',
    badge: 'PRESTRESSED T-BEAMS',
    imageRelPath: 'visuals/library/t-beams/tbeam-05.jpg',
    headlineLine1: 'Built for Speed &',
    headlineLine2: 'Multi-Storey Loads',
    subline: 'Zero deck props underneath means ground-floor works continue uninterrupted.',
  },
  {
    id: 'flat-05',
    product: 'flat',
    badge: 'PRESTRESSED FLAT BEAMS',
    imageRelPath: 'visuals/library/flat-beams/flatbeam-08-beams-laid-on-props.jpg',
    headlineLine1: 'Clear Spans Up',
    headlineLine2: 'To 6.0 Metres',
    subline: 'Reliable prestressed Flat Beams ideal for homes, rentals and flats.',
  },
  {
    id: 'tbeam-05',
    product: 'tbeam',
    badge: 'PRESTRESSED T-BEAMS',
    imageRelPath: 'visuals/library/t-beams/tbeam-01-zero-formwork-spacing.jpg',
    headlineLine1: 'Zero Waste.',
    headlineLine2: 'Zero Delays.',
    subline: 'Every beam is cut to your exact house plan spans at our Ruiru yard.',
  },
  {
    id: 'flat-06',
    product: 'flat',
    badge: 'PRESTRESSED FLAT BEAMS',
    imageRelPath: 'visuals/library/flat-beams/flatbeam-03-blocks-and-formwork.jpg',
    headlineLine1: 'Soundproof &',
    headlineLine2: 'Vibration Free',
    subline: 'Hollow concrete infill blocks cut dead-weight and reduce upstairs noise.',
  },
  {
    id: 'tbeam-06',
    product: 'tbeam',
    badge: 'PRESTRESSED T-BEAMS',
    imageRelPath: 'visuals/library/t-beams/tbeam-03-inverted-t-cross-section.jpg',
    headlineLine1: 'Perfect for Black',
    headlineLine2: 'Cotton Soil Sites',
    subline: 'Build suspended ground-floor foundation slabs faster with zero shuttering.',
  },
  {
    id: 'flat-07',
    product: 'flat',
    badge: 'PRESTRESSED FLAT BEAMS',
    imageRelPath: 'visuals/library/flat-beams/flatbeam-05-plumbing-and-blocks.jpg',
    headlineLine1: 'Less Wet Concrete,',
    headlineLine2: 'Lower Total Cost',
    subline: 'Only a 50mm structural topping is needed over the beams and blocks.',
  },
  {
    id: 'tbeam-07',
    product: 'tbeam',
    badge: 'PRESTRESSED T-BEAMS',
    imageRelPath: 'visuals/library/t-beams/tbeam-04-technicians-on-deck.jpg',
    headlineLine1: 'Guided On Site By',
    headlineLine2: 'Qualified Techs',
    subline: 'We supply nationwide from Ruiru and guide your crew step by step.',
  },
  {
    id: 'flat-08',
    product: 'flat',
    badge: 'PRESTRESSED FLAT BEAMS',
    imageRelPath: 'visuals/library/flat-beams/flatbeam-02-ring-beam-formwork.jpg',
    headlineLine1: 'Consistent C50/60',
    headlineLine2: 'Factory Quality',
    subline: 'Pre-cured under controlled factory conditions before reaching your site.',
  },
  {
    id: 'tbeam-08',
    product: 'tbeam',
    badge: 'PRESTRESSED T-BEAMS',
    imageRelPath: 'visuals/library/t-beams/tbeam-11.jpg',
    headlineLine1: 'No Timber Props',
    headlineLine2: 'Cluttering Rooms',
    subline: 'Clean open rooms underneath from day one of installation.',
  },
  {
    id: 'flat-09',
    product: 'flat',
    badge: 'PRESTRESSED FLAT BEAMS',
    imageRelPath: 'visuals/library/flat-beams/flatbeam-06-beams-and-ring-steel.jpg',
    headlineLine1: 'Seamless Ring',
    headlineLine2: 'Beam Integration',
    subline: 'Precast beams tie monolithically into your site ring-beam steel.',
  },
  {
    id: 'tbeam-09',
    product: 'tbeam',
    badge: 'PRESTRESSED T-BEAMS',
    imageRelPath: 'visuals/library/t-beams/tbeam-15.jpg',
    headlineLine1: 'Heavy-Duty Double',
    headlineLine2: 'Beam Long Spans',
    subline: 'Extra structural capacity above 4.2m without bulky drop beams.',
  },
  {
    id: 'flat-10',
    product: 'flat',
    badge: 'PRESTRESSED FLAT BEAMS',
    imageRelPath: 'visuals/library/flat-beams/flatbeam-07-infill-progress.jpg',
    headlineLine1: 'Nationwide Site',
    headlineLine2: 'Delivery From Ruiru',
    subline: 'Send your house plan on WhatsApp for an instant official PDF quote.',
  },
  {
    id: 'tbeam-10',
    product: 'tbeam',
    badge: 'PRESTRESSED T-BEAMS',
    imageRelPath: 'visuals/library/t-beams/tbeam-12.jpg',
    headlineLine1: 'Flat & Hidden',
    headlineLine2: 'Roof Slabs Ready',
    subline: 'Ideal for modern flat roofs, rooftop terraces and future extra floors.',
  },
];

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length <= maxChars) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

/**
 * Renders a crisp 1080x1920 (9:16) branded Story JPEG using Sharp + SVG overlay.
 */
export async function renderStoryImageBuffer(slide: DailyStorySlide): Promise<Buffer> {
  // Dynamically require sharp so Next.js bundler stays happy
  const sharp = (await import('sharp')).default;
  const imgPath = path.join(process.cwd(), 'public', slide.imageRelPath);
  if (!existsSync(imgPath)) {
    throw new Error(`Story photo not found at ${imgPath}`);
  }

  const isTBeam = slide.product === 'tbeam';
  const badgeBg = isTBeam ? '#F59E0B' : '#0EA5E9';
  const badgeInk = isTBeam ? '#0F172A' : '#FFFFFF';
  const accentLine = isTBeam ? '#F59E0B' : '#38BDF8';
  const subLines = wrapLines(slide.subline, 38);

  const svgOverlay = `
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="topScrim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#07111E" stop-opacity="0.88"/>
        <stop offset="65%" stop-color="#07111E" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="#07111E" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="botScrim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#07111E" stop-opacity="0"/>
        <stop offset="32%" stop-color="#07111E" stop-opacity="0.72"/>
        <stop offset="70%" stop-color="#07111E" stop-opacity="0.94"/>
        <stop offset="100%" stop-color="#07111E" stop-opacity="0.98"/>
      </linearGradient>
    </defs>

    <!-- Top & Bottom Cinematic Scrims -->
    <rect x="0" y="0" width="1080" height="360" fill="url(#topScrim)"/>
    <rect x="0" y="1080" width="1080" height="840" fill="url(#botScrim)"/>

    <!-- Top Brand Bar -->
    <rect x="64" y="88" width="952" height="96" rx="20" fill="#0F172A" fill-opacity="0.82" stroke="#FFFFFF" stroke-opacity="0.18" stroke-width="2"/>
    <rect x="88" y="114" width="10" height="44" rx="5" fill="${accentLine}"/>
    <text x="118" y="140" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="30" font-weight="800" fill="#FFFFFF" letter-spacing="1.5">SILAPRECAST &amp; ECOSLABS</text>
    <text x="118" y="168" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="18" font-weight="600" fill="#CBD5E1" letter-spacing="1">RUIRU FACTORY DIRECT  |  NATIONWIDE KENYA</text>

    <!-- Product Advantage Badge -->
    <rect x="64" y="1215" width="${isTBeam ? 375 : 410}" height="56" rx="28" fill="${badgeBg}"/>
    <text x="96" y="1252" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="23" font-weight="800" fill="${badgeInk}" letter-spacing="1.5">${escapeXml(slide.badge)}</text>

    <!-- Big Punchy 1-Advantage Headline -->
    <text x="64" y="1365" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="84" font-weight="900" fill="#FFFFFF">${escapeXml(slide.headlineLine1)}</text>
    <text x="64" y="1462" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="84" font-weight="900" fill="${accentLine}">${escapeXml(slide.headlineLine2)}</text>

    <!-- Accent Divider -->
    <rect x="64" y="1498" width="140" height="7" rx="4" fill="${accentLine}"/>

    <!-- Supporting Proof Line -->
    ${subLines
      .map(
        (line, idx) =>
          `<text x="64" y="${1558 + idx * 46}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="34" font-weight="500" fill="#E2E8F0">${escapeXml(line)}</text>`
      )
      .join('\n    ')}

    <!-- Bottom WhatsApp CTA Card -->
    <rect x="64" y="1675" width="952" height="148" rx="26" fill="#095388" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="2"/>
    <text x="104" y="1735" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="26" font-weight="700" fill="#BAE6FD" letter-spacing="0.8">FREE INSTANT PDF QUOTE ON WHATSAPP</text>
    <text x="104" y="1788" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="40" font-weight="900" fill="#FFFFFF">+254 185 218 251   |   silaprecast.co.ke</text>
  </svg>`;

  const rendered = await sharp(imgPath)
    .rotate()
    .resize(1080, 1920, { fit: 'cover', position: 'centre' })
    .composite([{ input: Buffer.from(svgOverlay), top: 0, left: 0 }])
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();

  return rendered;
}

/**
 * Renders a crisp 1080x1350 (4:5 portrait) branded Feed Post JPEG matching the Story design
 * (optimized for both Facebook Page Feed and Instagram Grid — IG rejects 9:16 on Feed).
 */
export async function renderFeedPostImageBuffer(slide: DailyStorySlide): Promise<Buffer> {
  const sharp = (await import('sharp')).default;
  const imgPath = path.join(process.cwd(), 'public', slide.imageRelPath);
  if (!existsSync(imgPath)) {
    throw new Error(`Feed post photo not found at ${imgPath}`);
  }

  const isTBeam = slide.product === 'tbeam';
  const badgeBg = isTBeam ? '#F59E0B' : '#0EA5E9';
  const badgeInk = isTBeam ? '#0F172A' : '#FFFFFF';
  const accentLine = isTBeam ? '#F59E0B' : '#38BDF8';
  const subLines = wrapLines(slide.subline, 42);

  const svgOverlay = `
  <svg width="1080" height="1350" viewBox="0 0 1080 1350" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="topScrimF" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#07111E" stop-opacity="0.86"/>
        <stop offset="65%" stop-color="#07111E" stop-opacity="0.30"/>
        <stop offset="100%" stop-color="#07111E" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="botScrimF" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#07111E" stop-opacity="0"/>
        <stop offset="30%" stop-color="#07111E" stop-opacity="0.72"/>
        <stop offset="68%" stop-color="#07111E" stop-opacity="0.94"/>
        <stop offset="100%" stop-color="#07111E" stop-opacity="0.98"/>
      </linearGradient>
    </defs>

    <rect x="0" y="0" width="1080" height="260" fill="url(#topScrimF)"/>
    <rect x="0" y="650" width="1080" height="700" fill="url(#botScrimF)"/>

    <!-- Top Brand Bar -->
    <rect x="56" y="44" width="968" height="86" rx="18" fill="#0F172A" fill-opacity="0.82" stroke="#FFFFFF" stroke-opacity="0.18" stroke-width="2"/>
    <rect x="78" y="66" width="10" height="42" rx="5" fill="${accentLine}"/>
    <text x="106" y="92" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="28" font-weight="800" fill="#FFFFFF" letter-spacing="1.4">SILAPRECAST &amp; ECOSLABS</text>
    <text x="106" y="117" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="17" font-weight="600" fill="#CBD5E1" letter-spacing="1">RUIRU FACTORY DIRECT  |  NATIONWIDE KENYA</text>

    <!-- Product Advantage Badge -->
    <rect x="56" y="768" width="${isTBeam ? 360 : 395}" height="52" rx="26" fill="${badgeBg}"/>
    <text x="86" y="802" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="22" font-weight="800" fill="${badgeInk}" letter-spacing="1.4">${escapeXml(slide.badge)}</text>

    <!-- Big Punchy 1-Advantage Headline -->
    <text x="56" y="902" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="74" font-weight="900" fill="#FFFFFF">${escapeXml(slide.headlineLine1)}</text>
    <text x="56" y="986" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="74" font-weight="900" fill="${accentLine}">${escapeXml(slide.headlineLine2)}</text>

    <!-- Accent Divider -->
    <rect x="56" y="1018" width="130" height="6" rx="3" fill="${accentLine}"/>

    <!-- Supporting Proof Line -->
    ${subLines
      .map(
        (line, idx) =>
          `<text x="56" y="${1070 + idx * 42}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="31" font-weight="500" fill="#E2E8F0">${escapeXml(line)}</text>`
      )
      .join('\n    ')}

    <!-- Bottom WhatsApp CTA Card -->
    <rect x="56" y="1174" width="968" height="128" rx="22" fill="#095388" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="2"/>
    <text x="92" y="1226" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="24" font-weight="700" fill="#BAE6FD" letter-spacing="0.8">FREE INSTANT PDF QUOTE ON WHATSAPP</text>
    <text x="92" y="1274" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="38" font-weight="900" fill="#FFFFFF">+254 185 218 251   |   silaprecast.co.ke</text>
  </svg>`;

  const rendered = await sharp(imgPath)
    .rotate()
    .resize(1080, 1350, { fit: 'cover', position: 'centre' })
    .composite([{ input: Buffer.from(svgOverlay), top: 0, left: 0 }])
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();

  return rendered;
}

export function composeMinimalFeedCaption(slide: DailyStorySlide): string {
  const headline = `${slide.headlineLine1} ${slide.headlineLine2}`.replace(/\s+/g, ' ').trim();
  const productTag = slide.product === 'tbeam' ? '#TBeamsKenya' : '#FlatBeamsKenya';
  return (
    `${headline}.\n` +
    `WhatsApp +254 185 218 251 for a free quote | Ruiru Factory Direct.\n\n` +
    `#SilaPrecast #EcoSlabs #BuildInKenya ${productTag}`
  );
}

async function waitForIgMedia(containerId: string, token: string): Promise<void> {
  for (let i = 0; i < 15; i++) {
    const url = new URL(`${GRAPH_BASE}/${containerId}`);
    url.searchParams.set('fields', 'status_code,status');
    url.searchParams.set('access_token', token);
    const res = await fetch(url.toString());
    const data = await res.json().catch(() => ({}));
    if (data?.status_code === 'FINISHED') return;
    if (data?.status_code === 'ERROR' || data?.status_code === 'EXPIRED') {
      throw new Error(`Instagram Story container error: ${JSON.stringify(data)}`);
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
}

export interface DailyStoryPublishResult {
  ok: boolean;
  skipped?: boolean;
  skipReason?: string;
  dateKey: string;
  slideIndex: number;
  slide: DailyStorySlide;
  hostedImageUrl?: string;
  hostedFeedImageUrl?: string;
  facebookStory?: { ok: boolean; photoId?: string; postId?: string; error?: string };
  instagramStory?: { ok: boolean; mediaId?: string; error?: string };
  facebookFeedPost?: { ok: boolean; photoId?: string; postId?: string; error?: string };
  instagramFeedPost?: { ok: boolean; mediaId?: string; error?: string };
  whatsappToSimon?: { ok: boolean; messageId?: string; error?: string };
  xPost?: DailyXPublishResult;
  tiktokPost?: DailyTikTokPublishResult;
  quoteFollowUps?: AutoFollowUpRunResult;
  metaComments?: MetaCommentsScanResult;
}

function getNairobiDateKey(): string {
  // YYYY-MM-DD in Africa/Nairobi (EAT +03:00)
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
}

export async function publishDailyStory(options?: {
  force?: boolean;
  slideIndex?: number;
  sendToSimonWhatsApp?: boolean;
  feedOnly?: boolean;
}): Promise<DailyStoryPublishResult> {
  const dateKey = getNairobiDateKey();
  const db = getServerDb();
  const stateRef = doc(db, 'settings', 'daily_story_state');
  const stateSnap = await getDoc(stateRef).catch(() => null);
  const state = stateSnap?.exists() ? (stateSnap.data() as any) : {};

  if (!options?.force && state.lastPostedDate === dateKey) {
    const lastIdx = Number(state.lastIndex ?? 0) % DAILY_STORY_SLIDES.length;
    return {
      ok: true,
      skipped: true,
      skipReason: `Already posted today's Story (${dateKey}). Pass force=true to post another.`,
      dateKey,
      slideIndex: lastIdx,
      slide: DAILY_STORY_SLIDES[lastIdx],
    };
  }

  const nextIndex =
    options?.slideIndex !== undefined
      ? ((options.slideIndex % DAILY_STORY_SLIDES.length) + DAILY_STORY_SLIDES.length) %
        DAILY_STORY_SLIDES.length
      : options?.feedOnly && state.lastIndex !== undefined
      ? Number(state.lastIndex) % DAILY_STORY_SLIDES.length
      : state.lastIndex !== undefined
      ? (Number(state.lastIndex) + 1) % DAILY_STORY_SLIDES.length
      : 0;

  const slide = DAILY_STORY_SLIDES[nextIndex];
  const token = getMetaAccessToken();
  if (!token) {
    throw new Error('META_ACCESS_TOKEN is not configured.');
  }

  const config = await getLiveMetaConfig();
  const { pageToken, igId } = await resolvePageAccessToken(config.pageId, token);
  const instagramAccountId = igId || config.instagramAccountId;

  // 1. Render 1080x1920 branded Story JPEG (unless feedOnly=true)
  let hostedImageUrl: string | undefined;
  const facebookStory: DailyStoryPublishResult['facebookStory'] = { ok: false };
  const instagramStory: DailyStoryPublishResult['instagramStory'] = { ok: false };

  if (!options?.feedOnly) {
    const storyBuffer = await renderStoryImageBuffer(slide);

    // 2. Upload unpublished photo directly to Facebook Page (gives us photo_id AND public fbcdn URL!)
    const form = new FormData();
    form.append('access_token', pageToken);
    form.append('published', 'false');
    form.append(
      'source',
      new Blob([new Uint8Array(storyBuffer)], { type: 'image/jpeg' }),
      `silaprecast-story-${dateKey}-${slide.id}.jpg`
    );

    const uploadRes = await fetch(`${GRAPH_BASE}/${config.pageId}/photos`, {
      method: 'POST',
      body: form,
    });
    const uploadData = await uploadRes.json().catch(() => ({}));
    if (!uploadRes.ok || uploadData?.error || !uploadData?.id) {
      throw new Error(
        `Failed to upload Story photo to Facebook: ${uploadData?.error?.message || uploadRes.status}`
      );
    }
    const photoId = String(uploadData.id);
    facebookStory.photoId = photoId;

    // Fetch highest-resolution public HTTPS URL hosted on Meta CDN
    const photoInfoUrl = new URL(`${GRAPH_BASE}/${photoId}`);
    photoInfoUrl.searchParams.set('fields', 'images');
    photoInfoUrl.searchParams.set('access_token', pageToken);
    const photoInfoRes = await fetch(photoInfoUrl.toString());
    const photoInfoData = await photoInfoRes.json().catch(() => ({}));
    hostedImageUrl = photoInfoData?.images?.[0]?.source;

    // 3. Publish Facebook Page Story
    try {
      const fbBody = new URLSearchParams({
        access_token: pageToken,
        photo_id: photoId,
      });
      const fbRes = await fetch(`${GRAPH_BASE}/${config.pageId}/photo_stories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: fbBody.toString(),
      });
      const fbData = await fbRes.json().catch(() => ({}));
      if (fbRes.ok && !fbData?.error) {
        facebookStory.ok = true;
        facebookStory.postId = String(fbData.post_id || fbData.id || photoId);
      } else {
        facebookStory.error = fbData?.error?.message || `FB Story HTTP ${fbRes.status}`;
      }
    } catch (err: any) {
      facebookStory.error = err?.message || 'FB Story error';
    }

    // 4. Publish Instagram Story (media_type=STORIES)
    if (instagramAccountId && hostedImageUrl) {
      try {
        const createBody = new URLSearchParams({
          access_token: token,
          image_url: hostedImageUrl,
          media_type: 'STORIES',
        });
        const createRes = await fetch(`${GRAPH_BASE}/${instagramAccountId}/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: createBody.toString(),
        });
        const createData = await createRes.json().catch(() => ({}));
        if (!createRes.ok || createData?.error || !createData?.id) {
          throw new Error(createData?.error?.message || `IG Story create HTTP ${createRes.status}`);
        }
        const containerId = String(createData.id);
        await waitForIgMedia(containerId, token);

        const pubBody = new URLSearchParams({
          access_token: token,
          creation_id: containerId,
        });
        const pubRes = await fetch(`${GRAPH_BASE}/${instagramAccountId}/media_publish`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: pubBody.toString(),
        });
        const pubData = await pubRes.json().catch(() => ({}));
        if (pubRes.ok && !pubData?.error && pubData?.id) {
          instagramStory.ok = true;
          instagramStory.mediaId = String(pubData.id);
        } else {
          instagramStory.error = pubData?.error?.message || `IG Story publish HTTP ${pubRes.status}`;
        }
      } catch (err: any) {
        instagramStory.error = err?.message || 'IG Story error';
      }
    } else {
      instagramStory.error = !instagramAccountId
        ? 'No Instagram account connected'
        : 'No hosted image URL returned';
    }
  }

  // 4a. Publish Permanent 4:5 Feed Posts (matching Story graphic + minimal caption) to Facebook Page & Instagram Grid!
  const facebookFeedPost: DailyStoryPublishResult['facebookFeedPost'] = { ok: false };
  const instagramFeedPost: DailyStoryPublishResult['instagramFeedPost'] = { ok: false };
  let hostedFeedImageUrl: string | undefined;

  try {
    const feedBuffer = await renderFeedPostImageBuffer(slide);
    const minimalCaption = composeMinimalFeedCaption(slide);

    const feedForm = new FormData();
    feedForm.append('access_token', pageToken);
    feedForm.append('published', 'true');
    feedForm.append('caption', minimalCaption);
    feedForm.append(
      'source',
      new Blob([new Uint8Array(feedBuffer)], { type: 'image/jpeg' }),
      `silaprecast-post-${dateKey}-${slide.id}.jpg`
    );

    const fbFeedRes = await fetch(`${GRAPH_BASE}/${config.pageId}/photos`, {
      method: 'POST',
      body: feedForm,
    });
    const fbFeedData = await fbFeedRes.json().catch(() => ({}));
    if (fbFeedRes.ok && !fbFeedData?.error && fbFeedData?.id) {
      const feedPhotoId = String(fbFeedData.id);
      facebookFeedPost.ok = true;
      facebookFeedPost.photoId = feedPhotoId;
      facebookFeedPost.postId = String(fbFeedData.post_id || feedPhotoId);

      // Grab Meta CDN HTTPS URL of the 4:5 image for Instagram Grid post
      const fInfoUrl = new URL(`${GRAPH_BASE}/${feedPhotoId}`);
      fInfoUrl.searchParams.set('fields', 'images');
      fInfoUrl.searchParams.set('access_token', pageToken);
      const fInfoRes = await fetch(fInfoUrl.toString());
      const fInfoData = await fInfoRes.json().catch(() => ({}));
      hostedFeedImageUrl = fInfoData?.images?.[0]?.source;

      if (instagramAccountId && hostedFeedImageUrl) {
        try {
          const igFeedCreate = new URLSearchParams({
            access_token: token,
            image_url: hostedFeedImageUrl,
            caption: minimalCaption,
          });
          const igCRes = await fetch(`${GRAPH_BASE}/${instagramAccountId}/media`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: igFeedCreate.toString(),
          });
          const igCData = await igCRes.json().catch(() => ({}));
          if (!igCRes.ok || igCData?.error || !igCData?.id) {
            throw new Error(igCData?.error?.message || `IG Feed create HTTP ${igCRes.status}`);
          }
          const igContainerId = String(igCData.id);
          await waitForIgMedia(igContainerId, token);

          const igPubBody = new URLSearchParams({
            access_token: token,
            creation_id: igContainerId,
          });
          const igPRes = await fetch(`${GRAPH_BASE}/${instagramAccountId}/media_publish`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: igPubBody.toString(),
          });
          const igPData = await igPRes.json().catch(() => ({}));
          if (igPRes.ok && !igPData?.error && igPData?.id) {
            instagramFeedPost.ok = true;
            instagramFeedPost.mediaId = String(igPData.id);
          } else {
            instagramFeedPost.error = igPData?.error?.message || `IG Feed publish HTTP ${igPRes.status}`;
          }
        } catch (igErr: any) {
          instagramFeedPost.error = igErr?.message || 'IG Feed post error';
        }
      }
    } else {
      facebookFeedPost.error = fbFeedData?.error?.message || `FB Feed HTTP ${fbFeedRes.status}`;
    }
  } catch (feedErr: any) {
    facebookFeedPost.error = feedErr?.message || 'Feed post render/upload error';
  }

  // 4b. Publish Daily Tweet to X (Twitter) with safe Kenya trending hashtags & real site photo
  let xPost: DailyXPublishResult | undefined;
  try {
    xPost = await publishDailyXPost(slide, { force: options?.force });
  } catch (err: any) {
    xPost = { ok: false, error: err?.message || 'X daily post error' };
  }

  // 4c. Send Daily 2-Slide Branded Photo Carousel Draft to TikTok App Inbox (MEDIA_UPLOAD)
  let tiktokPost: DailyTikTokPublishResult | undefined;
  try {
    tiktokPost = await publishDailyTikTokPost(slide, { force: options?.force });
  } catch (err: any) {
    tiktokPost = { ok: false, error: err?.message || 'TikTok daily draft error' };
  }

  // 4d. Automatically follow up on unclosed quoted slab leads strictly inside their FREE 24h/72h window ($0)
  let quoteFollowUps: AutoFollowUpRunResult | undefined;
  try {
    quoteFollowUps = await runAutoQuoteFollowUps({ minHoursSinceLastReply: 14, maxSend: 10 });
  } catch {
    // non-fatal
  }

  // 4e. Safety-net sweep of any unanswered Facebook/Instagram Ad comments
  let metaComments: MetaCommentsScanResult | undefined;
  try {
    metaComments = await scanAndReplyMetaComments({ dryRun: false, maxReplies: 15 });
  } catch {
    // non-fatal
  }

  // 5. Send the exact ready-made 9:16 Story graphic to Simon (0741557960) for 1-tap WhatsApp Status!
  const whatsappToSimon: DailyStoryPublishResult['whatsappToSimon'] = { ok: false };
  if (options?.sendToSimonWhatsApp !== false && SIMON_WHATSAPP_PHONE && hostedImageUrl) {
    try {
      const statusSummary = [
        facebookStory.ok ? 'FB Story LIVE' : null,
        instagramStory.ok ? 'IG Story LIVE' : null,
        facebookFeedPost.ok ? 'FB Post LIVE' : null,
        instagramFeedPost.ok ? 'IG Post LIVE' : null,
        xPost?.ok && !xPost?.skipped ? 'X Tweet LIVE' : null,
        tiktokPost?.ok && !tiktokPost?.skipped ? 'TikTok Draft READY' : null,
      ]
        .filter(Boolean)
        .join(' · ');
      const waRes = await sendOutboundWhatsAppImage({
        toPhone: SIMON_WHATSAPP_PHONE,
        imageUrl: hostedImageUrl,
        caption: `SilaPrecast Daily Story (${statusSummary}) — "${slide.headlineLine1} ${slide.headlineLine2}". Tap Forward -> My Status to share on WhatsApp Status!`,
      });
      whatsappToSimon.ok = waRes.ok;
      whatsappToSimon.messageId = waRes.messageId;
      whatsappToSimon.error = waRes.error;
    } catch (err: any) {
      whatsappToSimon.error = err?.message || 'WhatsApp forward error';
    }
  }

  // 6. Save rotation state in Firestore so every day gets the next fresh photo automatically
  const prevHistory = Array.isArray(state.history) ? state.history.slice(-20) : [];
  await setDoc(
    stateRef,
    {
      lastPostedDate: dateKey,
      lastIndex: nextIndex,
      lastSlideId: slide.id,
      lastPostedAtIso: new Date().toISOString(),
      history: [
        ...prevHistory,
        {
          dateKey,
          slideIndex: nextIndex,
          slideId: slide.id,
          fbOk: facebookStory.ok,
          igOk: instagramStory.ok,
          fbFeedOk: facebookFeedPost.ok,
          igFeedOk: instagramFeedPost.ok,
          waOk: whatsappToSimon.ok,
          xOk: Boolean(xPost?.ok),
          tiktokOk: Boolean(tiktokPost?.ok),
        },
      ],
    },
    { merge: true }
  ).catch(() => {});

  return {
    ok: facebookStory.ok || instagramStory.ok || facebookFeedPost.ok || instagramFeedPost.ok,
    dateKey,
    slideIndex: nextIndex,
    slide,
    hostedImageUrl,
    hostedFeedImageUrl,
    facebookStory,
    instagramStory,
    facebookFeedPost,
    instagramFeedPost,
    whatsappToSimon,
    xPost,
    tiktokPost,
    quoteFollowUps,
    metaComments,
  };
}
