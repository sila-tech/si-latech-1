'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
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
} from 'lucide-react';
import {
  DEFAULT_META_CONFIG,
  KNOWN_AD_ACCOUNTS,
  KENYA_DELIVERY_CORRIDORS,
  BUILT_IN_SITE_PHOTOS,
  CAPTION_TEMPLATES,
  type MetaSettingsConfig,
} from '@/lib/meta-config';

interface MetaPostSummary {
  id: string;
  message: string;
  createdTime: string;
  fullPicture?: string;
  permalinkUrl?: string;
}

interface MetaCampaignSummary {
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

interface MetaStatusPayload {
  ok: boolean;
  configured: boolean;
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
  } | null;
  adAccountError?: string | null;
  recentPosts?: MetaPostSummary[];
  campaigns?: MetaCampaignSummary[];
}

interface SelectedPhoto {
  id: string;
  label: string;
  publicUrl: string;
  previewUrl: string;
}

function getAdminAuthHeader(): string {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem('sila-admin-auth') || '';
}

export function MetaOneClickHub({ importedCaption }: { importedCaption?: string }) {
  const { toast } = useToast();
  const firestore = useFirestore();
  const { firebaseApp } = useFirebase();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Connection & remote status
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusData, setStatusData] = useState<MetaStatusPayload | null>(null);
  const [showConfigDrawer, setShowConfigDrawer] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  // Editable non-secret Meta settings (stored in Firestore settings/meta)
  const [metaConfig, setMetaConfig] = useState<MetaSettingsConfig>({ ...DEFAULT_META_CONFIG });

  // Publisher State
  const [publishFacebook, setPublishFacebook] = useState(true);
  const [publishInstagram, setPublishInstagram] = useState(true);
  const [caption, setCaption] = useState(CAPTION_TEMPLATES[0].caption);
  const [selectedPhotos, setSelectedPhotos] = useState<SelectedPhoto[]>(
    BUILT_IN_SITE_PHOTOS.map((p) => ({
      id: p.id,
      label: p.label,
      publicUrl: p.publicUrl,
      previewUrl: p.previewPath,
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
  const [togglingCampaignId, setTogglingCampaignId] = useState<string | null>(null);

  useEffect(() => {
    if (importedCaption && importedCaption.trim()) {
      setCaption(importedCaption.trim());
    }
  }, [importedCaption]);

  const loadMetaStatus = useCallback(async (overrideAdAcc?: string) => {
    setStatusLoading(true);
    try {
      const qs = overrideAdAcc ? `?adAccountId=${encodeURIComponent(overrideAdAcc)}` : '';
      const res = await fetch(`/api/meta/status${qs}`, {
        headers: { 'x-admin-auth': getAdminAuthHeader() },
      });
      const json: MetaStatusPayload = await res.json();
      setStatusData(json);
      if (json.config) {
        setMetaConfig(json.config);
        setDailyBudgetKes(String(json.config.defaultDailyBudgetKes || 300));
        setAgeMin(String(json.config.defaultAgeMin || 26));
        setAgeMax(String(json.config.defaultAgeMax || 60));
        if (json.config.defaultCorridorIds?.length) {
          setCorridorIds(json.config.defaultCorridorIds);
        }
      }
      if (json.recentPosts && json.recentPosts.length > 0) {
        setSelectedPostId((prev) => prev || json.recentPosts![0].id);
      }
    } catch {
      toast({
        title: 'Status check failed',
        description: 'Could not reach the Meta integration API.',
        variant: 'destructive',
      });
    } finally {
      setStatusLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadMetaStatus();
  }, [loadMetaStatus]);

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
      await loadMetaStatus(cleaned.adAccountId);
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
      const exists = prev.some((p) => p.publicUrl === photo.publicUrl);
      if (exists) {
        return prev.filter((p) => p.publicUrl !== photo.publicUrl);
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
          previewUrl: photo.previewPath,
        },
      ];
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !firebaseApp) return;
    setIsUploadingPhotos(true);
    try {
      const storage = getStorage(firebaseApp);
      const uploaded: SelectedPhoto[] = [];
      for (const file of files.slice(0, 10 - selectedPhotos.length)) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storageRef = ref(storage, `portfolio/meta-posts/${Date.now()}_${safeName}`);
        await uploadBytes(storageRef, file);
        const url = await getDownloadURL(storageRef);
        uploaded.push({
          id: `up-${Date.now()}-${safeName}`,
          label: file.name,
          publicUrl: url,
          previewUrl: url,
        });
      }
      setSelectedPhotos((prev) => [...prev, ...uploaded]);
      toast({
        title: `${uploaded.length} photo(s) uploaded`,
        description: 'Ready to publish directly to Facebook & Instagram.',
      });
    } catch (err: any) {
      toast({
        title: 'Upload failed',
        description: err?.message || 'Could not upload photo to storage.',
        variant: 'destructive',
      });
    } finally {
      setIsUploadingPhotos(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePublishNow = async () => {
    if (!caption.trim() && selectedPhotos.length === 0) {
      toast({ title: 'Add a caption or at least 1 photo first', variant: 'destructive' });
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
          caption: caption.trim(),
          imageUrls: selectedPhotos.map((p) => p.publicUrl),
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
              json.results?.instagram?.ok ? 'Instagram ✓' : null,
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

  const handleLaunchAd = async () => {
    if (corridorIds.length === 0) {
      toast({ title: 'Select at least 1 Kenya delivery corridor', variant: 'destructive' });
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
            selectedPhotos[0]?.publicUrl ||
            BUILT_IN_SITE_PHOTOS[0].publicUrl,
          dailyBudgetKes: Number(dailyBudgetKes) || 300,
          durationDays: durationDays === '0' ? undefined : Number(durationDays),
          ageMin: Number(ageMin) || 26,
          ageMax: Number(ageMax) || 60,
          corridorIds,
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

  const handleToggleCampaign = async (camp: MetaCampaignSummary) => {
    const nextStatus = camp.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    setTogglingCampaignId(camp.id);
    try {
      const res = await fetch('/api/meta/ads', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-auth': getAdminAuthHeader(),
        },
        body: JSON.stringify({ campaignId: camp.id, status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast({
          title: 'Update failed',
          description: json.error || 'Could not change campaign status.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: nextStatus === 'ACTIVE' ? 'Campaign Resumed' : 'Campaign Paused',
          description: camp.name,
        });
        await loadMetaStatus();
      }
    } finally {
      setTogglingCampaignId(null);
    }
  };

  const isConnected = Boolean(statusData?.configured);

  return (
    <div className="space-y-6">
      {/* Top Meta Connection Status Banner */}
      <Card className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-slate-50 via-white to-sky-50/40 border-b border-slate-100">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Rocket className="h-4 w-4 text-[#095388]" />
                Meta 1-Click Direct Publisher &amp; WhatsApp Ad Launcher
              </h3>
              {statusLoading ? (
                <Badge className="bg-slate-100 text-slate-600 border-0 text-[10px]">
                  <Loader2 className="h-3 w-3 animate-spin mr-1" /> Checking Meta API...
                </Badge>
              ) : isConnected ? (
                <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                  <CheckCircle2 className="h-3 w-3 mr-1" /> Meta API Connected
                </Badge>
              ) : (
                <Badge className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                  <KeyRound className="h-3 w-3 mr-1" /> Token Needed (One-Time 5-Min Setup)
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Publish directly to <strong>SilaPrecast &amp; Ecoslabs</strong> + <strong>@silaprecast</strong> and launch locked Kenya Click-to-WhatsApp ads right from your dashboard.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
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

        {/* Live Connected Account Pills OR One-Time Setup Guide */}
        <CardContent className="p-4 sm:p-5 space-y-4">
          {isConnected ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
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
                    {statusData?.pageError || 'Page not linked to token'}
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
                  ID: {metaConfig.instagramAccountId}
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
                      {statusData.adAccount.name} ({statusData.adAccount.currency})
                    </p>
                    <span
                      className={`text-[10px] font-bold ${
                        statusData.adAccount.accountStatus === 1
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {statusData.adAccount.statusLabel}
                    </span>
                  </>
                ) : (
                  <p className="text-rose-600 font-semibold mt-0.5 text-[11px]">
                    {statusData?.adAccountError || 'Ad account not linked to token'}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2.5 text-xs text-amber-950">
              <div className="flex items-start gap-2.5">
                <KeyRound className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <p className="font-bold text-sm">
                    1-Click Controls Ready — Add Your Free Permanent Meta Token to Activate
                  </p>
                  <p className="text-amber-900/90 leading-relaxed">
                    Your Page (<code className="font-mono">{metaConfig.pageId}</code>), Instagram (
                    <code className="font-mono">@silaprecast</code>), and Ad Account (
                    <code className="font-mono">act_{metaConfig.adAccountId}</code>) are already pre-wired. To activate 1-click posting &amp; ads with <strong>zero Meta App Review</strong>:
                  </p>
                  <ol className="list-decimal pl-4 space-y-1 text-[11.5px] text-amber-950/90">
                    <li>
                      Open{' '}
                      <a
                        href="https://business.facebook.com/settings/system-users"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold underline text-[#095388]"
                      >
                        Meta Business Settings → System Users
                      </a>{' '}
                      and click <strong>Add</strong> (Admin role, e.g. <em>SilaPrecast Website Bot</em>).
                    </li>
                    <li>
                      Click <strong>Assign Assets</strong> → assign your Page (<strong>SilaPrecast &amp; Ecoslabs</strong>, Full Control), Instagram (<strong>@silaprecast</strong>), and Ad Account (<strong>Manage Campaigns</strong>).
                    </li>
                    <li>
                      Click <strong>Generate New Token</strong> (select your Meta App, set Expiry = <strong>Never</strong>, tick: <code className="font-mono">pages_manage_posts</code>, <code className="font-mono">pages_read_engagement</code>, <code className="font-mono">instagram_basic</code>, <code className="font-mono">instagram_content_publish</code>, <code className="font-mono">ads_management</code>, <code className="font-mono">ads_read</code>).
                    </li>
                    <li>
                      Set that token as server secret <code className="font-mono font-bold">META_ACCESS_TOKEN</code> (via Google Secret Manager / <code className="font-mono">.env.local</code>) and click <strong>Refresh</strong> above — both 1-click buttons activate immediately!
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* Collapsible Non-Secret Account IDs Drawer */}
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

      {/* Main Two-Column Action Grid: Left = 1-Click Post Publisher, Right = 1-Click WhatsApp Ad Launcher */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: 1-CLICK POST PUBLISHER */}
        <Card className="xl:col-span-6 bg-white border border-slate-200/80 rounded-2xl shadow-xs">
          <CardHeader className="p-5 border-b border-slate-100">
            <CardTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <Send className="h-4 w-4 text-[#095388]" />
              1. One-Click Post to Facebook &amp; Instagram
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Select real site photos (or upload new ones), tweak your caption, and publish to both channels in one click.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-5 space-y-4 text-xs">
            {/* Platform Toggles */}
            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={publishFacebook}
                  onChange={(e) => setPublishFacebook(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Facebook (SilaPrecast &amp; Ecoslabs)
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={publishInstagram}
                  onChange={(e) => setPublishInstagram(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Instagram (@silaprecast)
              </label>
            </div>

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

            {/* Site Photos Selector + Upload */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="font-bold text-slate-700 flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-[#095388]" />
                  Photos ({selectedPhotos.length} selected)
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
                    Upload New Photos
                  </Button>
                </div>
              </div>

              {/* Built-in Verified Site Photos Grid */}
              <div className="grid grid-cols-5 gap-2">
                {BUILT_IN_SITE_PHOTOS.map((photo) => {
                  const selIndex = selectedPhotos.findIndex((p) => p.publicUrl === photo.publicUrl);
                  const isSelected = selIndex >= 0;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => toggleBuiltInPhoto(photo)}
                      className={`relative rounded-lg overflow-hidden border-2 aspect-square transition-all ${
                        isSelected
                          ? 'border-[#095388] ring-2 ring-[#095388]/20'
                          : 'border-slate-200 opacity-55 hover:opacity-100'
                      }`}
                      title={photo.label}
                    >
                      <img
                        src={photo.previewPath}
                        alt={photo.label}
                        className="w-full h-full object-cover"
                      />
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

              {/* Any Newly Uploaded Custom Photos */}
              {selectedPhotos.some(
                (p) => !BUILT_IN_SITE_PHOTOS.some((b) => b.publicUrl === p.publicUrl)
              ) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedPhotos
                    .filter((p) => !BUILT_IN_SITE_PHOTOS.some((b) => b.publicUrl === p.publicUrl))
                    .map((custom) => (
                      <div
                        key={custom.id}
                        className="relative w-16 h-16 rounded-lg overflow-hidden border-2 border-emerald-500"
                      >
                        <img
                          src={custom.previewUrl}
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

            {/* Publish CTA */}
            <Button
              type="button"
              onClick={handlePublishNow}
              disabled={isPublishing || !isConnected}
              className="w-full h-11 bg-[#095388] hover:bg-[#073F68] text-white font-bold text-sm rounded-xl gap-2 shadow-sm"
            >
              {isPublishing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Publishing to Meta...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Publish Now ({selectedPhotos.length} Photo{selectedPhotos.length === 1 ? '' : 's'})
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
                    Auto-loaded into the <strong>Click-to-WhatsApp Ad Launcher</strong> on the right → ready to promote in 1 click!
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* RIGHT COLUMN: 1-CLICK CLICK-TO-WHATSAPP AD LAUNCHER */}
        <Card className="xl:col-span-6 bg-white border border-slate-200/80 rounded-2xl shadow-xs">
          <CardHeader className="p-5 border-b border-slate-100">
            <CardTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-emerald-600" />
              2. One-Click Click-to-WhatsApp Ad Launcher
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Pre-configured with your proven winning settings: WhatsApp ({metaConfig.whatsappNumber}), Age {ageMin}–{ageMax}, Kenya corridors, and zero Audience Network waste.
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
                <label className="font-bold text-slate-700 block">Daily Budget (KES)</label>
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
                      KES {amt}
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
                  <option value="5">5 Days (Est. KES {(Number(dailyBudgetKes || 300) * 5).toLocaleString()})</option>
                  <option value="7">7 Days (Est. KES {(Number(dailyBudgetKes || 300) * 7).toLocaleString()})</option>
                  <option value="14">14 Days (Est. KES {(Number(dailyBudgetKes || 300) * 14).toLocaleString()})</option>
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

            {/* Locked Kenya Delivery Corridors */}
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 block flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#095388]" />
                Locked Kenya Delivery Corridors ({corridorIds.length} active)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {KENYA_DELIVERY_CORRIDORS.map((c) => {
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
                  <span className="text-[10px] opacity-80">Starts spending KES {dailyBudgetKes}/day</span>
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
                    ? `Launch Live WhatsApp Ad (KES ${dailyBudgetKes}/day)`
                    : `Create Paused WhatsApp Ad (KES ${dailyBudgetKes}/day)`}
                </>
              )}
            </Button>

            {lastAdLaunch && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                <div>
                  <p className="font-bold text-emerald-900">
                    Campaign Created ({lastAdLaunch.status}) · KES {lastAdLaunch.dailyBudgetKes}/day
                  </p>
                  <p className="text-[10.5px] font-mono text-emerald-800">
                    Campaign ID: {lastAdLaunch.campaignId}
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

      {/* BOTTOM SECTION: LIVE META CAMPAIGNS + 1-CLICK PAUSE / RESUME */}
      {isConnected && (
        <Card className="bg-white border border-slate-200/80 rounded-2xl shadow-xs">
          <CardHeader className="p-5 border-b border-slate-100 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-black text-slate-900">
                Live Meta Campaigns (Last 7 Days)
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Track spend &amp; WhatsApp conversations started, and pause or resume any campaign in one click.
              </CardDescription>
            </div>
            <a
              href={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${metaConfig.adAccountId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-[#095388] hover:underline flex items-center gap-1"
            >
              Ads Manager <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </CardHeader>
          <CardContent className="p-0">
            {(statusData?.campaigns || []).length === 0 ? (
              <p className="p-5 text-xs text-slate-500 italic">
                No campaigns found yet on ad account act_{metaConfig.adAccountId}. Launch your first Click-to-WhatsApp ad above!
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {(statusData?.campaigns || []).map((c) => {
                  const isActive = c.status === 'ACTIVE';
                  const costPerMsg =
                    c.conversations7d > 0 ? c.spend7d / c.conversations7d : null;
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
                              isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {c.effectiveStatus}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-slate-500 font-mono">
                          Spend (7d): KES {c.spend7d.toLocaleString('en-KE', { maximumFractionDigits: 0 })} · Impr: {c.impressions7d.toLocaleString()} · Clicks: {c.clicks7d.toLocaleString()}
                          {costPerMsg !== null ? ` · KES ${Math.round(costPerMsg)}/msg` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">
                            WhatsApp Chats (7d)
                          </span>
                          <span className="font-mono font-black text-sm text-emerald-700">
                            {c.conversations7d}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          variant={isActive ? 'outline' : 'default'}
                          onClick={() => handleToggleCampaign(c)}
                          disabled={togglingCampaignId === c.id}
                          className={`h-8 text-xs font-bold rounded-lg gap-1.5 ${
                            isActive
                              ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {togglingCampaignId === c.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isActive ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                          {isActive ? 'Pause' : 'Resume'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
