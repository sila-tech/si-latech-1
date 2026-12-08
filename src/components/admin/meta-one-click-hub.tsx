'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { doc, setDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useFirestore, useFirebase } from '@/firebase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  Send,
  Rocket,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Upload,
  Loader2,
  Pause,
  Play,
  SlidersHorizontal,
  MapPin,
  MessageCircle,
  Image as ImageIcon,
  ShieldCheck,
  X,
  KeyRound,
  Sparkles,
  Crop,
  Search,
  Plus,
  BarChart3,
  Eye,
  MousePointerClick,
  Wallet,
  Trash2,
  Film,
  CreditCard,
} from 'lucide-react';
import {
  DEFAULT_META_CONFIG,
  KNOWN_AD_ACCOUNTS,
  KENYA_DELIVERY_CORRIDORS,
  BUILT_IN_SITE_PHOTOS,
  CAPTION_TEMPLATES,
  type CustomMetaLocation,
  type MetaAspectRatio,
  type MetaDatePreset,
  type MetaSettingsConfig,
} from '@/lib/meta-config';

interface MetaPostSummary {
  id: string;
  message: string;
  createdTime: string;
  fullPicture?: string;
  permalinkUrl?: string;
}

interface MetaAccountInsights {
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number;
  cpc: number;
  conversations: number;
  costPerConversation: number | null;
}

interface MetaCampaignSummary {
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

interface MetaAdSummary {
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

interface MetaStatusPayload {
  ok: boolean;
  configured: boolean;
  datePreset?: MetaDatePreset;
  config: MetaSettingsConfig;
  message?: string;
  page?: { id: string; name: string } | null;
  pageError?: string | null;
  instagram?: { id: string; username: string | null } | null;
  adAccount?: {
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
  } | null;
  adAccountError?: string | null;
  accountInsights?: MetaAccountInsights;
  recentPosts?: MetaPostSummary[];
  campaigns?: MetaCampaignSummary[];
  ads?: MetaAdSummary[];
}

interface SelectedPhoto {
  id: string;
  label: string;
  publicUrl: string;
  url1x1: string;
  url4x5: string;
  previewUrl: string;
  preview1x1: string;
  preview4x5: string;
  isBuiltIn?: boolean;
}

function getAdminAuthHeader(): string {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem('sila-admin-auth') || '';
}

/**
 * Center-crops and scales any uploaded photo File into an exact Meta/Instagram-safe JPEG Blob.
 */
async function renderCroppedJpegBlob(
  file: File,
  targetW: number,
  targetH: number
): Promise<Blob> {
  let source: ImageBitmap | HTMLImageElement;
  let width = 0;
  let height = 0;

  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(file);
    source = bmp;
    width = bmp.width;
    height = bmp.height;
  } else {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      const objUrl = URL.createObjectURL(file);
      el.onload = () => {
        URL.revokeObjectURL(objUrl);
        resolve(el);
      };
      el.onerror = (err) => {
        URL.revokeObjectURL(objUrl);
        reject(err);
      };
      el.src = objUrl;
    });
    source = img;
    width = img.naturalWidth;
    height = img.naturalHeight;
  }

  const targetRatio = targetW / targetH;
  const curRatio = width / height;

  let sx = 0;
  let sy = 0;
  let sw = width;
  let sh = height;

  if (curRatio > targetRatio) {
    sw = Math.round(height * targetRatio);
    sx = Math.round((width - sw) / 2);
  } else {
    sh = Math.round(width / targetRatio);
    sy = Math.round((height - sh) / 2);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(source as CanvasImageSource, sx, sy, sw, sh, 0, 0, targetW, targetH);

  if ('close' in source && typeof source.close === 'function') {
    source.close();
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode cropped JPEG'));
      },
      'image/jpeg',
      0.92
    );
  });
}

function getPhotoUrlForRatio(photo: SelectedPhoto, ratio: MetaAspectRatio): string {
  if (ratio === '1:1') return photo.url1x1 || photo.publicUrl;
  if (ratio === '4:5') return photo.url4x5 || photo.publicUrl;
  return photo.publicUrl;
}

function getPhotoPreviewForRatio(photo: SelectedPhoto, ratio: MetaAspectRatio): string {
  if (ratio === '1:1') return photo.preview1x1 || photo.previewUrl;
  if (ratio === '4:5') return photo.preview4x5 || photo.previewUrl;
  return photo.previewUrl;
}

