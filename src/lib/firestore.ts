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
import { notifySalesLead } from '@/lib/lead-notifications';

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

    notifySalesLead({
      kind: 'quote',
      clientName: data?.clientName || 'Calculator Visitor',
      clientPhone: data?.clientContact || undefined,
      location: data?.projectLocation || undefined,
      projectName: data?.projectName || undefined,
      beamSystem:
        data?.beamType === 'hybrid'
          ? 'Hybrid (T-Beams + Flat Beams)'
          : data?.beamType === 'tbeam'
          ? 'T-Beam System'
          : 'Flat Beam System',
      slabArea: typeof data?.totals?.totalArea === 'number' ? data.totals.totalArea : undefined,
      totalBlocks: typeof data?.totals?.totalBlocks === 'number' ? data.totals.totalBlocks : undefined,
      totalBeamsM:
        typeof data?.totals?.totalInvoiceBeamLength === 'number'
          ? data.totals.totalInvoiceBeamLength
          : undefined,
      estimatedTotalKes: typeof data?.grandTotal === 'number' ? data.grandTotal : undefined,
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
