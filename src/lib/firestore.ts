import {
  Firestore,
  collection,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  getStoredAdAttribution,
  isInternalPortalPath,
  trackQuoteDownload,
} from '@/lib/google-ads';

// Quotes
export async function saveGeneratedQuote(db: Firestore, data: any) {
  const colRef = collection(db, 'quotes');
  const isInternal =
    typeof window !== 'undefined' && isInternalPortalPath(window.location?.pathname);
  const attribution = !isInternal ? getStoredAdAttribution() : null;

  if (!isInternal) {
    trackQuoteDownload({
      value: typeof data?.grandTotal === 'number' ? data.grandTotal : undefined,
      beamType: data?.beamType || data?.settings?.beamType,
      invoiceNumber: data?.invoiceNumber,
    });
  }

  return await addDoc(colRef, {
    ...data,
    ...(attribution && !data?.leadSource
      ? {
          leadSource: attribution.leadSource,
          attribution,
        }
      : {}),
    createdAt: serverTimestamp(),
  });
}
