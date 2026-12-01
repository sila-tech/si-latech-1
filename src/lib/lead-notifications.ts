'use client';

import { getStoredAdAttribution, isInternalPortalPath } from '@/lib/google-ads';
import type { LeadAlertPayload } from '@/lib/email-templates';

/**
 * Fire-and-forget notification to SilaPrecast's sales inbox via Resend (/api/send-email).
 * Never throws or blocks user interactions (WhatsApp opening or PDF downloads).
 */
export function notifySalesLead(payload: LeadAlertPayload): void {
  if (typeof window === 'undefined') return;
  if (isInternalPortalPath(window.location?.pathname)) return;

  const attr = getStoredAdAttribution();
  const body = {
    action: 'lead_alert',
    ...payload,
    leadSource: payload.leadSource || attr?.leadSource || 'direct',
    utmCampaign: payload.utmCampaign || attr?.utmCampaign,
    utmTerm: payload.utmTerm || attr?.utmTerm,
  };

  try {
    fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Ignore client network failures silently
  }
}
