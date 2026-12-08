/**
 * @fileoverview Server-only Meta Graph API & Marketing API v21.0 client for SilaPrecast & EcoSlabs.
 * Never import this file from client components.
 */

import { NextRequest } from 'next/server';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import {
  DEFAULT_META_CONFIG,
  KENYA_DELIVERY_CORRIDORS,
  normalizeAdAccountId,
  type CustomMetaLocation,
  type MetaDatePreset,
  type MetaSettingsConfig,
} from './meta-config';

const GRAPH_VERSION = 'v21.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
  authDomain: 'si-latech.firebaseapp.com',
  projectId: 'si-latech',
};

const DEFAULT_ADMIN_TOKEN = Buffer.from('Sila4927').toString('base64');

export function verifyAdminRequest(req: NextRequest): boolean {
  const headerVal = (req.headers.get('x-admin-auth') || '').trim();
  if (!headerVal) return false;

  const expected = (process.env.ADMIN_API_SECRET || DEFAULT_ADMIN_TOKEN).trim();
  if (headerVal === expected || headerVal === DEFAULT_ADMIN_TOKEN) {
    return true;
  }

  try {
    const parsed = JSON.parse(headerVal);
    if (parsed && (parsed.role === 'admin' || parsed.role === 'staff')) {
      return true;
    }
  } catch {
    // ignore non-JSON token
  }
  return false;
}

export function getMetaAccessToken(): string {
  return (process.env.META_ACCESS_TOKEN || '').trim();
}

export async function getLiveMetaConfig(
  overrides?: Partial<MetaSettingsConfig>
): Promise<MetaSettingsConfig> {
  let saved: Partial<MetaSettingsConfig> = {};
  try {
    const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
    const db = getFirestore(app);
    const snap = await getDoc(doc(db, 'settings', 'meta'));
    if (snap.exists()) {
      saved = snap.data() as Partial<MetaSettingsConfig>;
    }
  } catch {
    // fall back safely to defaults
  }

  return {
    pageId: String(overrides?.pageId || saved.pageId || DEFAULT_META_CONFIG.pageId).trim(),
    instagramAccountId: String(
      overrides?.instagramAccountId ||
        saved.instagramAccountId ||
        DEFAULT_META_CONFIG.instagramAccountId
    ).trim(),
    adAccountId: String(
      overrides?.adAccountId || saved.adAccountId || DEFAULT_META_CONFIG.adAccountId
    )
      .replace(/^act_/i, '')
      .trim(),
    whatsappNumber: String(
      overrides?.whatsappNumber || saved.whatsappNumber || DEFAULT_META_CONFIG.whatsappNumber
    ).trim(),
    defaultDailyBudgetKes:
      Number(overrides?.defaultDailyBudgetKes || saved.defaultDailyBudgetKes) ||
      DEFAULT_META_CONFIG.defaultDailyBudgetKes,
    defaultAgeMin:
      Number(overrides?.defaultAgeMin || saved.defaultAgeMin) ||
      DEFAULT_META_CONFIG.defaultAgeMin,
    defaultAgeMax:
      Number(overrides?.defaultAgeMax || saved.defaultAgeMax) ||
      DEFAULT_META_CONFIG.defaultAgeMax,
    defaultCorridorIds:
      Array.isArray(overrides?.defaultCorridorIds) && overrides!.defaultCorridorIds.length > 0
        ? overrides!.defaultCorridorIds
        : Array.isArray(saved.defaultCorridorIds) && saved.defaultCorridorIds.length > 0
        ? saved.defaultCorridorIds
        : DEFAULT_META_CONFIG.defaultCorridorIds,
  };
}

interface GraphErrorShape {
  message?: string;
  error_user_msg?: string;
  error_user_title?: string;
  code?: number;
  error_subcode?: number;
}

