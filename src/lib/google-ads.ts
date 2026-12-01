/**
 * @fileoverview Client-side Google Ads conversion tracking & UTM/GCLID lead attribution
 * for SilaPrecast & EcoSlabs (default Google Ads Tag: AW-18319525008).
 */

export interface GoogleAdsConfig {
  awId: string;
  quoteDownloadLabel?: string;
  inspectionRequestLabel?: string;
  whatsappClickLabel?: string;
  phoneCallLabel?: string;
}

export interface AdAttribution {
  leadSource: string;
  gclid?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  landingPage?: string;
  capturedAt: string;
}

export const DEFAULT_GOOGLE_ADS_CONFIG: GoogleAdsConfig = {
  awId: 'AW-18319525008',
  quoteDownloadLabel: '',
  inspectionRequestLabel: '',
  whatsappClickLabel: '',
  phoneCallLabel: '',
};

const ATTRIBUTION_STORAGE_KEY = 'sila_ad_attribution_v1';
const ATTRIBUTION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

let activeAdsConfig: GoogleAdsConfig = { ...DEFAULT_GOOGLE_ADS_CONFIG };

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
  }
}

export function setGoogleAdsConfig(cfg?: Partial<GoogleAdsConfig> | null) {
  if (!cfg) return;
  const awId = (cfg.awId || DEFAULT_GOOGLE_ADS_CONFIG.awId).trim() || DEFAULT_GOOGLE_ADS_CONFIG.awId;
  activeAdsConfig = {
    awId,
    quoteDownloadLabel: (cfg.quoteDownloadLabel || '').trim(),
    inspectionRequestLabel: (cfg.inspectionRequestLabel || '').trim(),
    whatsappClickLabel: (cfg.whatsappClickLabel || '').trim(),
    phoneCallLabel: (cfg.phoneCallLabel || '').trim(),
  };

  if (typeof window !== 'undefined' && typeof window.gtag === 'function' && awId !== DEFAULT_GOOGLE_ADS_CONFIG.awId) {
    window.gtag('config', awId);
  }
}

export function getGoogleAdsConfig(): GoogleAdsConfig {
  return activeAdsConfig;
}

export function isInternalPortalPath(pathname?: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/partner') ||
    pathname.startsWith('/staff') ||
    pathname.startsWith('/marketing')
  );
}

/**
 * Accepts either a raw conversion label ("AbCdEf123") or a full send_to string ("AW-18319525008/AbCdEf123").
 */
export function buildConversionSendTo(awId: string, labelOrSendTo?: string): string | null {
  const clean = (labelOrSendTo || '').trim();
  if (!clean) return null;
  if (clean.includes('/')) {
    return clean;
  }
  const cleanAw = (awId || DEFAULT_GOOGLE_ADS_CONFIG.awId).trim();
  if (!cleanAw) return null;
  return `${cleanAw}/${clean}`;
}

function fireGtagEvent(
  eventName: string,
  params: Record<string, any>,
  conversionLabel?: string
) {
  if (typeof window === 'undefined') return;
  if (isInternalPortalPath(window.location?.pathname)) return;
  if (typeof window.gtag !== 'function') return;

  try {
    // 1. Always fire semantic GA4 / Google Tag event
    window.gtag('event', eventName, params);

    // 2. Fire Google Ads conversion event whenever a conversion label is configured
    const sendTo = buildConversionSendTo(activeAdsConfig.awId, conversionLabel);
    if (sendTo) {
      const convPayload: Record<string, any> = {
        send_to: sendTo,
      };
      if (typeof params.value === 'number' && Number.isFinite(params.value) && params.value > 0) {
        convPayload.value = Number(params.value.toFixed(2));
        convPayload.currency = params.currency || 'KES';
      }
      if (params.transaction_id) {
        convPayload.transaction_id = params.transaction_id;
      }
      window.gtag('event', 'conversion', convPayload);
    }
  } catch {
    // Never interrupt user actions if analytics fails
  }
}

export function trackQuoteDownload(details?: {
  value?: number;
  beamType?: string;
  invoiceNumber?: string;
}) {
  fireGtagEvent(
    'generate_lead',
    {
      event_category: 'quote_pdf',
      event_label: details?.beamType || 'precast_slab',
      value: details?.value && details.value > 0 ? details.value : undefined,
      currency: 'KES',
      transaction_id: details?.invoiceNumber || undefined,
    },
    activeAdsConfig.quoteDownloadLabel
  );
}

export function trackInspectionRequest(details?: {
  location?: string;
  product?: string;
}) {
  fireGtagEvent(
    'generate_lead',
    {
      event_category: 'site_inspection',
      event_label: `${details?.product || 'Slab'} | ${details?.location || 'Kenya'}`,
    },
    activeAdsConfig.inspectionRequestLabel
  );
}

export function trackWhatsAppClick(source = 'website') {
  fireGtagEvent(
    'contact',
    {
      event_category: 'whatsapp',
      event_label: source,
    },
    activeAdsConfig.whatsappClickLabel
  );
}

export function trackPhoneCallClick(source = 'website') {
  fireGtagEvent(
    'contact',
    {
      event_category: 'phone_call',
      event_label: source,
    },
    activeAdsConfig.phoneCallLabel
  );
}

/**
 * Captures gclid / utm_* parameters when a visitor lands from an ad and persists them for 30 days.
 */
export function captureAdAttribution(): AdAttribution | null {
  if (typeof window === 'undefined') return null;
  if (isInternalPortalPath(window.location?.pathname)) return null;

  try {
    const params = new URLSearchParams(window.location.search);
    const gclid = params.get('gclid') || params.get('gbraid') || params.get('wbraid') || '';
    const utmSource = (params.get('utm_source') || '').trim();
    const utmMedium = (params.get('utm_medium') || '').trim();
    const utmCampaign = (params.get('utm_campaign') || '').trim();
    const utmTerm = (params.get('utm_term') || '').trim();
    const utmContent = (params.get('utm_content') || '').trim();

    if (gclid || utmSource || utmCampaign) {
      let leadSource = 'direct';
      if (gclid || utmSource.toLowerCase().includes('google') || utmMedium.toLowerCase() === 'cpc') {
        leadSource = 'google_ads';
      } else if (utmSource) {
        leadSource = utmSource.toLowerCase();
      }

      const record: AdAttribution = {
        leadSource,
        ...(gclid ? { gclid } : {}),
        ...(utmSource ? { utmSource } : {}),
        ...(utmMedium ? { utmMedium } : {}),
        ...(utmCampaign ? { utmCampaign } : {}),
        ...(utmTerm ? { utmTerm } : {}),
        ...(utmContent ? { utmContent } : {}),
        landingPage: window.location.pathname,
        capturedAt: new Date().toISOString(),
      };

      window.localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(record));
      return record;
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }

  return getStoredAdAttribution();
}

export function getStoredAdAttribution(): AdAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdAttribution;
    if (!parsed?.capturedAt) return null;
    const age = Date.now() - new Date(parsed.capturedAt).getTime();
    if (age > ATTRIBUTION_TTL_MS) {
      window.localStorage.removeItem(ATTRIBUTION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
