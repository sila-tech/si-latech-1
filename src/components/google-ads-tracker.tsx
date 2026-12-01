'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { doc, onSnapshot } from 'firebase/firestore';
import { useFirebase } from '@/firebase';
import {
  captureAdAttribution,
  isInternalPortalPath,
  setGoogleAdsConfig,
  trackPhoneCallClick,
  trackWhatsAppClick,
  type GoogleAdsConfig,
} from '@/lib/google-ads';

/**
 * Syncs live Google Ads conversion labels from Firestore (`settings/ads`),
 * captures `gclid` / `utm_*` attribution parameters, and tracks outbound
 * WhatsApp & phone call clicks across all public pages.
 */
export function GoogleAdsTracker() {
  const pathname = usePathname();
  const { firestore } = useFirebase();

  // 1. Capture gclid / UTM parameters on landing & route transitions
  useEffect(() => {
    captureAdAttribution();
  }, [pathname]);

  // 2. Sync live conversion labels from Firestore settings/ads
  useEffect(() => {
    if (!firestore) return;
    const adsSettingsRef = doc(firestore, 'settings', 'ads');
    const unsubscribe = onSnapshot(
      adsSettingsRef,
      (snap) => {
        if (snap.exists()) {
          setGoogleAdsConfig(snap.data() as Partial<GoogleAdsConfig>);
        }
      },
      () => {
        // Fallback silently to default AW-18319525008 config
      }
    );
    return () => unsubscribe();
  }, [firestore]);

  // 3. Global delegated tracking for all public WhatsApp & tel: links
  useEffect(() => {
    if (isInternalPortalPath(pathname)) return;

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;

      const href = (anchor.getAttribute('href') || '').trim();
      if (!href) return;

      if (href.startsWith('tel:')) {
        trackPhoneCallClick(pathname || '/');
      } else if (href.includes('wa.me') || href.includes('api.whatsapp.com')) {
        trackWhatsAppClick(pathname || '/');
      }
    };

    document.addEventListener('click', handleClick, { capture: true });
    return () => document.removeEventListener('click', handleClick, { capture: true });
  }, [pathname]);

  return null;
}