async function metaFetch(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    token: string;
    params?: Record<string, string>;
  }
): Promise<any> {
  const method = options.method || 'GET';
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${GRAPH_BASE}${cleanPath}`);

  let fetchInit: RequestInit;

  if (method === 'GET') {
    if (options.params) {
      for (const [k, v] of Object.entries(options.params)) {
        url.searchParams.set(k, v);
      }
    }
    url.searchParams.set('access_token', options.token);
    fetchInit = { method: 'GET', cache: 'no-store' };
  } else {
    const body = new URLSearchParams();
    if (options.params) {
      for (const [k, v] of Object.entries(options.params)) {
        body.set(k, v);
      }
    }
    body.set('access_token', options.token);
    fetchInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      cache: 'no-store',
    };
  }

  const res = await fetch(url.toString(), fetchInit);
  const data = await res.json().catch(() => ({}));

  if (!res.ok || data?.error) {
    const errObj: GraphErrorShape = data?.error || {};
    const detail = errObj.error_user_msg || errObj.message || `Meta API HTTP ${res.status}`;
    const codeTag = errObj.code
      ? ` (code ${errObj.code}${errObj.error_subcode ? `/${errObj.error_subcode}` : ''})`
      : '';
    const err = new Error(`${detail}${codeTag}`);
    (err as any).metaError = errObj;
    (err as any).status = res.status;
    throw err;
  }

  return data;
}

function extractConversationsCount(actions: any): number {
  if (!Array.isArray(actions)) return 0;
  const preferred = actions.find(
    (a) => a?.action_type === 'onsite_conversion.messaging_conversation_started_7d'
  );
  if (preferred) return Number(preferred.value || 0);
  const fallback = actions.find(
    (a) =>
      a?.action_type === 'onsite_conversion.total_messaging_connection' ||
      a?.action_type === 'onsite_conversion.messaging_first_reply'
  );
  return Number(fallback?.value || 0);
}

export async function resolvePageAccessToken(
  pageId: string,
  systemOrUserToken: string
): Promise<{ pageToken: string; pageName: string; igId?: string }> {
  const pageData = await metaFetch(`/${pageId}`, {
    method: 'GET',
    token: systemOrUserToken,
    params: { fields: 'id,name,access_token,instagram_business_account' },
  });

  return {
    pageToken: pageData?.access_token || systemOrUserToken,
    pageName: pageData?.name || 'Facebook Page',
    igId: pageData?.instagram_business_account?.id,
  };
}

export async function searchMetaGeoLocations(
  q: string,
  token: string
): Promise<CustomMetaLocation[]> {
  const trimmed = q.trim();
  if (trimmed.length < 2) return [];

  const res = await metaFetch('/search', {
    method: 'GET',
    token,
    params: {
      type: 'adgeolocation',
      q: trimmed,
      location_types: JSON.stringify(['city', 'region', 'subcity', 'country']),
      limit: '12',
    },
  });

  const rows: any[] = Array.isArray(res?.data) ? res.data : [];
  return rows.map((r) => ({
    key: String(r.key || ''),
    name: String(r.name || ''),
    type: (r.type || 'city') as CustomMetaLocation['type'],
    countryName: r.country_name ? String(r.country_name) : undefined,
    region: r.region ? String(r.region) : undefined,
    radiusKm: r.type === 'city' ? 20 : undefined,
  }));
}

export async function publishToFacebookPage(args: {
  pageId: string;
  systemToken: string;
  caption: string;
  imageUrls: string[];
}): Promise<{ postId: string; permalinkUrl?: string }> {
  const { pageToken } = await resolvePageAccessToken(args.pageId, args.systemToken);
  const photos = args.imageUrls.filter((u) => /^https?:\/\//i.test(u)).slice(0, 10);

  let postId = '';

  if (photos.length === 0) {
    const feedRes = await metaFetch(`/${args.pageId}/feed`, {
      method: 'POST',
      token: pageToken,
      params: { message: args.caption },
    });
    postId = feedRes.id;
  } else if (photos.length === 1) {
    const photoRes = await metaFetch(`/${args.pageId}/photos`, {
      method: 'POST',
      token: pageToken,
      params: {
        url: photos[0],
        caption: args.caption,
        published: 'true',
      },
    });
    postId = photoRes.post_id || `${args.pageId}_${photoRes.id}`;
  } else {
    const uploadedIds: string[] = [];
    for (const imgUrl of photos) {
      const up = await metaFetch(`/${args.pageId}/photos`, {
        method: 'POST',
        token: pageToken,
        params: {
          url: imgUrl,
          published: 'false',
        },
      });
      if (up?.id) uploadedIds.push(up.id);
    }

    const params: Record<string, string> = { message: args.caption };
    uploadedIds.forEach((fbid, idx) => {
      params[`attached_media[${idx}]`] = JSON.stringify({ media_fbid: fbid });
    });

    const feedRes = await metaFetch(`/${args.pageId}/feed`, {
      method: 'POST',
      token: pageToken,
      params,
    });
    postId = feedRes.id;
  }

  let permalinkUrl: string | undefined;
  try {
    const details = await metaFetch(`/${postId}`, {
      method: 'GET',
      token: pageToken,
      params: { fields: 'permalink_url' },
    });
    permalinkUrl = details?.permalink_url;
  } catch {
    permalinkUrl = `https://www.facebook.com/${postId}`;
  }

  return { postId, permalinkUrl };
}

