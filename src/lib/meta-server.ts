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
    const codeTag = errObj.code ? ` (code ${errObj.code}${errObj.error_subcode ? `/${errObj.error_subcode}` : ''})` : '';
    const err = new Error(`${detail}${codeTag}`);
    (err as any).metaError = errObj;
    (err as any).status = res.status;
    throw err;
  }

  return data;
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
    // Upload each photo unpublished, then attach all to one multi-photo feed post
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
  for (let i = 0; i < 8; i++) {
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
    // Carousel (2–10 items)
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

export interface MetaCampaignSummary {
  id: string;
  name: string;
  status: string;
  effectiveStatus: string;
  objective: string;
  dailyBudgetKes: number | null;
  spend7d: number;
  impressions7d: number;
  clicks7d: number;
  conversations7d: number;
  createdTime?: string;
}

export async function fetchMetaDashboardData(config: MetaSettingsConfig, token: string) {
  const actId = normalizeAdAccountId(config.adAccountId);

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
  } | null = null;
  let adAccountError: string | null = null;
  try {
    const acc = await metaFetch(`/${actId}`, {
      method: 'GET',
      token,
      params: { fields: 'id,name,currency,account_status,disable_reason' },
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
    adAccount = {
      id: acc?.id || actId,
      name: acc?.name || actId,
      currency: acc?.currency || 'KES',
      accountStatus: code,
      statusLabel: statusMap[code] || `Status ${code}`,
    };
  } catch (err: any) {
    adAccountError = err?.message || 'Unable to access Ad Account';
  }

  // 4. Recent Page posts (ready to 1-click boost into WhatsApp Ads)
  let recentPosts: MetaPostSummary[] = [];
  if (pageInfo) {
    try {
      const postsRes = await metaFetch(`/${config.pageId}/posts`, {
        method: 'GET',
        token: pageInfo.pageToken,
        params: {
          fields: 'id,message,created_time,full_picture,permalink_url',
          limit: '10',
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

  // 5. Recent Campaigns + 7-day Insights
  let campaigns: MetaCampaignSummary[] = [];
  if (adAccount) {
    try {
      const campRes = await metaFetch(`/${actId}/campaigns`, {
        method: 'GET',
        token,
        params: {
          fields:
            'id,name,status,effective_status,objective,daily_budget,created_time,insights.date_preset(last_7d){spend,impressions,clicks,actions}',
          limit: '15',
        },
      });
      campaigns = (campRes?.data || []).map((c: any) => {
        const insight = c?.insights?.data?.[0] || {};
        const actions: any[] = Array.isArray(insight.actions) ? insight.actions : [];
        const msgAction = actions.find(
          (a) =>
            a.action_type === 'onsite_conversion.messaging_conversation_started_7d' ||
            a.action_type === 'onsite_conversion.total_messaging_connection'
        );
        return {
          id: c.id,
          name: c.name || 'Untitled Campaign',
          status: c.status || 'PAUSED',
          effectiveStatus: c.effective_status || c.status || 'PAUSED',
          objective: c.objective || '',
          dailyBudgetKes: c.daily_budget ? Number(c.daily_budget) / 100 : null,
          spend7d: Number(insight.spend || 0),
          impressions7d: Number(insight.impressions || 0),
          clicks7d: Number(insight.clicks || 0),
          conversations7d: Number(msgAction?.value || 0),
          createdTime: c.created_time,
        };
      });
    } catch {
      // ignore
    }
  }

  return {
    page: pageInfo ? { id: pageInfo.id, name: pageInfo.name } : null,
    pageError,
    instagram: igIdToCheck
      ? { id: igIdToCheck, username: instagramUsername }
      : null,
    adAccount,
    adAccountError,
    recentPosts,
    campaigns,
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
  launchStatus: 'PAUSED' | 'ACTIVE';
}) {
  const actId = normalizeAdAccountId(args.config.adAccountId);
  const safeBudgetKes = Math.max(150, Math.round(Number(args.dailyBudgetKes) || 300));
  const dailyBudgetMinor = safeBudgetKes * 100; // Meta KES minor unit (cents)
  const targetStatus = args.launchStatus === 'ACTIVE' ? 'ACTIVE' : 'PAUSED';

  const selectedCorridors = KENYA_DELIVERY_CORRIDORS.filter((c) =>
    args.corridorIds.includes(c.id)
  );
  const customLocations = (
    selectedCorridors.length > 0 ? selectedCorridors : KENYA_DELIVERY_CORRIDORS.slice(0, 5)
  ).map((c) => ({
    latitude: c.latitude,
    longitude: c.longitude,
    radius: c.radiusKm,
    distance_unit: 'kilometer',
  }));

  // Step 1: Create Engagement Campaign
  const campaign = await metaFetch(`/${actId}/campaigns`, {
    method: 'POST',
    token: args.token,
    params: {
      name: args.campaignName,
      objective: 'OUTCOME_ENGAGEMENT',
      special_ad_categories: '[]',
      status: targetStatus,
    },
  });
  const campaignId = campaign.id as string;

  // Step 2: Create Click-to-WhatsApp Ad Set (Age 26–60, Kenya corridors, No Audience Network)
  const targeting: any = {
    geo_locations: {
      custom_locations: customLocations,
    },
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
  const promotedObject: Record<string, string> = {
    page_id: args.config.pageId,
  };
  if (cleanPhone) {
    promotedObject.whatsapp_phone_number = cleanPhone;
  }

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

  let adSetId = '';
  try {
    const adSet = await metaFetch(`/${actId}/adsets`, {
      method: 'POST',
      token: args.token,
      params: adSetParams,
    });
    adSetId = adSet.id as string;
  } catch (err) {
    // Pause created campaign so we never leave an orphan active campaign
    await metaFetch(`/${campaignId}`, {
      method: 'POST',
      token: args.token,
      params: { status: 'PAUSED' },
    }).catch(() => {});
    throw err;
  }

  // Step 3: Create Ad Creative (existing Page post OR fallback WhatsApp CTA link creative)
  let creativeId = '';
  let creativeMode: 'existing_post' | 'inline_whatsapp_creative' = 'existing_post';

  try {
    if (args.postId) {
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
        // Fallback when Meta requires an explicit WHATSAPP_MESSAGE CTA spec on multi-photo organic posts
        if (!args.fallbackImageUrl) {
          throw new Error(
            'Meta requires a lead photo URL to attach the WhatsApp button to this post.'
          );
        }
        creativeMode = 'inline_whatsapp_creative';
        const spec: any = {
          page_id: args.config.pageId,
          link_data: {
            message: args.fallbackMessage || 'Save up to 40% on your slab! 🏗️ Message us on WhatsApp for an instant SilaPrecast & EcoSlabs quote.',
            link: `https://wa.me/${cleanPhone.replace(/\D/g, '')}`,
            picture: args.fallbackImageUrl,
            name: 'Save up to 40% on your slab! — SilaPrecast & EcoSlabs',
            call_to_action: {
              type: 'WHATSAPP_MESSAGE',
              value: { app_destination: 'WHATSAPP' },
            },
          },
        };
        if (args.config.instagramAccountId) {
          spec.instagram_actor_id = args.config.instagramAccountId;
        }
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
      const spec: any = {
        page_id: args.config.pageId,
        link_data: {
          message: args.fallbackMessage || 'Save up to 40% on your slab! 🏗️',
          link: `https://wa.me/${cleanPhone.replace(/\D/g, '')}`,
          picture: args.fallbackImageUrl || 'https://silaprecast.co.ke/visuals/tbeam-site-1.jpg',
          name: 'Save up to 40% on your slab! — SilaPrecast & EcoSlabs',
          call_to_action: {
            type: 'WHATSAPP_MESSAGE',
            value: { app_destination: 'WHATSAPP' },
          },
        },
      };
      if (args.config.instagramAccountId) {
        spec.instagram_actor_id = args.config.instagramAccountId;
      }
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
      dailyBudgetKes: safeBudgetKes,
      adsManagerUrl: `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${args.config.adAccountId}`,
    };
  } catch (err) {
    await metaFetch(`/${campaignId}`, {
      method: 'POST',
      token: args.token,
      params: { status: 'PAUSED' },
    }).catch(() => {});
    throw err;
  }
}

export async function toggleCampaignStatus(
  campaignId: string,
  nextStatus: 'ACTIVE' | 'PAUSED',
  token: string
) {
  await metaFetch(`/${campaignId}`, {
    method: 'POST',
    token,
    params: { status: nextStatus },
  });
  return { campaignId, status: nextStatus };
}