export function MetaOneClickHub({
  importedCaption,
  onOpenWhatsAppAi,
}: {
  importedCaption?: string;
  onOpenWhatsAppAi?: () => void;
}) {
  const { toast } = useToast();
  const firestore = useFirestore();
  const { firebaseApp } = useFirebase();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const reelInputRef = useRef<HTMLInputElement>(null);

  // Connection & remote status
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusData, setStatusData] = useState<MetaStatusPayload | null>(null);
  const [waOverview, setWaOverview] = useState<{
    activeProvider: string;
    aiMode: string;
    fromNumber: string;
    threadsCount: number;
    draftsCount: number;
    unreadCount: number;
  } | null>(null);
  const [datePreset, setDatePreset] = useState<MetaDatePreset>('last_7d');
  const [perfView, setPerfView] = useState<'ads' | 'campaigns'>('ads');
  const [showConfigDrawer, setShowConfigDrawer] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  // Editable non-secret Meta settings (stored in Firestore settings/meta)
  const [metaConfig, setMetaConfig] = useState<MetaSettingsConfig>({ ...DEFAULT_META_CONFIG });

  // Publisher State
  const [postMode, setPostMode] = useState<'photo' | 'reel'>('photo');
  const [publishFacebook, setPublishFacebook] = useState(true);
  const [publishInstagram, setPublishInstagram] = useState(true);
  const [aspectRatio, setAspectRatio] = useState<MetaAspectRatio>('1:1');
  const [caption, setCaption] = useState(CAPTION_TEMPLATES[0].caption);
  const [reelVideoUrl, setReelVideoUrl] = useState<string>('');
  const [reelFileName, setReelFileName] = useState<string>('');
  const [isUploadingReel, setIsUploadingReel] = useState(false);
  const [selectedPhotos, setSelectedPhotos] = useState<SelectedPhoto[]>(
    BUILT_IN_SITE_PHOTOS.map((p) => ({
      id: p.id,
      label: p.label,
      publicUrl: p.publicUrl,
      url1x1: p.url1x1,
      url4x5: p.url4x5,
      previewUrl: p.previewPath,
      preview1x1: p.preview1x1,
      preview4x5: p.preview4x5,
      isBuiltIn: true,
    }))
  );
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [lastPublishResult, setLastPublishResult] = useState<{
    facebook?: { ok: boolean; postId?: string; permalinkUrl?: string; error?: string };
    instagram?: { ok: boolean; mediaId?: string; permalinkUrl?: string; error?: string };
  } | null>(null);

  // Ad Launcher State
  const [selectedPostId, setSelectedPostId] = useState<string>('');
  const [campaignName, setCampaignName] = useState<string>(
    `SilaPrecast WhatsApp Slabs — ${new Date().toISOString().slice(0, 10)}`
  );
  const [dailyBudgetKes, setDailyBudgetKes] = useState<string>('300');
  const [durationDays, setDurationDays] = useState<string>('7');
  const [ageMin, setAgeMin] = useState<string>('26');
  const [ageMax, setAgeMax] = useState<string>('60');
  const [corridorIds, setCorridorIds] = useState<string[]>(DEFAULT_META_CONFIG.defaultCorridorIds);
  const [showAllCorridors, setShowAllCorridors] = useState(false);
  const [customLocations, setCustomLocations] = useState<CustomMetaLocation[]>([]);
  const [locQuery, setLocQuery] = useState('');
  const [locRadiusKm, setLocRadiusKm] = useState<string>('20');
  const [locResults, setLocResults] = useState<CustomMetaLocation[]>([]);
  const [locSearching, setLocSearching] = useState(false);
  const [launchStatus, setLaunchStatus] = useState<'PAUSED' | 'ACTIVE'>('PAUSED');
  const [isLaunchingAd, setIsLaunchingAd] = useState(false);
  const [lastAdLaunch, setLastAdLaunch] = useState<{
    campaignId: string;
    adId: string;
    status: string;
    dailyBudgetKes: number;
    adsManagerUrl: string;
    creativeMode: string;
  } | null>(null);
  const [togglingObjectId, setTogglingObjectId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingObjectId, setDeletingObjectId] = useState<string | null>(null);

  // Ad Wallet Top-Up Finance Logger
  const [showLogTopUp, setShowLogTopUp] = useState(false);
  const [topUpAmountKes, setTopUpAmountKes] = useState('2000');
  const [topUpReference, setTopUpReference] = useState('');
  const [isLoggingTopUp, setIsLoggingTopUp] = useState(false);

  useEffect(() => {
    if (importedCaption && importedCaption.trim()) {
      setCaption(importedCaption.trim());
    }
  }, [importedCaption]);

  const loadMetaStatus = useCallback(
    async (opts?: { adAccountId?: string; preset?: MetaDatePreset }) => {
      setStatusLoading(true);
      try {
        const params = new URLSearchParams();
        if (opts?.adAccountId) params.set('adAccountId', opts.adAccountId);
        params.set('datePreset', opts?.preset || datePreset);

        const res = await fetch(`/api/meta/status?${params.toString()}`, {
          headers: { 'x-admin-auth': getAdminAuthHeader() },
        });
        const json: MetaStatusPayload = await res.json();
        setStatusData(json);
        if (json.config) {
          setMetaConfig(json.config);
          setDailyBudgetKes((prev) => prev || String(json.config.defaultDailyBudgetKes || 300));
          setAgeMin((prev) => prev || String(json.config.defaultAgeMin || 26));
          setAgeMax((prev) => prev || String(json.config.defaultAgeMax || 60));
        }
        if (json.recentPosts && json.recentPosts.length > 0) {
          setSelectedPostId((prev) => prev || json.recentPosts![0].id);
        }
        // Also sync live WhatsApp AI Closer status for end-to-end funnel coherence
        fetch('/api/whatsapp/inbox', { headers: { 'x-admin-auth': getAdminAuthHeader() } })
          .then((r) => r.json())
          .then((wa) => {
            if (wa?.ok) {
              const list = Array.isArray(wa.threads) ? wa.threads : [];
              setWaOverview({
                activeProvider: wa.providerStatus?.activeProvider || 'unconfigured',
                aiMode: wa.settings?.aiMode || 'copilot',
                fromNumber: wa.settings?.fromNumber || '+254185218251',
                threadsCount: list.length,
                draftsCount: list.filter((t: any) => Boolean(t.pendingDraft)).length,
                unreadCount: list.reduce((s: number, t: any) => s + (Number(t.unreadCount) || 0), 0),
              });
            }
          })
          .catch(() => {});
      } catch {
        toast({
          title: 'Status check failed',
          description: 'Could not reach the Meta integration API.',
          variant: 'destructive',
        });
      } finally {
        setStatusLoading(false);
      }
    },
    [datePreset, toast]
  );

  useEffect(() => {
    loadMetaStatus({ preset: datePreset });
  }, [datePreset, loadMetaStatus]);

  const handleSaveMetaSettings = async () => {
    if (!firestore) return;
    setSavingConfig(true);
    try {
      const cleaned: MetaSettingsConfig = {
        pageId: metaConfig.pageId.trim() || DEFAULT_META_CONFIG.pageId,
        instagramAccountId:
          metaConfig.instagramAccountId.trim() || DEFAULT_META_CONFIG.instagramAccountId,
        adAccountId:
          metaConfig.adAccountId.replace(/^act_/i, '').trim() || DEFAULT_META_CONFIG.adAccountId,
        whatsappNumber: metaConfig.whatsappNumber.trim() || DEFAULT_META_CONFIG.whatsappNumber,
        defaultDailyBudgetKes: Math.max(150, Number(dailyBudgetKes) || 300),
        defaultAgeMin: Math.max(18, Number(ageMin) || 26),
        defaultAgeMax: Math.min(65, Number(ageMax) || 60),
        defaultCorridorIds: corridorIds.length ? corridorIds : DEFAULT_META_CONFIG.defaultCorridorIds,
      };
      await setDoc(
        doc(firestore, 'settings', 'meta'),
        { ...cleaned, updatedAt: serverTimestamp() },
        { merge: true }
      );
      setMetaConfig(cleaned);
      toast({
        title: 'Meta IDs Saved',
        description: 'Page, Instagram & Ad Account settings updated.',
      });
      setShowConfigDrawer(false);
      await loadMetaStatus({ adAccountId: cleaned.adAccountId });
    } catch (err: any) {
      toast({
        title: 'Save Failed',
        description: err?.message || 'Could not save Meta settings.',
        variant: 'destructive',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const toggleBuiltInPhoto = (photo: (typeof BUILT_IN_SITE_PHOTOS)[number]) => {
    setSelectedPhotos((prev) => {
      const exists = prev.some((p) => p.id === photo.id);
      if (exists) {
        return prev.filter((p) => p.id !== photo.id);
      }
      if (prev.length >= 10) {
        toast({ title: 'Maximum 10 photos per post' });
        return prev;
      }
      return [
        ...prev,
        {
          id: photo.id,
          label: photo.label,
          publicUrl: photo.publicUrl,
          url1x1: photo.url1x1,
          url4x5: photo.url4x5,
          previewUrl: photo.previewPath,
          preview1x1: photo.preview1x1,
          preview4x5: photo.preview4x5,
          isBuiltIn: true,
        },
      ];
    });
  };

  /**
   * Automatically builds BOTH Instagram-safe 1:1 (1080x1080) and 4:5 (1080x1350)
   * center-cropped JPEGs (plus original) for every uploaded photo so Instagram
   * aspect ratio errors (code 36003/2207009) never happen!
   */
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !firebaseApp) return;
    setIsUploadingPhotos(true);
    try {
      const storage = getStorage(firebaseApp);
      const uploaded: SelectedPhoto[] = [];

      for (const file of files.slice(0, 10 - selectedPhotos.length)) {
        const stamp = Date.now();
        const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');

        const [blob1x1, blob4x5] = await Promise.all([
          renderCroppedJpegBlob(file, 1080, 1080),
          renderCroppedJpegBlob(file, 1080, 1350),
        ]);

        const ref1x1 = ref(storage, `portfolio/meta-posts/${stamp}_${baseName}_1x1.jpg`);
        const ref4x5 = ref(storage, `portfolio/meta-posts/${stamp}_${baseName}_4x5.jpg`);
        const refOrig = ref(storage, `portfolio/meta-posts/${stamp}_${baseName}_orig.jpg`);

        await Promise.all([
          uploadBytes(ref1x1, blob1x1, { contentType: 'image/jpeg' }),
          uploadBytes(ref4x5, blob4x5, { contentType: 'image/jpeg' }),
          uploadBytes(refOrig, file, { contentType: file.type || 'image/jpeg' }),
        ]);

        const [url1x1, url4x5, urlOrig] = await Promise.all([
          getDownloadURL(ref1x1),
          getDownloadURL(ref4x5),
          getDownloadURL(refOrig),
        ]);

        uploaded.push({
          id: `up-${stamp}-${baseName}`,
          label: file.name,
          publicUrl: urlOrig,
          url1x1,
          url4x5,
          previewUrl: urlOrig,
          preview1x1: url1x1,
          preview4x5: url4x5,
          isBuiltIn: false,
        });
      }

      setSelectedPhotos((prev) => [...prev, ...uploaded]);
      toast({
        title: `${uploaded.length} photo(s) auto-formatted for FB & IG`,
        description: 'Built exact 1:1 (1080×1080) & 4:5 (1080×1350) Instagram-safe versions.',
      });
    } catch (err: any) {
      toast({
        title: 'Upload failed',
        description: err?.message || 'Could not auto-crop and upload photo.',
        variant: 'destructive',
      });
    } finally {
      setIsUploadingPhotos(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleReelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !firebaseApp) return;

    const maxBytes = 100 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast({
        title: 'Video too large',
        description: 'Please upload an MP4 or MOV Reel under 100 MB (9:16 vertical recommended).',
        variant: 'destructive',
      });
      if (reelInputRef.current) reelInputRef.current.value = '';
      return;
    }

    setIsUploadingReel(true);
    try {
      const storage = getStorage(firebaseApp);
      const stamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const reelRef = ref(storage, `portfolio/meta-reels/${stamp}_${safeName}`);
      await uploadBytes(reelRef, file, { contentType: file.type || 'video/mp4' });
      const downloadUrl = await getDownloadURL(reelRef);
      setReelVideoUrl(downloadUrl);
      setReelFileName(file.name);
      toast({
        title: 'Reel Video Ready!',
        description: `${file.name} uploaded. Ready to publish to Facebook & Instagram Reels.`,
      });
    } catch (err: any) {
      toast({
        title: 'Reel upload failed',
        description: err?.message || 'Could not upload video to Storage.',
        variant: 'destructive',
      });
    } finally {
      setIsUploadingReel(false);
      if (reelInputRef.current) reelInputRef.current.value = '';
    }
  };

  const handlePublishNow = async () => {
    if (postMode === 'reel') {
      if (!reelVideoUrl) {
        toast({
          title: 'Upload a Reel video first (MP4/MOV)',
          variant: 'destructive',
        });
        return;
      }
      setIsPublishing(true);
      setLastPublishResult(null);
      try {
        const res = await fetch('/api/meta/publish', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-auth': getAdminAuthHeader(),
          },
          body: JSON.stringify({
            mediaType: 'reel',
            videoUrl: reelVideoUrl,
            caption: caption.trim(),
            publishFacebook,
            publishInstagram,
            pageId: metaConfig.pageId,
            instagramAccountId: metaConfig.instagramAccountId,
          }),
        });
        const json = await res.json();
        setLastPublishResult(json.results || null);

        if (!res.ok || !json.ok) {
          toast({
            title: 'Reel publishing failed',
            description: json.error || 'Check Meta token permissions or video format (MP4 H.264 9:16).',
            variant: 'destructive',
          });
        } else {
          toast({
            title: 'Reel Published to Meta!',
            description:
              [
                json.results?.facebook?.ok ? 'Facebook Reel ✓' : null,
                json.results?.instagram?.ok ? 'Instagram Reel ✓' : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'Reel is live!',
          });
          await loadMetaStatus();
        }
      } catch (err: any) {
        toast({
          title: 'Network error',
          description: err?.message || 'Could not publish Reel.',
          variant: 'destructive',
        });
      } finally {
        setIsPublishing(false);
      }
      return;
    }

    if (!caption.trim() && selectedPhotos.length === 0) {
      toast({ title: 'Add a caption or at least 1 photo first', variant: 'destructive' });
      return;
    }

    // If Instagram is selected while ratio is 'original', automatically use 1:1 for safety
    const effectiveRatio: MetaAspectRatio =
      publishInstagram && aspectRatio === 'original' ? '1:1' : aspectRatio;

    setIsPublishing(true);
    setLastPublishResult(null);
    try {
      const formattedUrls = selectedPhotos.map((p) => getPhotoUrlForRatio(p, effectiveRatio));

      const res = await fetch('/api/meta/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-auth': getAdminAuthHeader(),
        },
        body: JSON.stringify({
          mediaType: 'photo',
          caption: caption.trim(),
          imageUrls: formattedUrls,
          publishFacebook,
          publishInstagram,
          pageId: metaConfig.pageId,
          instagramAccountId: metaConfig.instagramAccountId,
        }),
      });
      const json = await res.json();
      setLastPublishResult(json.results || null);

      if (!res.ok || !json.ok) {
        toast({
          title: 'Publishing failed',
          description: json.error || 'Check Meta token permissions.',
          variant: 'destructive',
        });
      } else {
        if (json.results?.facebook?.postId) {
          setSelectedPostId(json.results.facebook.postId);
        }
        toast({
          title: 'Published to Meta!',
          description:
            [
              json.results?.facebook?.ok ? 'Facebook ✓' : null,
              json.results?.instagram?.ok ? `Instagram (${effectiveRatio}) ✓` : null,
            ]
              .filter(Boolean)
              .join(' · ') || 'Post live!',
        });
        await loadMetaStatus();
      }
    } catch (err: any) {
      toast({
        title: 'Network error',
        description: err?.message || 'Could not publish post.',
        variant: 'destructive',
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const toggleCorridor = (id: string) => {
    setCorridorIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSearchLocations = async () => {
    const q = locQuery.trim();
    if (q.length < 2) {
      toast({ title: 'Type at least 2 letters (e.g. Kikuyu, Nakuru, UK)' });
      return;
    }
    setLocSearching(true);
    try {
      const res = await fetch(`/api/meta/locations?q=${encodeURIComponent(q)}`, {
        headers: { 'x-admin-auth': getAdminAuthHeader() },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({
          title: 'Location search failed',
          description: json.error || 'Could not search Meta locations.',
          variant: 'destructive',
        });
        setLocResults([]);
      } else {
        setLocResults(json.locations || []);
        if (!json.locations?.length) {
          toast({ title: `No Meta locations found for "${q}"` });
        }
      }
    } catch {
      toast({ title: 'Search error', variant: 'destructive' });
    } finally {
      setLocSearching(false);
    }
  };

  const addCustomLocation = (loc: CustomMetaLocation) => {
    const withRadius: CustomMetaLocation = {
      ...loc,
      radiusKm: loc.type === 'city' ? Math.max(10, Number(locRadiusKm) || 20) : undefined,
    };
    setCustomLocations((prev) => {
      if (prev.some((x) => x.key === withRadius.key && x.type === withRadius.type)) return prev;
      return [...prev, withRadius];
    });
    setLocResults([]);
    setLocQuery('');
  };

  const removeCustomLocation = (key: string, type: string) => {
    setCustomLocations((prev) => prev.filter((x) => !(x.key === key && x.type === type)));
  };

  const handleLaunchAd = async () => {
    if (corridorIds.length === 0 && customLocations.length === 0) {
      toast({ title: 'Select or add at least 1 target location', variant: 'destructive' });
      return;
    }
    setIsLaunchingAd(true);
    setLastAdLaunch(null);
    try {
      const chosenPost = statusData?.recentPosts?.find((p) => p.id === selectedPostId);
      const res = await fetch('/api/meta/ads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-auth': getAdminAuthHeader(),
        },
        body: JSON.stringify({
          campaignName: campaignName.trim() || `SilaPrecast WhatsApp Slabs`,
          postId: selectedPostId || undefined,
          fallbackMessage: chosenPost?.message || caption.trim(),
          fallbackImageUrl:
            chosenPost?.fullPicture ||
            (selectedPhotos[0] ? getPhotoUrlForRatio(selectedPhotos[0], '1:1') : undefined) ||
            BUILT_IN_SITE_PHOTOS[0].url1x1,
          dailyBudgetKes: Number(dailyBudgetKes) || 300,
          durationDays: durationDays === '0' ? undefined : Number(durationDays),
          ageMin: Number(ageMin) || 26,
          ageMax: Number(ageMax) || 60,
          corridorIds,
          customLocations,
          launchStatus,
          pageId: metaConfig.pageId,
          instagramAccountId: metaConfig.instagramAccountId,
          adAccountId: metaConfig.adAccountId,
          whatsappNumber: metaConfig.whatsappNumber,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({
          title: 'Ad Launch Failed',
          description: json.error || 'Meta rejected the campaign request.',
          variant: 'destructive',
        });
      } else {
        setLastAdLaunch(json);
        toast({
          title:
            json.status === 'ACTIVE'
              ? 'WhatsApp Ad Launched Live!'
              : 'WhatsApp Ad Created (Paused Draft)',
          description: `KES ${json.dailyBudgetKes}/day · Campaign #${json.campaignId}`,
        });
        await loadMetaStatus();
      }
    } catch (err: any) {
      toast({
        title: 'Network error',
        description: err?.message || 'Could not launch ad.',
        variant: 'destructive',
      });
    } finally {
      setIsLaunchingAd(false);
    }
  };

  const handleToggleObject = async (objectId: string, name: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    setTogglingObjectId(objectId);
    try {
      const res = await fetch('/api/meta/ads', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-auth': getAdminAuthHeader(),
        },
        body: JSON.stringify({ objectId, status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({
          title: 'Update failed',
          description: json.error || 'Could not update status on Meta.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: nextStatus === 'ACTIVE' ? 'Resumed Live on Meta' : 'Paused on Meta',
          description: name,
        });
        await loadMetaStatus();
      }
    } finally {
      setTogglingObjectId(null);
    }
  };

  const handleDeleteObject = async (objectId: string, name: string, kind: 'Ad' | 'Campaign') => {
    setDeletingObjectId(objectId);
    try {
      const res = await fetch('/api/meta/ads', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-auth': getAdminAuthHeader(),
        },
        body: JSON.stringify({ objectId }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({
          title: `Delete ${kind} failed`,
          description: json.error || 'Meta could not delete this item.',
          variant: 'destructive',
        });
      } else {
        setConfirmDeleteId(null);
        toast({
          title: `${kind} Deleted from Meta`,
          description: name,
        });
        await loadMetaStatus();
      }
    } catch (err: any) {
      toast({
        title: 'Network error',
        description: err?.message || `Could not delete ${kind.toLowerCase()}.`,
        variant: 'destructive',
      });
    } finally {
      setDeletingObjectId(null);
    }
  };

  const handleLogAdTopUp = async () => {
    if (!firestore) return;
    const amt = Number(topUpAmountKes);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast({ title: 'Enter a valid KES amount', variant: 'destructive' });
      return;
    }
    setIsLoggingTopUp(true);
    try {
      const refNote = topUpReference.trim() ? ` · Ref: ${topUpReference.trim()}` : '';
      await addDoc(collection(firestore, 'finances'), {
        type: 'expense',
        category: 'Marketing & Ads',
        amount: amt,
        description: `Meta Ads Prepaid Top-Up (${statusData?.adAccount?.name || metaConfig.adAccountId})${refNote}`,
        date: new Date().toISOString().slice(0, 10),
        status: 'approved',
        createdAt: serverTimestamp(),
      });
      toast({
        title: 'Ad Top-Up Logged in Finances',
        description: `Recorded ${currency} ${amt.toLocaleString()} under Marketing & Ads.`,
      });
      setTopUpReference('');
      setShowLogTopUp(false);
    } catch (err: any) {
      toast({
        title: 'Could not log top-up',
        description: err?.message || 'Firestore write failed.',
        variant: 'destructive',
      });
    } finally {
      setIsLoggingTopUp(false);
    }
  };

  const isConnected = Boolean(statusData?.configured);
  const insights = statusData?.accountInsights;
  const currency = statusData?.adAccount?.currency || 'KES';
  const visibleCorridors = showAllCorridors
    ? KENYA_DELIVERY_CORRIDORS
    : KENYA_DELIVERY_CORRIDORS.slice(0, 6);
  const totalTargetLocations = corridorIds.length + customLocations.length;

  const activeAdsCount = (statusData?.ads || []).filter((a) => a.effectiveStatus === 'ACTIVE').length;
  const activeCampaignsCount = (statusData?.campaigns || []).filter(
    (c) => c.effectiveStatus === 'ACTIVE'
  ).length;

  const datePresetLabel: Record<MetaDatePreset, string> = {
    today: 'Today',
    last_7d: 'Last 7 Days',
    last_30d: 'Last 30 Days',
    maximum: 'All Time',
  };

  return (
    <div className="space-y-6">
      {/* Top Meta Connection Status Banner */}
      <Card className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-slate-50 via-white to-sky-50/40 border-b border-slate-100">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Rocket className="h-4 w-4 text-[#095388]" />
                Meta 1-Click Publisher, Ad Launcher &amp; Performance Center
              </h3>
              {statusLoading ? (
                <Badge className="bg-slate-100 text-slate-600 border-0 text-[10px]">
                  <Loader2 className="h-3 w-3 animate-spin mr-1" /> Syncing Meta...
                </Badge>
              ) : isConnected ? (
                <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                  <CheckCircle2 className="h-3 w-3 mr-1" /> Meta API Connected
                </Badge>
              ) : (
                <Badge className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                  <KeyRound className="h-3 w-3 mr-1" /> Token Needed
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Auto-formats photos to Instagram ratios, posts in 1 click, targets custom towns, and lets you monitor &amp; pause ads right here.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenWhatsAppAi && (
              <Button
                size="sm"
                onClick={onOpenWhatsAppAi}
                className="h-8 text-xs font-bold rounded-xl gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp AI Inbox
                {waOverview && (waOverview.unreadCount > 0 || waOverview.draftsCount > 0) && (
                  <span className="ml-0.5 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-black">
                    {waOverview.draftsCount > 0
                      ? `${waOverview.draftsCount} drafts`
                      : `${waOverview.unreadCount} new`}
                  </span>
                )}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowConfigDrawer((v) => !v)}
              className="h-8 text-xs font-bold rounded-xl gap-1.5"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Account IDs
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadMetaStatus()}
              disabled={statusLoading}
              className="h-8 text-xs font-bold rounded-xl gap-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        <CardContent className="p-4 sm:p-5 space-y-4">
          {isConnected ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Facebook Page
                </span>
                {statusData?.page ? (
                  <p className="font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    {statusData.page.name}
                  </p>
                ) : (
                  <p className="text-rose-600 font-semibold mt-0.5 text-[11px]">
                    {statusData?.pageError || 'Page not linked'}
                  </p>
                )}
                <span className="text-[10px] font-mono text-slate-400">ID: {metaConfig.pageId}</span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Instagram Business
                </span>
                <p className="font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  @{statusData?.instagram?.username || 'silaprecast'}
                </p>
                <span className="text-[10px] font-mono text-slate-400">
                  Auto-Crop: 1:1 / 4:5 Active
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Meta Ad Account
                </span>
                {statusData?.adAccount ? (
                  <>
                    <p className="font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                      {statusData.adAccount.accountStatus === 1 ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      )}
                      {statusData.adAccount.name} ({currency})
                    </p>
                    <span
                      className={`text-[10px] font-bold ${
                        statusData.adAccount.accountStatus === 1
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {statusData.adAccount.statusLabel} · {activeAdsCount} active ad
                      {activeAdsCount === 1 ? '' : 's'}
                    </span>
                  </>
                ) : (
                  <p className="text-rose-600 font-semibold mt-0.5 text-[11px]">
                    {statusData?.adAccountError || 'Ad account not linked'}
                  </p>
                )}
              </div>

              <div
                onClick={() => onOpenWhatsAppAi && onOpenWhatsAppAi()}
                className={`rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 ${
                  onOpenWhatsAppAi ? 'cursor-pointer hover:bg-emerald-50 transition-colors' : ''
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                  WhatsApp AI Closer (End-to-End)
                </span>
                <p className="font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  {waOverview?.fromNumber || '+254185218251'}
                </p>
                <span className="text-[10px] font-bold text-emerald-800">
                  {waOverview?.activeProvider === 'ycloud'
                    ? 'YCloud Coexistence'
                    : waOverview?.activeProvider === 'meta_cloud'
                    ? 'Meta Cloud API'
                    : 'AI Ready'}{' '}
                  · Mode:{' '}
                  {waOverview?.aiMode === 'autopilot'
                    ? 'Auto-Pilot'
                    : waOverview?.aiMode === 'copilot'
                    ? 'Stealth Copilot'
                    : 'Manual'}{' '}
                  → Auto PDF Quote
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
              <p className="font-bold">
                Add <code className="font-mono">META_ACCESS_TOKEN</code> on the server to activate live Meta posting &amp; ads.
              </p>
            </div>
          )}

          {/* Collapsible Account IDs Drawer */}
          {showConfigDrawer && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">
                  Connected Meta Asset IDs (Saved to Firestore — No Secrets Stored Here)
                </span>
                <button
                  type="button"
                  onClick={() => setShowConfigDrawer(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 block">Facebook Page ID</label>
                  <Input
                    value={metaConfig.pageId}
                    onChange={(e) => setMetaConfig((p) => ({ ...p, pageId: e.target.value }))}
                    className="h-8 text-xs font-mono bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 block">Instagram Account ID</label>
                  <Input
                    value={metaConfig.instagramAccountId}
                    onChange={(e) =>
                      setMetaConfig((p) => ({ ...p, instagramAccountId: e.target.value }))
                    }
                    className="h-8 text-xs font-mono bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 block">Meta Ad Account ID</label>
                  <Input
                    value={metaConfig.adAccountId}
                    onChange={(e) =>
                      setMetaConfig((p) => ({ ...p, adAccountId: e.target.value }))
                    }
                    className="h-8 text-xs font-mono bg-white"
                  />
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {KNOWN_AD_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => setMetaConfig((p) => ({ ...p, adAccountId: acc.id }))}
                        className={`text-[10px] px-1.5 py-0.5 rounded border ${
                          metaConfig.adAccountId === acc.id
                            ? 'bg-[#095388] text-white border-[#095388]'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {acc.label.split(' ')[0]} ({acc.id.slice(-4)})
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 block">WhatsApp Business No.</label>
                  <Input
                    value={metaConfig.whatsappNumber}
                    onChange={(e) =>
                      setMetaConfig((p) => ({ ...p, whatsappNumber: e.target.value }))
                    }
                    className="h-8 text-xs font-mono bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  onClick={handleSaveMetaSettings}
                  disabled={savingConfig}
                  className="bg-[#095388] hover:bg-[#073F68] text-white text-xs font-bold h-8 rounded-lg"
                >
                  {savingConfig ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                  Save Account IDs
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* LIVE AD PERFORMANCE & PAUSE/RESUME DASHBOARD (Prominent Right Below Status!) */}
      {isConnected && (
        <Card className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
          <CardHeader className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-black text-slate-900 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#095388]" />
                Live Ad Performance &amp; Pause / Resume Controls ({datePresetLabel[datePreset]})
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Real-time Meta spend, reach, clicks, and WhatsApp conversations — pause or resume any ad or campaign in 1 click.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Date Range Selector */}
              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                {(['today', 'last_7d', 'last_30d', 'maximum'] as MetaDatePreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDatePreset(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      datePreset === preset
                        ? 'bg-[#095388] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {datePresetLabel[preset]}
                  </button>
                ))}
              </div>

              <a
                href={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${metaConfig.adAccountId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-[#095388] hover:underline flex items-center gap-1 px-2"
              >
                Ads Manager <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </CardHeader>

          {/* Prepaid Ad Wallet & Add Funds Bar */}
          {statusData?.adAccount && (
            <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-emerald-50/90 via-white to-sky-50/60 border-b border-slate-100 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/10 border border-emerald-200 flex items-center justify-center shrink-0">
                    <CreditCard className="h-5 w-5 text-emerald-700" />
                  </div>
                  <div className="text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-slate-900 text-sm">
                        {statusData.adAccount.availableBalanceDisplay ||
                          `${currency} ${(statusData.adAccount.balanceKes || 0).toLocaleString()}`}
                      </span>
                      {statusData.adAccount.isPrepayAccount && (
                        <Badge className="bg-emerald-100 text-emerald-800 border-0 text-[10px] font-bold">
                          Prepaid M-Pesa / Card Wallet
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Lifetime Spent:{' '}
                      <strong className="font-mono text-slate-700">
                        {currency}{' '}
                        {(statusData.adAccount.amountSpentKes || 0).toLocaleString('en-KE', {
                          maximumFractionDigits: 2,
                        })}
                      </strong>{' '}
                      · Meta processes M-Pesa &amp; card top-ups securely on Meta Billing Hub.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={
                      statusData.adAccount.billingTopUpUrl ||
                      `https://business.facebook.com/billing_hub/accounts/details?asset_id=${metaConfig.adAccountId}&payment_account_id=${metaConfig.adAccountId}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-colors"
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    Add Funds (M-Pesa / Card)
                    <ExternalLink className="h-3 w-3 opacity-85" />
                  </a>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowLogTopUp((v) => !v)}
                    className="h-8 text-xs font-bold rounded-xl gap-1 bg-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Log Top-Up in Finances
                  </Button>
                </div>
              </div>

              {showLogTopUp && (
                <div className="rounded-xl border border-emerald-200 bg-white p-3 flex flex-wrap items-end gap-2.5 text-xs">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block text-[11px]">
                      Top-Up Amount ({currency})
                    </label>
                    <Input
                      type="number"
                      min="100"
                      step="100"
                      value={topUpAmountKes}
                      onChange={(e) => setTopUpAmountKes(e.target.value)}
                      className="h-8 w-36 font-mono font-bold text-xs"
                    />
                  </div>
                  <div className="space-y-1 flex-1 min-w-[180px]">
                    <label className="font-bold text-slate-700 block text-[11px]">
                      M-Pesa Code / Note (optional)
                    </label>
                    <Input
                      value={topUpReference}
                      onChange={(e) => setTopUpReference(e.target.value)}
                      placeholder="e.g. UCD78K91PL · M-Pesa top-up"
                      className="h-8 text-xs"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleLogAdTopUp}
                    disabled={isLoggingTopUp}
                    className="h-8 bg-[#095388] hover:bg-[#073F68] text-white text-xs font-bold rounded-lg"
                  >
                    {isLoggingTopUp ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                    ) : null}
                    Save to Finances
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowLogTopUp(false)}
                    className="h-8 text-xs text-slate-500"
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Top KPI Summary Cards */}
          <div className="p-4 sm:p-5 bg-slate-50/70 border-b border-slate-100 grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                <Wallet className="h-3 w-3 text-[#095388]" /> Total Spend
              </span>
              <p className="font-mono text-lg font-black text-slate-950 mt-1">
                {currency} {(insights?.spend || 0).toLocaleString('en-KE', { maximumFractionDigits: 0 })}
              </p>
              <span className="text-[10px] text-slate-500">
                {activeCampaignsCount} active campaign{activeCampaignsCount === 1 ? '' : 's'}
              </span>
            </div>

            <div className="bg-emerald-50/80 rounded-xl border border-emerald-200 p-3">
              <span className="text-[10px] font-bold uppercase text-emerald-700 flex items-center gap-1">
                <MessageCircle className="h-3 w-3 text-emerald-600" /> WhatsApp Chats
              </span>
              <p className="font-mono text-lg font-black text-emerald-900 mt-1">
                {(insights?.conversations || 0).toLocaleString()}
              </p>
              <span className="text-[10px] font-semibold text-emerald-700">
                {insights?.costPerConversation != null
                  ? `${currency} ${Math.round(insights.costPerConversation)} / chat`
                  : 'Waiting for chats'}
              </span>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                <Eye className="h-3 w-3 text-sky-600" /> Reach / Impr.
              </span>
              <p className="font-mono text-lg font-black text-slate-950 mt-1">
                {(insights?.reach || 0).toLocaleString()}
              </p>
              <span className="text-[10px] text-slate-500">
                {(insights?.impressions || 0).toLocaleString()} impressions
              </span>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                <MousePointerClick className="h-3 w-3 text-amber-500" /> Clicks &amp; CTR
              </span>
              <p className="font-mono text-lg font-black text-slate-950 mt-1">
                {(insights?.clicks || 0).toLocaleString()}
              </p>
              <span className="text-[10px] text-slate-500">
                {(insights?.ctr || 0).toFixed(2)}% CTR
                {insights?.cpc ? ` · ${currency} ${insights.cpc.toFixed(1)}/click` : ''}
              </span>
            </div>

            <div className="bg-slate-900 text-white rounded-xl p-3 col-span-2 md:col-span-1">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Running Right Now
              </span>
              <p className="font-mono text-lg font-black text-emerald-400 mt-1">
                {activeAdsCount} Active Ad{activeAdsCount === 1 ? '' : 's'}
              </p>
              <span className="text-[10px] text-slate-300">
                {(statusData?.ads || []).length} total ads · {(statusData?.campaigns || []).length} campaigns
              </span>
            </div>
          </div>

          {/* Toggle Between Individual Ads & Campaigns */}
          <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setPerfView('ads')}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                  perfView === 'ads'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Individual Ads ({(statusData?.ads || []).length})
              </button>
              <button
                type="button"
                onClick={() => setPerfView('campaigns')}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                  perfView === 'campaigns'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Campaigns ({(statusData?.campaigns || []).length})
              </button>
            </div>
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              Click <strong>Pause</strong> on any active ad or campaign to stop spend immediately.
            </span>
          </div>

          <CardContent className="p-0 max-h-[420px] overflow-y-auto">
            {perfView === 'ads' ? (
              (statusData?.ads || []).length === 0 ? (
                <p className="p-5 text-xs text-slate-500 italic">
                  No individual ads found yet on act_{metaConfig.adAccountId}. Launch one below!
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {(statusData?.ads || []).map((ad) => {
                    const isActive = ad.status === 'ACTIVE';
                    return (
                      <div
                        key={ad.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-slate-50/70"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {ad.thumbnailUrl ? (
                            <img
                              src={ad.thumbnailUrl}
                              alt={ad.name}
                              className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                              <ImageIcon className="h-5 w-5 text-slate-400" />
                            </div>
                          )}
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900 truncate">{ad.name}</span>
                              <Badge
                                className={`text-[10px] font-bold border-0 ${
                                  ad.effectiveStatus === 'ACTIVE'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : ad.effectiveStatus.includes('ISSUE') ||
                                      ad.effectiveStatus.includes('DISAPPROVED')
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {ad.effectiveStatus}
                              </Badge>
                            </div>
                            <p className="text-[10.5px] text-slate-500 truncate">
                              Campaign: <strong>{ad.campaignName}</strong>
                              {ad.dailyBudgetKes ? ` · ${currency} ${ad.dailyBudgetKes}/day` : ''}
                            </p>
                            <p className="text-[11px] text-slate-600 font-mono">
                              Spend: {currency} {ad.spend.toLocaleString('en-KE', { maximumFractionDigits: 0 })} · Reach: {ad.reach.toLocaleString()} · Clicks: {ad.clicks.toLocaleString()} ({ad.ctr.toFixed(1)}%)
                              {ad.costPerConversation != null
                                ? ` · ${currency} ${Math.round(ad.costPerConversation)}/chat`
                                : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 justify-end">
                          <div className="text-right mr-1">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">
                              WhatsApp Chats
                            </span>
                            <span className="font-mono font-black text-sm text-emerald-700">
                              {ad.conversations}
                            </span>
                          </div>
                          <Button
                            size="sm"
                            variant={isActive ? 'outline' : 'default'}
                            onClick={() => handleToggleObject(ad.id, ad.name, ad.status)}
                            disabled={togglingObjectId === ad.id || deletingObjectId === ad.id}
                            className={`h-8 text-xs font-bold rounded-lg gap-1.5 ${
                              isActive
                                ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                          >
                            {togglingObjectId === ad.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : isActive ? (
                              <Pause className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                            {isActive ? 'Pause Ad' : 'Resume Ad'}
                          </Button>
                          {confirmDeleteId === ad.id ? (
                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleDeleteObject(ad.id, ad.name, 'Ad')}
                                disabled={deletingObjectId === ad.id}
                                className="h-8 text-[11px] font-bold rounded-lg px-2.5 gap-1"
                              >
                                {deletingObjectId === ad.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3 w-3" />
                                )}
                                Confirm?
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-8 px-2 text-[11px] text-slate-500"
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setConfirmDeleteId(ad.id)}
                              disabled={togglingObjectId === ad.id || deletingObjectId === ad.id}
                              title="Delete Ad from Meta"
                              className="h-8 px-2.5 text-xs font-bold rounded-lg border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (statusData?.campaigns || []).length === 0 ? (
              <p className="p-5 text-xs text-slate-500 italic">
                No campaigns found on act_{metaConfig.adAccountId}.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {(statusData?.campaigns || []).map((c) => {
                  const isActive = c.status === 'ACTIVE';
                  return (
                    <div
                      key={c.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-slate-50/70"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 truncate">{c.name}</span>
                          <Badge
                            className={`text-[10px] font-bold border-0 ${
                              c.effectiveStatus === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {c.effectiveStatus}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-slate-600 font-mono">
                          Spend: {currency} {c.spend.toLocaleString('en-KE', { maximumFractionDigits: 0 })} · Reach: {c.reach.toLocaleString()} · Impr: {c.impressions.toLocaleString()} · Clicks: {c.clicks.toLocaleString()} ({c.ctr.toFixed(1)}%)
                          {c.costPerConversation != null
                            ? ` · ${currency} ${Math.round(c.costPerConversation)}/chat`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 justify-end">
                        <div className="text-right mr-1">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">
                            WhatsApp Chats
                          </span>
                          <span className="font-mono font-black text-sm text-emerald-700">
                            {c.conversations}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          variant={isActive ? 'outline' : 'default'}
                          onClick={() => handleToggleObject(c.id, c.name, c.status)}
                          disabled={togglingObjectId === c.id || deletingObjectId === c.id}
                          className={`h-8 text-xs font-bold rounded-lg gap-1.5 ${
                            isActive
                              ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {togglingObjectId === c.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isActive ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                          {isActive ? 'Pause Campaign' : 'Resume Campaign'}
                        </Button>
                        {confirmDeleteId === c.id ? (
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleDeleteObject(c.id, c.name, 'Campaign')}
                              disabled={deletingObjectId === c.id}
                              className="h-8 text-[11px] font-bold rounded-lg px-2.5 gap-1"
                            >
                              {deletingObjectId === c.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2 className="h-3 w-3" />
                              )}
                              Confirm?
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-8 px-2 text-[11px] text-slate-500"
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmDeleteId(c.id)}
                            disabled={togglingObjectId === c.id || deletingObjectId === c.id}
                            title="Delete Campaign from Meta"
                            className="h-8 px-2.5 text-xs font-bold rounded-lg border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Main Two-Column Action Grid: Left = 1-Click Post Publisher, Right = 1-Click WhatsApp Ad Launcher */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: 1-CLICK POST PUBLISHER WITH AUTO ASPECT RATIO BUILDER */}
        <Card className="xl:col-span-6 bg-white border border-slate-200/80 rounded-2xl shadow-xs">
          <CardHeader className="p-5 border-b border-slate-100">
            <CardTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <Send className="h-4 w-4 text-[#095388]" />
              1. One-Click Post to Facebook &amp; Instagram
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Automatically builds photos to exact Instagram &amp; Facebook ratios (`1:1` or `4:5`) so multi-photo carousels publish cleanly every time.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-5 space-y-4 text-xs">
            {/* Post Format Switcher: Photo Post vs Video Reel (9:16) */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setPostMode('photo')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                  postMode === 'photo'
                    ? 'bg-[#095388] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Photo / Carousel Post
              </button>
              <button
                type="button"
                onClick={() => setPostMode('reel')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                  postMode === 'reel'
                    ? 'bg-[#095388] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                Video Reel (9:16)
              </button>
            </div>

            {/* Platform Toggles */}
            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={publishFacebook}
                  onChange={(e) => setPublishFacebook(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Facebook {postMode === 'reel' ? 'Reels' : '(SilaPrecast & Ecoslabs)'}
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={publishInstagram}
                  onChange={(e) => setPublishInstagram(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Instagram {postMode === 'reel' ? 'Reels (@silaprecast)' : '(@silaprecast)'}
              </label>
            </div>

            {/* Auto Aspect Ratio Selector (Photo Mode Only) */}
            {postMode === 'photo' && (
              <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3 space-y-2">
                <span className="font-bold text-slate-800 text-[11px] flex items-center gap-1.5">
                  <Crop className="h-3.5 w-3.5 text-[#095388]" />
                  Auto-Build Photo Aspect Ratio (Prevents Instagram Rejections)
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: '1:1' as const, label: '1:1 Square', sub: '1080×1080 · FB + IG' },
                    { id: '4:5' as const, label: '4:5 Portrait', sub: '1080×1350 · Tall Feed' },
                    { id: 'original' as const, label: 'Original', sub: 'Raw size (FB only)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAspectRatio(opt.id)}
                      className={`p-2 rounded-lg border text-left transition-all ${
                        aspectRatio === opt.id
                          ? 'bg-[#095388] text-white border-[#095388]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <span className="font-bold text-[11px] block">{opt.label}</span>
                      <span
                        className={`text-[9.5px] block ${
                          aspectRatio === opt.id ? 'text-sky-100' : 'text-slate-500'
                        }`}
                      >
                        {opt.sub}
                      </span>
                    </button>
                  ))}
                </div>
                {publishInstagram && aspectRatio === 'original' && (
                  <p className="text-[10.5px] text-amber-800 font-semibold">
                    Instagram requires uniform 1:1 or 4:5 ratios — publishing will automatically use 1:1 Square so Instagram succeeds!
                  </p>
                )}
              </div>
            )}

            {/* Quick Winning Templates */}
            <div className="space-y-1.5">
              <span className="font-bold text-slate-700 block flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Quick High-Converting Templates
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CAPTION_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setCaption(tpl.caption)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#095388] hover:text-[#095388] font-semibold text-[11px] transition-colors"
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Post Caption */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-700">Post Caption</label>
                <span className="text-[10px] text-slate-400 font-mono">
                  {caption.length} chars
                </span>
              </div>
              <Textarea
                rows={7}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write your EcoSlabs post starting with Save up to 40% on your slab!..."
                className="text-xs leading-relaxed bg-slate-50/60"
              />
            </div>

            {/* Media Section: Either Video Reel Uploader OR Site Photos Selector */}
            {postMode === 'reel' ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-bold text-slate-700 flex items-center gap-1.5">
                    <Film className="h-3.5 w-3.5 text-[#095388]" />
                    Vertical Reel Video (MP4 / MOV · 9:16 · up to 100 MB)
                  </label>
                  <div>
                    <input
                      ref={reelInputRef}
                      type="file"
                      accept="video/mp4,video/quicktime,video/*"
                      onChange={handleReelUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => reelInputRef.current?.click()}
                      disabled={isUploadingReel}
                      className="h-7 text-[11px] font-bold rounded-lg gap-1"
                    >
                      {isUploadingReel ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Upload className="h-3 w-3" />
                      )}
                      {isUploadingReel
                        ? 'Uploading Video...'
                        : reelVideoUrl
                        ? 'Replace Reel Video'
                        : 'Upload Reel Video'}
                    </Button>
                  </div>
                </div>

                {reelVideoUrl ? (
                  <div className="rounded-xl border border-emerald-200 bg-slate-950 p-3 flex flex-col items-center gap-2 relative">
                    <button
                      type="button"
                      onClick={() => {
                        setReelVideoUrl('');
                        setReelFileName('');
                      }}
                      className="absolute top-2 right-2 bg-black/70 hover:bg-black text-white rounded-full p-1"
                      title="Remove video"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                    <video
                      src={reelVideoUrl}
                      controls
                      playsInline
                      className="aspect-[9/16] max-h-64 rounded-lg bg-black shadow-md"
                    />
                    <span className="text-[11px] text-emerald-300 font-mono truncate max-w-full">
                      ✓ {reelFileName || 'Reel video ready'}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => reelInputRef.current?.click()}
                    disabled={isUploadingReel}
                    className="w-full rounded-xl border-2 border-dashed border-slate-300 hover:border-[#095388] bg-slate-50/70 hover:bg-sky-50/40 p-6 flex flex-col items-center justify-center gap-2 text-center transition-colors"
                  >
                    {isUploadingReel ? (
                      <Loader2 className="h-7 w-7 text-[#095388] animate-spin" />
                    ) : (
                      <Film className="h-7 w-7 text-[#095388]" />
                    )}
                    <span className="font-bold text-slate-800 text-xs">
                      {isUploadingReel
                        ? 'Uploading your Reel to Firebase Storage...'
                        : 'Click to upload a 9:16 site video (MP4 or MOV)'}
                    </span>
                    <span className="text-[10.5px] text-slate-500">
                      Publishes directly to Facebook Page Reels &amp; Instagram Reels (@silaprecast)
                    </span>
                  </button>
                )}
              </div>
            ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="font-bold text-slate-700 flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-[#095388]" />
                  Photos ({selectedPhotos.length} selected ·{' '}
                  {aspectRatio === 'original' ? 'Original' : `${aspectRatio} auto-framed`})
                </label>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingPhotos}
                    className="h-7 text-[11px] font-bold rounded-lg gap-1"
                  >
                    {isUploadingPhotos ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Upload className="h-3 w-3" />
                    )}
                    {isUploadingPhotos ? 'Formatting & Uploading...' : 'Upload & Auto-Crop'}
                  </Button>
                </div>
              </div>

              {/* Built-in Verified Site Photos Grid */}
              <div className="grid grid-cols-5 gap-2">
                {BUILT_IN_SITE_PHOTOS.map((photo) => {
                  const selIndex = selectedPhotos.findIndex((p) => p.id === photo.id);
                  const isSelected = selIndex >= 0;
                  const thumbSrc =
                    aspectRatio === '4:5'
                      ? photo.preview4x5
                      : aspectRatio === '1:1'
                      ? photo.preview1x1
                      : photo.previewPath;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => toggleBuiltInPhoto(photo)}
                      className={`relative rounded-lg overflow-hidden border-2 transition-all ${
                        aspectRatio === '4:5' ? 'aspect-[4/5]' : 'aspect-square'
                      } ${
                        isSelected
                          ? 'border-[#095388] ring-2 ring-[#095388]/20'
                          : 'border-slate-200 opacity-55 hover:opacity-100'
                      }`}
                      title={photo.label}
                    >
                      <img src={thumbSrc} alt={photo.label} className="w-full h-full object-cover" />
                      {isSelected && (
                        <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#095388] text-white text-[10px] font-black flex items-center justify-center shadow">
                          {selIndex + 1}
                        </span>
                      )}
                      <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] font-semibold px-1 py-0.5 truncate">
                        {photo.tag}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Newly Uploaded Custom Photos */}
              {selectedPhotos.some((p) => !p.isBuiltIn) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedPhotos
                    .filter((p) => !p.isBuiltIn)
                    .map((custom) => (
                      <div
                        key={custom.id}
                        className={`relative w-16 rounded-lg overflow-hidden border-2 border-emerald-500 ${
                          aspectRatio === '4:5' ? 'h-20' : 'h-16'
                        }`}
                      >
                        <img
                          src={getPhotoPreviewForRatio(custom, aspectRatio)}
                          alt={custom.label}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedPhotos((prev) => prev.filter((x) => x.id !== custom.id))
                          }
                          className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
            )}

            {/* Publish CTA */}
            <Button
              type="button"
              onClick={handlePublishNow}
              disabled={isPublishing || isUploadingReel || !isConnected}
              className="w-full h-11 bg-[#095388] hover:bg-[#073F68] text-white font-bold text-sm rounded-xl gap-2 shadow-sm"
            >
              {isPublishing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />{' '}
                  {postMode === 'reel' ? 'Publishing Reel to Meta...' : 'Publishing to Meta...'}
                </>
              ) : postMode === 'reel' ? (
                <>
                  <Film className="h-4 w-4" />
                  Publish Reel Now (FB + IG Reels)
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Publish Now ({selectedPhotos.length} Photo{selectedPhotos.length === 1 ? '' : 's'} ·{' '}
                  {publishInstagram && aspectRatio === 'original' ? '1:1 Auto' : aspectRatio})
                </>
              )}
            </Button>

            {/* Publish Feedback */}
            {lastPublishResult && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1.5 text-[11.5px]">
                {lastPublishResult.facebook && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800">
                      Facebook:{' '}
                      {lastPublishResult.facebook.ok ? (
                        <span className="text-emerald-700">Published ✓</span>
                      ) : (
                        <span className="text-rose-600">{lastPublishResult.facebook.error}</span>
                      )}
                    </span>
                    {lastPublishResult.facebook.permalinkUrl && (
                      <a
                        href={lastPublishResult.facebook.permalinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#095388] font-bold underline flex items-center gap-1"
                      >
                        View <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
                {lastPublishResult.instagram && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800">
                      Instagram:{' '}
                      {lastPublishResult.instagram.ok ? (
                        <span className="text-emerald-700">Published ✓</span>
                      ) : (
                        <span className="text-rose-600">{lastPublishResult.instagram.error}</span>
                      )}
                    </span>
                    {lastPublishResult.instagram.permalinkUrl && (
                      <a
                        href={lastPublishResult.instagram.permalinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#095388] font-bold underline flex items-center gap-1"
                      >
                        View <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
                {lastPublishResult.facebook?.postId && (
                  <p className="text-[10.5px] text-emerald-800 pt-1">
                    Auto-loaded into the <strong>Click-to-WhatsApp Ad Launcher</strong> on the right → ready to promote!
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* RIGHT COLUMN: 1-CLICK CLICK-TO-WHATSAPP AD LAUNCHER WITH CUSTOM LOCATION SEARCH */}
        <Card className="xl:col-span-6 bg-white border border-slate-200/80 rounded-2xl shadow-xs">
          <CardHeader className="p-5 border-b border-slate-100">
            <CardTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-emerald-600" />
              2. One-Click Click-to-WhatsApp Ad Launcher
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Target your Kenya delivery corridors plus search and add any extra town, county, or diaspora country before launching.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-5 space-y-4 text-xs">
            {/* Post Selector */}
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 block">
                Published Facebook Post to Promote
              </label>
              <select
                value={selectedPostId}
                onChange={(e) => setSelectedPostId(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800"
              >
                <option value="">
                  Use Composer Caption + Lead Photo (Create Fresh Ad Creative)
                </option>
                {(statusData?.recentPosts || []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.message.replace(/\s+/g, ' ').slice(0, 72)} ({p.createdTime.slice(0, 10)})
                  </option>
                ))}
              </select>
            </div>

            {/* Campaign Name */}
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 block">Campaign Name</label>
              <Input
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                className="h-9 text-xs bg-slate-50/60"
              />
            </div>

            {/* Budget & Duration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Daily Budget ({currency})</label>
                <Input
                  type="number"
                  min="150"
                  step="50"
                  value={dailyBudgetKes}
                  onChange={(e) => setDailyBudgetKes(e.target.value)}
                  className="h-9 font-mono font-bold text-sm"
                />
                <div className="flex gap-1.5">
                  {[300, 500, 1000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDailyBudgetKes(String(amt))}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                        Number(dailyBudgetKes) === amt
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {currency} {amt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Run Duration</label>
                <select
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800"
                >
                  <option value="5">5 Days (Est. {currency} {(Number(dailyBudgetKes || 300) * 5).toLocaleString()})</option>
                  <option value="7">7 Days (Est. {currency} {(Number(dailyBudgetKes || 300) * 7).toLocaleString()})</option>
                  <option value="14">14 Days (Est. {currency} {(Number(dailyBudgetKes || 300) * 14).toLocaleString()})</option>
                  <option value="0">Continuous (Pause Manually Anytime)</option>
                </select>
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[10.5px] font-semibold text-slate-500">Age Lock:</span>
                  <Input
                    type="number"
                    min="18"
                    max="65"
                    value={ageMin}
                    onChange={(e) => setAgeMin(e.target.value)}
                    className="w-16 h-6 text-[11px] font-mono px-2"
                  />
                  <span className="text-slate-400">–</span>
                  <Input
                    type="number"
                    min="18"
                    max="65"
                    value={ageMax}
                    onChange={(e) => setAgeMax(e.target.value)}
                    className="w-16 h-6 text-[11px] font-mono px-2"
                  />
                </div>
              </div>
            </div>

            {/* Locked Kenya Delivery Corridors + Add More Locations */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="font-bold text-slate-700 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#095388]" />
                  Target Locations ({totalTargetLocations} active)
                </label>
                <button
                  type="button"
                  onClick={() => setShowAllCorridors((v) => !v)}
                  className="text-[11px] font-bold text-[#095388] hover:underline"
                >
                  {showAllCorridors
                    ? 'Show fewer presets'
                    : `+ ${KENYA_DELIVERY_CORRIDORS.length - 6} more Kenya towns`}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {visibleCorridors.map((c) => {
                  const active = corridorIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCorridor(c.id)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all ${
                        active
                          ? 'bg-[#095388] text-white border-[#095388]'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {c.shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Dynamic Custom Location Search (Meta Geo-Targeting API) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <span className="text-[11px] font-bold text-slate-700 block">
                  Add Any Extra Town, County, or Diaspora Country
                </span>
                <div className="flex flex-wrap sm:flex-nowrap gap-1.5">
                  <div className="relative flex-1 min-w-[160px]">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <Input
                      value={locQuery}
                      onChange={(e) => setLocQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSearchLocations();
                        }
                      }}
                      placeholder="Type town or country (e.g. Kikuyu, Nakuru, UK)..."
                      className="h-8 pl-8 text-xs bg-white"
                    />
                  </div>
                  <select
                    value={locRadiusKm}
                    onChange={(e) => setLocRadiusKm(e.target.value)}
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-700"
                    title="Radius for city targets"
                  >
                    <option value="15">+15 km</option>
                    <option value="20">+20 km</option>
                    <option value="30">+30 km</option>
                    <option value="50">+50 km</option>
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleSearchLocations}
                    disabled={locSearching || !isConnected}
                    className="h-8 text-xs font-bold rounded-lg gap-1 bg-white"
                  >
                    {locSearching ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Search
                  </Button>
                </div>

                {/* Search Results Dropdown */}
                {locResults.length > 0 && (
                  <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 max-h-40 overflow-y-auto shadow-sm">
                    {locResults.map((loc) => (
                      <button
                        key={`${loc.type}-${loc.key}`}
                        type="button"
                        onClick={() => addCustomLocation(loc)}
                        className="w-full px-3 py-2 text-left hover:bg-sky-50 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div>
                          <span className="font-bold text-slate-900">{loc.name}</span>
                          <span className="text-slate-500 ml-1.5">
                            {[loc.region, loc.countryName].filter(Boolean).join(', ')}
                          </span>
                        </div>
                        <Badge variant="outline" className="text-[9.5px] uppercase shrink-0">
                          + Add {loc.type}
                        </Badge>
                      </button>
                    ))}
                  </div>
                )}

                {/* Added Custom Locations Chips */}
                {customLocations.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {customLocations.map((loc) => (
                      <span
                        key={`${loc.type}-${loc.key}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                      >
                        <span>
                          {loc.name}
                          {loc.type === 'city' && loc.radiusKm ? ` (+${loc.radiusKm} km)` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCustomLocation(loc.key, loc.type)}
                          className="hover:text-emerald-200"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Placements & Launch Safety Mode */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>
                  Placements locked: <strong>FB/IG Feeds, Reels &amp; Marketplace only</strong> (Audience Network excluded)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setLaunchStatus('PAUSED')}
                  className={`p-2 rounded-lg border text-left transition-all ${
                    launchStatus === 'PAUSED'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <span className="font-bold text-[11px] block">Create Paused (Safe Draft)</span>
                  <span className="text-[10px] opacity-80">Review then Resume in 1 click</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLaunchStatus('ACTIVE')}
                  className={`p-2 rounded-lg border text-left transition-all ${
                    launchStatus === 'ACTIVE'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <span className="font-bold text-[11px] block">Launch Active Immediately</span>
                  <span className="text-[10px] opacity-80">
                    Starts spending {currency} {dailyBudgetKes}/day
                  </span>
                </button>
              </div>
            </div>

            {/* Launch Ad Button */}
            <Button
              type="button"
              onClick={handleLaunchAd}
              disabled={isLaunchingAd || !isConnected}
              className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl gap-2 shadow-sm"
            >
              {isLaunchingAd ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Creating WhatsApp Campaign...
                </>
              ) : (
                <>
                  <Rocket className="h-4 w-4" />
                  {launchStatus === 'ACTIVE'
                    ? `Launch Live WhatsApp Ad (${currency} ${dailyBudgetKes}/day)`
                    : `Create Paused WhatsApp Ad (${currency} ${dailyBudgetKes}/day)`}
                </>
              )}
            </Button>

            {lastAdLaunch && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                <div>
                  <p className="font-bold text-emerald-900">
                    Campaign Created ({lastAdLaunch.status}) · {currency} {lastAdLaunch.dailyBudgetKes}/day
                  </p>
                  <p className="text-[10.5px] font-mono text-emerald-800">
                    Campaign ID: {lastAdLaunch.campaignId} · Ad ID: {lastAdLaunch.adId}
                  </p>
                </div>
                <a
                  href={lastAdLaunch.adsManagerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#095388] font-bold underline flex items-center gap-1"
                >
                  Open Ads Manager <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