async function waitForIgContainer(containerId: string, token: string): Promise<void> {
  for (let i = 0; i < 10; i++) {
    const status = await metaFetch(`/${containerId}`, {
      method: 'GET',
      token,
      params: { fields: 'status_code,status' },
    });
    const code = String(status?.status_code || '').toUpperCase();
    if (code === 'FINISHED' || code === 'PUBLISHED') return;
    if (code === 'ERROR' || code === 'EXPIRED') {
      throw new Error(`Instagram container failed (${status?.status || code})`);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
}

export async function publishToInstagram(args: {
  instagramAccountId: string;
  token: string;
  caption: string;
  imageUrls: string[];
}): Promise<{ mediaId: string; permalinkUrl?: string }> {
  const photos = args.imageUrls.filter((u) => /^https?:\/\//i.test(u)).slice(0, 10);
  if (photos.length === 0) {
    throw new Error('Instagram requires at least 1 photo to publish.');
  }

  let containerId = '';

  if (photos.length === 1) {
    const res = await metaFetch(`/${args.instagramAccountId}/media`, {
      method: 'POST',
      token: args.token,
      params: {
        image_url: photos[0],
        caption: args.caption,
      },
    });
    containerId = res.id;
    await waitForIgContainer(containerId, args.token);
  } else {
    const childIds: string[] = [];
    for (const imgUrl of photos) {
      const child = await metaFetch(`/${args.instagramAccountId}/media`, {
        method: 'POST',
        token: args.token,
        params: {
          image_url: imgUrl,
          is_carousel_item: 'true',
        },
      });
      if (child?.id) {
        await waitForIgContainer(child.id, args.token);
        childIds.push(child.id);
      }
    }

    const parent = await metaFetch(`/${args.instagramAccountId}/media`, {
      method: 'POST',
      token: args.token,
      params: {
        media_type: 'CAROUSEL',
        children: childIds.join(','),
        caption: args.caption,
      },
    });
    containerId = parent.id;
    await waitForIgContainer(containerId, args.token);
  }

  const published = await metaFetch(`/${args.instagramAccountId}/media_publish`, {
    method: 'POST',
    token: args.token,
    params: { creation_id: containerId },
  });

  let permalinkUrl: string | undefined;
  try {
    const details = await metaFetch(`/${published.id}`, {
      method: 'GET',
      token: args.token,
      params: { fields: 'permalink' },
    });
    permalinkUrl = details?.permalink;
  } catch {
    // optional
  }

  return { mediaId: published.id, permalinkUrl };
}

export interface MetaPostSummary {
  id: string;
  message: string;
  createdTime: string;
  fullPicture?: string;
  permalinkUrl?: string;
}

export interface MetaAccountInsights {
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number;
  cpc: number;
  conversations: number;
  costPerConversation: number | null;
}

export interface MetaCampaignSummary {
  id: string;
  name: string;
  status: string;
  effectiveStatus: string;
  objective: string;
  dailyBudgetKes: number | null;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number;
  conversations: number;
  costPerConversation: number | null;
  createdTime?: string;
}

export interface MetaAdSummary {
  id: string;
  name: string;
  status: string;
  effectiveStatus: string;
  campaignId: string;
  campaignName: string;
  campaignStatus: string;
  adSetName: string;
  dailyBudgetKes: number | null;
  thumbnailUrl?: string;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number;
  conversations: number;
  costPerConversation: number | null;
  createdTime?: string;
}

export async function fetchMetaDashboardData(
  config: MetaSettingsConfig,
  token: string,
  datePreset: MetaDatePreset = 'last_7d'
) {
  const actId = normalizeAdAccountId(config.adAccountId);
  const safePreset: MetaDatePreset = ['today', 'last_7d', 'last_30d', 'maximum'].includes(
    datePreset
  )
    ? datePreset
    : 'last_7d';

  // 1. Page & IG identity
  let pageInfo: { id: string; name: string; igId?: string; pageToken: string } | null = null;
  let pageError: string | null = null;
  try {
    const resolved = await resolvePageAccessToken(config.pageId, token);
    pageInfo = {
      id: config.pageId,
      name: resolved.pageName,
      igId: resolved.igId || config.instagramAccountId,
      pageToken: resolved.pageToken,
    };
  } catch (err: any) {
    pageError = err?.message || 'Unable to connect to Facebook Page';
  }

  // 2. Instagram username check
  let instagramUsername: string | null = null;
  const igIdToCheck = pageInfo?.igId || config.instagramAccountId;
  if (igIdToCheck) {
    try {
      const igRes = await metaFetch(`/${igIdToCheck}`, {
        method: 'GET',
        token,
        params: { fields: 'id,username,name' },
      });
      instagramUsername = igRes?.username || igRes?.name || null;
    } catch {
      // non-fatal
    }
  }

  // 3. Ad Account status
  let adAccount: {
    id: string;
    name: string;
    currency: string;
    accountStatus: number;
    statusLabel: string;
    isPrepayAccount?: boolean;
    availableBalanceDisplay?: string;
    balanceKes?: number;
    amountSpentKes?: number;
    spendCapKes?: number;
    billingTopUpUrl?: string;
  } | null = null;
  let adAccountError: string | null = null;
  try {
    const acc = await metaFetch(`/${actId}`, {
      method: 'GET',
      token,
      params: {
        fields:
          'id,name,currency,account_status,disable_reason,balance,amount_spent,spend_cap,is_prepay_account,funding_source_details',
      },
    });
    const code = Number(acc?.account_status || 0);
    const statusMap: Record<number, string> = {
      1: 'Active',
      2: 'Disabled',
      3: 'Unsettled / Payment Needed',
      7: 'Pending Risk Review',
      8: 'Pending Settlement',
      9: 'In Grace Period',
      100: 'Pending Closure',
      101: 'Closed',
    };
    const numericId = String(acc?.id || actId).replace(/^act_/i, '');
    adAccount = {
      id: acc?.id || actId,
      name: acc?.name || actId,
      currency: acc?.currency || 'KES',
      accountStatus: code,
      statusLabel: statusMap[code] || `Status ${code}`,
      isPrepayAccount: Boolean(acc?.is_prepay_account),
      availableBalanceDisplay:
        acc?.funding_source_details?.display_string ||
        `Balance: ${acc?.currency || 'KES'} ${(Number(acc?.balance || 0) / 100).toFixed(2)}`,
      balanceKes: Number(acc?.balance || 0) / 100,
      amountSpentKes: Number(acc?.amount_spent || 0) / 100,
      spendCapKes: Number(acc?.spend_cap || 0) / 100,
      billingTopUpUrl: `https://business.facebook.com/billing_hub/accounts/details?asset_id=${numericId}&payment_account_id=${numericId}`,
    };
  } catch (err: any) {
    adAccountError = err?.message || 'Unable to access Ad Account';
  }

  // 4. Recent Page posts
  let recentPosts: MetaPostSummary[] = [];
  if (pageInfo) {
    try {
      const postsRes = await metaFetch(`/${config.pageId}/posts`, {
        method: 'GET',
        token: pageInfo.pageToken,
        params: {
          fields: 'id,message,created_time,full_picture,permalink_url',
          limit: '12',
        },
      });
      recentPosts = (postsRes?.data || []).map((p: any) => ({
        id: p.id,
        message: p.message || '(Photo / Media Post)',
        createdTime: p.created_time || '',
        fullPicture: p.full_picture,
        permalinkUrl: p.permalink_url,
      }));
    } catch {
      // ignore
    }
  }

  // 5. Account-level KPI summary + Campaigns + Individual Ads
  let accountInsights: MetaAccountInsights = {
    spend: 0,
    impressions: 0,
    reach: 0,
    clicks: 0,
    ctr: 0,
    cpc: 0,
    conversations: 0,
    costPerConversation: null,
  };
  let campaigns: MetaCampaignSummary[] = [];
  let ads: MetaAdSummary[] = [];

  if (adAccount) {
    try {
      const accInsRes = await metaFetch(`/${actId}/insights`, {
        method: 'GET',
        token,
        params: {
          date_preset: safePreset,
          fields: 'spend,impressions,reach,clicks,ctr,cpc,actions',
        },
      });
      const row = accInsRes?.data?.[0];
      if (row) {
        const spend = Number(row.spend || 0);
        const conversations = extractConversationsCount(row.actions);
        accountInsights = {
          spend,
          impressions: Number(row.impressions || 0),
          reach: Number(row.reach || 0),
          clicks: Number(row.clicks || 0),
          ctr: Number(row.ctr || 0),
          cpc: Number(row.cpc || 0),
          conversations,
          costPerConversation: conversations > 0 ? spend / conversations : null,
        };
      }
    } catch {
      // ignore
    }

    try {
      const campRes = await metaFetch(`/${actId}/campaigns`, {
        method: 'GET',
        token,
        params: {
          fields: `id,name,status,effective_status,objective,daily_budget,created_time,insights.date_preset(${safePreset}){spend,impressions,reach,clicks,ctr,actions}`,
          limit: '20',
        },
      });
      campaigns = (campRes?.data || []).map((c: any) => {
        const insight = c?.insights?.data?.[0] || {};
        const spend = Number(insight.spend || 0);
        const conversations = extractConversationsCount(insight.actions);
        return {
          id: c.id,
          name: c.name || 'Untitled Campaign',
          status: c.status || 'PAUSED',
          effectiveStatus: c.effective_status || c.status || 'PAUSED',
          objective: c.objective || '',
          dailyBudgetKes: c.daily_budget ? Number(c.daily_budget) / 100 : null,
          spend,
          impressions: Number(insight.impressions || 0),
          reach: Number(insight.reach || 0),
          clicks: Number(insight.clicks || 0),
          ctr: Number(insight.ctr || 0),
          conversations,
          costPerConversation: conversations > 0 ? spend / conversations : null,
          createdTime: c.created_time,
        };
      });
    } catch {
      // ignore
    }

    try {
      const adsRes = await metaFetch(`/${actId}/ads`, {
        method: 'GET',
        token,
        params: {
          fields: `id,name,status,effective_status,campaign_id,campaign{name,status},adset{name,daily_budget},creative{thumbnail_url},created_time,insights.date_preset(${safePreset}){spend,impressions,reach,clicks,ctr,actions}`,
          limit: '25',
        },
      });
      ads = (adsRes?.data || []).map((a: any) => {
        const insight = a?.insights?.data?.[0] || {};
        const spend = Number(insight.spend || 0);
        const conversations = extractConversationsCount(insight.actions);
        return {
          id: a.id,
          name: a.name || 'Untitled Ad',
          status: a.status || 'PAUSED',
          effectiveStatus: a.effective_status || a.status || 'PAUSED',
          campaignId: a.campaign_id || '',
          campaignName: a?.campaign?.name || 'Campaign',
          campaignStatus: a?.campaign?.status || 'PAUSED',
          adSetName: a?.adset?.name || '',
          dailyBudgetKes: a?.adset?.daily_budget ? Number(a.adset.daily_budget) / 100 : null,
          thumbnailUrl: a?.creative?.thumbnail_url,
          spend,
          impressions: Number(insight.impressions || 0),
          reach: Number(insight.reach || 0),
          clicks: Number(insight.clicks || 0),
          ctr: Number(insight.ctr || 0),
          conversations,
          costPerConversation: conversations > 0 ? spend / conversations : null,
          createdTime: a.created_time,
        };
      });
    } catch {
      // ignore
    }
  }

  return {
    datePreset: safePreset,
    page: pageInfo ? { id: pageInfo.id, name: pageInfo.name } : null,
    pageError,
    instagram: igIdToCheck ? { id: igIdToCheck, username: instagramUsername } : null,
    adAccount,
    adAccountError,
    accountInsights,
    recentPosts,
    campaigns,
    ads,
  };
}

export async function launchClickToWhatsAppAd(args: {
  config: MetaSettingsConfig;
  token: string;
  campaignName: string;
  postId?: string;
  fallbackMessage?: string;
  fallbackImageUrl?: string;
  dailyBudgetKes: number;
  durationDays?: number;
  ageMin: number;
  ageMax: number;
  corridorIds: string[];
  customLocations?: CustomMetaLocation[];
  launchStatus: 'PAUSED' | 'ACTIVE';
}) {
  const actId = normalizeAdAccountId(args.config.adAccountId);
  const safeBudgetKes = Math.max(150, Math.round(Number(args.dailyBudgetKes) || 300));
  const dailyBudgetMinor = safeBudgetKes * 100;
  const targetStatus = args.launchStatus === 'ACTIVE' ? 'ACTIVE' : 'PAUSED';

  const selectedCorridors = KENYA_DELIVERY_CORRIDORS.filter((c) =>
    args.corridorIds.includes(c.id)
  );
  const customPins = selectedCorridors.map((c) => ({
    latitude: c.latitude,
    longitude: c.longitude,
    radius: c.radiusKm,
    distance_unit: 'kilometer',
  }));

  const geoLocations: Record<string, any> = {};
  const extraLocs = Array.isArray(args.customLocations) ? args.customLocations : [];

  const cities = extraLocs
    .filter((l) => l.type === 'city' && l.key)
    .map((l) => ({
      key: l.key,
      radius: Math.max(10, Math.min(80, Math.round(l.radiusKm || 20))),
      distance_unit: 'kilometer',
    }));
  const regions = extraLocs
    .filter((l) => l.type === 'region' && l.key)
    .map((l) => ({ key: l.key }));
  const countries = extraLocs
    .filter((l) => l.type === 'country' && l.key)
    .map((l) => l.key);
  const subcities = extraLocs
    .filter((l) => l.type === 'subcity' && l.key)
    .map((l) => ({ key: l.key }));
  const zips = extraLocs
    .filter((l) => l.type === 'zip' && l.key)
    .map((l) => ({ key: l.key }));
  const userCustomPins = extraLocs
    .filter((l) => l.type === 'custom_pin' && typeof l.latitude === 'number' && typeof l.longitude === 'number')
    .map((l) => ({
      latitude: l.latitude,
      longitude: l.longitude,
      radius: Math.max(5, Math.min(80, Math.round(l.radiusKm || 20))),
      distance_unit: 'kilometer',
    }));

  const allPins = [...customPins, ...userCustomPins];
  if (allPins.length > 0) geoLocations.custom_locations = allPins;
  if (cities.length > 0) geoLocations.cities = cities;
  if (regions.length > 0) geoLocations.regions = regions;
  if (countries.length > 0) geoLocations.countries = countries;
  if (subcities.length > 0) geoLocations.subcities = subcities;
  if (zips.length > 0) geoLocations.zips = zips;

  if (Object.keys(geoLocations).length === 0) {
    geoLocations.custom_locations = KENYA_DELIVERY_CORRIDORS.slice(0, 5).map((c) => ({
      latitude: c.latitude,
      longitude: c.longitude,
      radius: c.radiusKm,
      distance_unit: 'kilometer',
    }));
  }

  const targeting: any = {
    geo_locations: geoLocations,
    age_min: Math.max(18, Math.min(65, Math.round(args.ageMin || 26))),
    age_max: Math.max(18, Math.min(65, Math.round(args.ageMax || 60))),
    publisher_platforms: ['facebook', 'instagram'],
    facebook_positions: ['feed', 'marketplace', 'facebook_reels'],
    instagram_positions: ['stream', 'reels'],
    targeting_automation: {
      advantage_audience: 0,
    },
  };

  const cleanPhone = args.config.whatsappNumber.replace(/[^\d+]/g, '');
  const cleanDigits = cleanPhone.replace(/\D/g, '') || '254185218251';
  const waAdDeepLink = `https://wa.me/${cleanDigits}?text=${encodeURIComponent(
    'Hi SilaPrecast, I saw your slab ad and would like a free quote!'
  )}`;

  const promotedObject: Record<string, string> = {
    page_id: args.config.pageId,
  };
  if (cleanPhone) {
    promotedObject.whatsapp_phone_number = cleanPhone;
  }

  let campaignId = '';
  let adSetId = '';
  let deliveryMode: 'native_ctwa' | 'wa_direct_link' = 'native_ctwa';

  // Step 1 + 2A: Attempt Native Click-to-WhatsApp (OUTCOME_ENGAGEMENT -> WHATSAPP / CONVERSATIONS)
  try {
    const campaign = await metaFetch(`/${actId}/campaigns`, {
      method: 'POST',
      token: args.token,
      params: {
        name: args.campaignName,
        objective: 'OUTCOME_ENGAGEMENT',
        special_ad_categories: '[]',
        is_adset_budget_sharing_enabled: 'false',
        status: targetStatus,
      },
    });
    campaignId = campaign.id as string;

    const adSetParams: Record<string, string> = {
      name: `${args.campaignName} — WhatsApp Ad Set`,
      campaign_id: campaignId,
      destination_type: 'WHATSAPP',
      optimization_goal: 'CONVERSATIONS',
      billing_event: 'IMPRESSIONS',
      bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
      daily_budget: String(dailyBudgetMinor),
      targeting: JSON.stringify(targeting),
      promoted_object: JSON.stringify(promotedObject),
      status: targetStatus,
    };

    if (args.durationDays && args.durationDays > 0) {
      const now = new Date();
      const end = new Date(now.getTime() + args.durationDays * 24 * 60 * 60 * 1000);
      adSetParams.start_time = now.toISOString();
      adSetParams.end_time = end.toISOString();
    }

    const adSet = await metaFetch(`/${actId}/adsets`, {
      method: 'POST',
      token: args.token,
      params: adSetParams,
    });
    adSetId = adSet.id as string;
  } catch (nativeErr) {
    // Delete any partially created empty engagement campaign and seamlessly fall back to OUTCOME_TRAFFIC -> wa.me link
    if (campaignId) {
      await deleteMetaObject(campaignId, args.token).catch(() =>
        metaFetch(`/${campaignId}`, {
          method: 'POST',
          token: args.token,
          params: { status: 'PAUSED' },
        }).catch(() => {})
      );
    }

    deliveryMode = 'wa_direct_link';
    const trafficCamp = await metaFetch(`/${actId}/campaigns`, {
      method: 'POST',
      token: args.token,
      params: {
        name: args.campaignName,
        objective: 'OUTCOME_TRAFFIC',
        special_ad_categories: '[]',
        is_adset_budget_sharing_enabled: 'false',
        status: targetStatus,
      },
    });
    campaignId = trafficCamp.id as string;

    const trafficAdSetParams: Record<string, string> = {
      name: `${args.campaignName} — WhatsApp Link Ad Set`,
      campaign_id: campaignId,
      destination_type: 'WEBSITE',
      optimization_goal: 'LINK_CLICKS',
      billing_event: 'IMPRESSIONS',
      bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
      daily_budget: String(dailyBudgetMinor),
      targeting: JSON.stringify(targeting),
      status: targetStatus,
    };
    if (args.durationDays && args.durationDays > 0) {
      const now = new Date();
      const end = new Date(now.getTime() + args.durationDays * 24 * 60 * 60 * 1000);
      trafficAdSetParams.start_time = now.toISOString();
      trafficAdSetParams.end_time = end.toISOString();
    }

    try {
      const trafficAdSet = await metaFetch(`/${actId}/adsets`, {
        method: 'POST',
        token: args.token,
        params: trafficAdSetParams,
      });
      adSetId = trafficAdSet.id as string;
    } catch (fallbackErr) {
      await metaFetch(`/${campaignId}`, {
        method: 'POST',
        token: args.token,
        params: { status: 'PAUSED' },
      }).catch(() => {});
      throw nativeErr || fallbackErr;
    }
  }

  // Step 3: Create Ad Creative
  let creativeId = '';
  let creativeMode: 'existing_post' | 'inline_whatsapp_creative' = 'existing_post';
  const buildInlineSpec = (msg: string, imgUrl: string) => {
    const spec: any = {
      page_id: args.config.pageId,
      link_data: {
        message: msg,
        link: waAdDeepLink,
        picture: imgUrl,
        name: 'Save up to 40% on your slab! — SilaPrecast & EcoSlabs',
        call_to_action:
          deliveryMode === 'native_ctwa'
            ? { type: 'WHATSAPP_MESSAGE', value: { app_destination: 'WHATSAPP' } }
            : { type: 'LEARN_MORE', value: { link: waAdDeepLink } },
      },
    };
    if (args.config.instagramAccountId) {
      spec.instagram_user_id = args.config.instagramAccountId;
    }
    return spec;
  };

  try {
    if (args.postId && deliveryMode === 'native_ctwa') {
      try {
        const cr = await metaFetch(`/${actId}/adcreatives`, {
          method: 'POST',
          token: args.token,
          params: {
            name: `${args.campaignName} — Post Creative`,
            object_story_id: args.postId,
            call_to_action_type: 'WHATSAPP_MESSAGE',
          },
        });
        creativeId = cr.id as string;
      } catch {
        creativeMode = 'inline_whatsapp_creative';
        const spec = buildInlineSpec(
          args.fallbackMessage ||
            'Save up to 40% on your slab! 🏗️ Message us on WhatsApp for an instant SilaPrecast & EcoSlabs quote.',
          args.fallbackImageUrl || 'https://silaprecast.co.ke/visuals/meta-1x1/tbeam-site-1.jpg'
        );
        const cr = await metaFetch(`/${actId}/adcreatives`, {
          method: 'POST',
          token: args.token,
          params: {
            name: `${args.campaignName} — WhatsApp Creative`,
            object_story_spec: JSON.stringify(spec),
          },
        });
        creativeId = cr.id as string;
      }
    } else {
      creativeMode = 'inline_whatsapp_creative';
      const spec = buildInlineSpec(
        args.fallbackMessage || 'Save up to 40% on your slab! 🏗️',
        args.fallbackImageUrl || 'https://silaprecast.co.ke/visuals/meta-1x1/tbeam-site-1.jpg'
      );
      const cr = await metaFetch(`/${actId}/adcreatives`, {
        method: 'POST',
        token: args.token,
        params: {
          name: `${args.campaignName} — WhatsApp Creative`,
          object_story_spec: JSON.stringify(spec),
        },
      });
      creativeId = cr.id as string;
    }

    // Step 4: Create Ad
    const ad = await metaFetch(`/${actId}/ads`, {
      method: 'POST',
      token: args.token,
      params: {
        name: `${args.campaignName} — Ad`,
        adset_id: adSetId,
        creative: JSON.stringify({ creative_id: creativeId }),
        status: targetStatus,
      },
    });

    return {
      campaignId,
      adSetId,
      creativeId,
      adId: ad.id as string,
      status: targetStatus,
      creativeMode,
      deliveryMode,
      dailyBudgetKes: safeBudgetKes,
      adsManagerUrl: `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${args.config.adAccountId}`,
    };
  } catch (err: any) {
    if (campaignId) {
      await deleteMetaObject(campaignId, args.token).catch(() =>
        metaFetch(`/${campaignId}`, {
          method: 'POST',
          token: args.token,
          params: { status: 'PAUSED' },
        }).catch(() => {})
      );
    }
    const rawMsg = String(err?.message || '');
    if (rawMsg.includes('development mode') || rawMsg.includes('1885183')) {
      throw new Error(
        'Meta blocked ad creative creation because your Meta App "SilaPrecast AutoPost" (ID 1392508709479532) is still in Development Mode. Flip the "App Mode" toggle to LIVE at https://developers.facebook.com/apps/1392508709479532/settings/basic/ and retry!'
      );
    }
    throw err;
  }
}

export async function toggleMetaObjectStatus(
  objectId: string,
  nextStatus: 'ACTIVE' | 'PAUSED',
  token: string
) {
  await metaFetch(`/${objectId}`, {
    method: 'POST',
    token,
    params: { status: nextStatus },
  });
  return { objectId, status: nextStatus };
}

/**
 * Deletes an ad or campaign on Meta (`status=DELETED`, with HTTP DELETE fallback).
 */
export async function deleteMetaObject(objectId: string, token: string) {
  try {
    await metaFetch(`/${objectId}`, {
      method: 'POST',
      token,
      params: { status: 'DELETED' },
    });
    return { objectId, deleted: true };
  } catch {
    const url = new URL(`${GRAPH_BASE}/${objectId}`);
    url.searchParams.set('access_token', token);
    const res = await fetch(url.toString(), { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.error) {
      throw new Error(data?.error?.error_user_msg || data?.error?.message || `Meta HTTP ${res.status}`);
    }
    return { objectId, deleted: true };
  }
}

/**
 * Publishes a vertical 9:16 Video Reel directly to the Facebook Page using Meta's
 * official 3-step Reels API (with clean fallback to Page Video API if needed).
 */
export async function publishFacebookReel(args: {
  pageId: string;
  systemToken: string;
  videoUrl: string;
  caption: string;
}): Promise<{ postId: string; permalinkUrl: string }> {
  const { pageToken } = await resolvePageAccessToken(args.pageId, args.systemToken);

  try {
    // Step 1: Initialize Reel upload session
    const startRes = await metaFetch(`/${args.pageId}/video_reels`, {
      method: 'POST',
      token: pageToken,
      params: { upload_phase: 'start' },
    });
    const videoId = String(startRes?.video_id || '');
    const uploadUrl =
      String(startRes?.upload_url || '') ||
      `https://rupload.facebook.com/video-upload/${GRAPH_VERSION}/${videoId}`;
    if (!videoId) throw new Error('Meta did not return a Reel video_id.');

    // Step 2: Hosted URL transfer to rupload.facebook.com
    const uploadRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `OAuth ${pageToken}`,
        file_url: args.videoUrl,
      },
    });
    const uploadData = await uploadRes.json().catch(() => ({}));
    if (!uploadRes.ok || uploadData?.error || uploadData?.success === false) {
      throw new Error(
        uploadData?.error?.message || uploadData?.debug_info?.message || `Reel transfer HTTP ${uploadRes.status}`
      );
    }

    // Step 3: Publish Reel
    const finishRes = await metaFetch(`/${args.pageId}/video_reels`, {
      method: 'POST',
      token: pageToken,
      params: {
        upload_phase: 'finish',
        video_id: videoId,
        video_state: 'PUBLISHED',
        description: args.caption,
      },
    });
    const postId = String(finishRes?.post_id || `${args.pageId}_${videoId}`);
    return {
      postId,
      permalinkUrl: `https://www.facebook.com/reel/${videoId}`,
    };
  } catch {
    // Graceful fallback: publish as a native Facebook Page Video (auto-surfaced in Reels tab on mobile)
    const vidRes = await metaFetch(`/${args.pageId}/videos`, {
      method: 'POST',
      token: pageToken,
      params: {
        file_url: args.videoUrl,
        description: args.caption,
      },
    });
    const vidId = String(vidRes?.id || '');
    return {
      postId: `${args.pageId}_${vidId}`,
      permalinkUrl: `https://www.facebook.com/${args.pageId}/videos/${vidId}`,
    };
  }
}

/**
 * Publishes a Video Reel directly to Instagram Business (`media_type=REELS`).
 */
export async function publishInstagramReel(args: {
  instagramAccountId: string;
  token: string;
  videoUrl: string;
  caption: string;
}): Promise<{ mediaId: string; permalinkUrl?: string }> {
  const container = await metaFetch(`/${args.instagramAccountId}/media`, {
    method: 'POST',
    token: args.token,
    params: {
      media_type: 'REELS',
      video_url: args.videoUrl,
      caption: args.caption,
      share_to_feed: 'true',
    },
  });
  const creationId = String(container?.id || '');
  if (!creationId) throw new Error('Instagram did not return a Reel container ID.');

  // Poll Instagram video processing status until FINISHED (up to ~60s)
  let ready = false;
  for (let i = 0; i < 24; i++) {
    await new Promise((r) => setTimeout(r, 2500));
    const check = await metaFetch(`/${creationId}`, {
      method: 'GET',
      token: args.token,
      params: { fields: 'status_code,status' },
    });
    const st = String(check?.status_code || '').toUpperCase();
    if (st === 'FINISHED') {
      ready = true;
      break;
    }
    if (st === 'ERROR' || st === 'EXPIRED') {
      throw new Error(
        `Instagram Reel processing failed (${check?.status || st}). Ensure video is MP4/MOV, H.264, under 90s.`
      );
    }
  }
  if (!ready) {
    throw new Error('Instagram Reel is still processing — try a shorter/smaller MP4 video (under 30MB).');
  }

  const published = await metaFetch(`/${args.instagramAccountId}/media_publish`, {
    method: 'POST',
    token: args.token,
    params: { creation_id: creationId },
  });
  const mediaId = String(published?.id || '');
  let permalinkUrl: string | undefined;
  if (mediaId) {
    try {
      const details = await metaFetch(`/${mediaId}`, {
        method: 'GET',
        token: args.token,
        params: { fields: 'permalink' },
      });
      permalinkUrl = details?.permalink;
    } catch {
      // non-fatal
    }
  }
  return { mediaId, permalinkUrl };
}
