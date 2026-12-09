'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  MessageCircle,
  Bot,
  Send,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  Pause,
  Play,
  FileText,
  Download,
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  Phone,
  MapPin,
  Clock,
  Calculator,
  Trash2,
  FlaskConical,
  ChevronDown,
  ChevronUp,
  Loader2,
  CheckCircle2,
  SlidersHorizontal,
  User,
  Smartphone,
  Building2,
} from 'lucide-react';

type WhatsAppAiMode = 'off' | 'copilot' | 'autopilot';

interface WhatsAppQuoteSummary {
  projectId: string;
  quoteId: string;
  invoiceNumber: string;
  beamType: 'flat' | 'tbeam';
  totalArea: number;
  totalBlocks: number;
  totalBeamsM: number;
  totalTonnage: number;
  grandTotal: number;
  pdfFilename: string;
  pdfUrl: string;
  createdAt?: string;
}

interface FreeWindowInfo {
  isOpen: boolean;
  windowHours: number;
  expiresAt: number;
  hoursLeft: number;
  minutesLeft: number;
  waMeUrl: string;
}

interface WhatsAppThread {
  id: string;
  phone: string;
  clientName: string;
  location?: string;
  beamType?: 'flat' | 'tbeam';
  lastMessageText: string;
  lastMessageDirection: 'inbound' | 'outbound';
  lastMessageAt: number;
  lastInboundAt: number;
  freeWindowHours: number;
  unreadCount: number;
  aiPaused: boolean;
  needsHumanReview?: boolean;
  skipReason?: string | null;
  pendingDraft?: string | null;
  pendingQuote?: WhatsAppQuoteSummary | null;
  latestQuote?: WhatsAppQuoteSummary | null;
  source?: string;
  freeWindow?: FreeWindowInfo;
}

interface WhatsAppMessageRecord {
  id: string;
  direction: 'inbound' | 'outbound';
  sender: 'client' | 'ai' | 'admin' | 'phone';
  text: string;
  timestampMs: number;
  timestampIso: string;
  quote?: WhatsAppQuoteSummary | null;
  deliveryProvider?: string;
  deliveryError?: string;
}

interface WhatsAppTrainingRule {
  id: string;
  triggers: string[];
  reply: string;
  active: boolean;
}

interface WhatsAppSettings {
  aiMode: WhatsAppAiMode;
  provider: 'ycloud' | 'meta_cloud';
  fromNumber: string;
  defaultBeamType: 'flat' | 'tbeam';
  autoSendQuotePdf: boolean;
  autoPauseOnHumanReply: boolean;
  trainingRules?: WhatsAppTrainingRule[];
}

interface ProviderStatus {
  ycloudConfigured: boolean;
  metaCloudConfigured: boolean;
  activeProvider: 'ycloud' | 'meta_cloud' | 'unconfigured';
  webhookUrl: string;
  verifyToken: string;
  ycloudSignatureEnforced: boolean;
  geminiConfigured: boolean;
  fromNumber: string;
}

interface SimMessage {
  id: string;
  direction: 'inbound' | 'outbound';
  sender: 'client' | 'ai';
  text: string;
  timestamp: string;
  intent?: string;
  shouldReply?: boolean;
  skipReason?: string;
  usedFallback?: boolean;
  extracted?: {
    name?: string;
    location?: string;
    beamType?: 'flat' | 'tbeam';
    areaSqm?: number;
    roomsCount?: number;
  };
  quote?: WhatsAppQuoteSummary;
}

const SIMULATOR_PRESETS = [
  {
    label: 'Ask Products & Price / m²',
    text: 'Habari! What products do you sell and how much per sqm for Flat beam vs T-beam slabs?',
  },
  {
    label: 'Quote 120 m² Flat Beam (Ruiru)',
    text: 'My name is Peter Kamau. Please quote me a 120 sqm Flat beam slab in Ruiru.',
  },
  {
    label: 'Multi-Room T-Beam Quote (Kamulu)',
    text: 'Hi, I am Grace Wanjiku in Kamulu. I need a T-beam slab quote for 4 rooms: 4x5m, 3.5x4m, 3x3m, and 4x4.5m.',
  },
  {
    label: 'Feet Measurement Test (Kitengela)',
    text: 'How much for a 30ft by 40ft slab in Kitengela using T-beams?',
  },
  {
    label: 'Construction Tech (Koroga & BRC)',
    text: 'What thickness of koroga and BRC mesh do we use on your flat beams, and do we need trappers?',
  },
  {
    label: 'Unclear Msg (Test Silent Rule)',
    text: 'Boss are you at the yard around 2pm tomorrow?',
  },
];

function getAdminAuthHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = sessionStorage.getItem('sila-admin-auth') || '';
  return token ? { 'x-admin-auth': token } : {};
}

function formatShortTime(tsMs: number): string {
  if (!tsMs) return '';
  const d = new Date(tsMs);
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (sameDay) {
    return d.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('en-KE', { day: '2-digit', month: 'short' });
}

function QuoteAttachmentCard({ quote }: { quote: WhatsAppQuoteSummary }) {
  const perSqm = quote.totalArea > 0 ? Math.round(quote.grandTotal / quote.totalArea) : 0;
  return (
    <div className="mt-2.5 rounded-xl border border-emerald-200 bg-white p-3 text-slate-800 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#095388]/10 text-[#095388]">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-black text-slate-900">{quote.invoiceNumber}</p>
            <p className="text-[10px] font-semibold text-slate-500">
              {quote.beamType === 'tbeam' ? 'Prestressed T-Beam (Single)' : 'Flat Precast Beam'} ·{' '}
              {quote.totalArea.toFixed(1)} m²
            </p>
          </div>
        </div>
        <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
          <CheckCircle2 className="mr-1 h-3 w-3" /> Auto-Saved to Projects &amp; Quotes
        </Badge>
      </div>

      <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
          <p className="text-[9px] font-bold uppercase text-slate-400">Beams</p>
          <p className="font-bold text-slate-900">{quote.totalBeamsM.toFixed(1)} m</p>
        </div>
        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
          <p className="text-[9px] font-bold uppercase text-slate-400">Blocks</p>
          <p className="font-bold text-slate-900">{quote.totalBlocks.toLocaleString()} pcs</p>
        </div>
        <div className="rounded-lg bg-slate-50 px-2 py-1.5">
          <p className="text-[9px] font-bold uppercase text-slate-400">Est. Weight</p>
          <p className="font-bold text-slate-900">{quote.totalTonnage.toFixed(2)} T</p>
        </div>
        <div className="rounded-lg bg-sky-50 px-2 py-1.5 border border-sky-100">
          <p className="text-[9px] font-bold uppercase text-sky-700">Quote Total</p>
          <p className="font-black text-[#095388]">
            KES {Math.round(quote.grandTotal).toLocaleString()}
          </p>
          <p className="text-[9px] text-sky-700">~KES {perSqm.toLocaleString()}/m²</p>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <a
          href={`${quote.pdfUrl}&download=1`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#095388] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#073f69] transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          Download Quote PDF
        </a>
        <a
          href={quote.pdfUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Preview PDF
        </a>
        <span className="text-[10px] text-slate-400 font-mono ml-auto">
          Quote ID: {quote.quoteId.slice(0, 8)}…
        </span>
      </div>
    </div>
  );
}

export function WhatsAppAiInbox({
  onOpenMarketingAi,
}: {
  onOpenMarketingAi?: () => void;
} = {}) {
  const { toast } = useToast();

  // Active sub-tab: Inbox vs Private Simulator
  const [activeTab, setActiveTab] = useState<'inbox' | 'simulator'>('inbox');
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Server state
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [providerStatus, setProviderStatus] = useState<ProviderStatus | null>(null);
  const [settings, setSettings] = useState<WhatsAppSettings>({
    aiMode: 'copilot',
    provider: 'ycloud',
    fromNumber: '+254185218251',
    defaultBeamType: 'flat',
    autoSendQuotePdf: true,
    autoPauseOnHumanReply: true,
  });
  const [threads, setThreads] = useState<WhatsAppThread[]>([]);
  const [selectedPhone, setSelectedPhone] = useState<string | null>(null);
  const [messages, setMessages] = useState<WhatsAppMessageRecord[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [threadSearch, setThreadSearch] = useState('');

  // Reply & Draft Composer
  const [replyText, setReplyText] = useState('');
  const [draftEditText, setDraftEditText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Inline Quick Quote Builder inside Live Inbox
  const [showQuickQuote, setShowQuickQuote] = useState(false);
  const [quickAreaSqm, setQuickAreaSqm] = useState('120');
  const [quickBeamType, setQuickBeamType] = useState<'flat' | 'tbeam'>('flat');
  const [quickLocation, setQuickLocation] = useState('');
  const [generatingQuickQuote, setGeneratingQuickQuote] = useState(false);

  // Zero-API Custom AI Training Rules Drawer ($0/mo)
  const [showTrainingDrawer, setShowTrainingDrawer] = useState(false);
  const [newRuleTriggers, setNewRuleTriggers] = useState('');
  const [newRuleReply, setNewRuleReply] = useState('');
  const [savingRules, setSavingRules] = useState(false);
  const [livePricing, setLivePricing] = useState<{
    beamFlatRate: number;
    beamTbeamRate: number;
    blockFlatRate: number;
    blockTbeamRate: number;
    flatProfitMarginPercentage: number;
    tbeamProfitMarginPercentage: number;
    flatSupplyPerSqm: number;
    tbeamSupplyPerSqm: number;
  } | null>(null);

  // Private AI Training Simulator state
  const [simMessages, setSimMessages] = useState<SimMessage[]>([
    {
      id: 'welcome',
      direction: 'outbound',
      sender: 'ai',
      text: 'Private SilaPrecast WhatsApp AI Simulator ready! Type like a real customer (in English, Swahili, or Sheng) or click any test button below. When you give slab measurements, I will calculate the quote, save a real Project + Quote in your system, and build the downloadable PDF.',
      timestamp: new Date().toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [simInput, setSimInput] = useState('');
  const [simRunning, setSimRunning] = useState(false);
  const [simSaveToSystem, setSimSaveToSystem] = useState(true);
  const [simMirrorToInbox, setSimMirrorToInbox] = useState(false);
  const [simContext, setSimContext] = useState<{
    phone: string;
    clientName?: string;
    location?: string;
    beamType?: 'flat' | 'tbeam';
  }>({ phone: '254700123456' });

  const chatEndRef = useRef<HTMLDivElement>(null);
  const simEndRef = useRef<HTMLDivElement>(null);

  const selectedThread = threads.find((t) => t.phone === selectedPhone) || null;

  const copyText = (key: string, val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
    toast({ title: 'Copied to clipboard' });
  };

  const fetchInbox = useCallback(
    async (phoneToLoad?: string | null, silent = false) => {
      if (!silent) setLoadingInbox(true);
      try {
        const queryPhone = phoneToLoad !== undefined ? phoneToLoad : selectedPhone;
        const qs = queryPhone ? `?phone=${encodeURIComponent(queryPhone)}` : '';
        const res = await fetch(`/api/whatsapp/inbox${qs}`, {
          headers: getAdminAuthHeaders(),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Failed to load WhatsApp inbox');
        }
        setProviderStatus(data.providerStatus);
        setSettings(data.settings);
        if (data.livePricing) setLivePricing(data.livePricing);
        setThreads(data.threads || []);
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
        // Auto-select first thread if none selected
        if (!queryPhone && data.threads?.length > 0) {
          setSelectedPhone(data.threads[0].phone);
        }
      } catch (err: any) {
        if (!silent) {
          toast({
            title: 'WhatsApp Inbox Notice',
            description: err?.message || 'Could not load inbox data.',
            variant: 'destructive',
          });
        }
      } finally {
        if (!silent) setLoadingInbox(false);
      }
    },
    [selectedPhone, toast]
  );

  // Initial load + gentle 12-second live polling while on Inbox tab
  useEffect(() => {
    fetchInbox(selectedPhone, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeTab !== 'inbox') return;
    const id = setInterval(() => {
      fetchInbox(selectedPhone, true);
    }, 12000);
    return () => clearInterval(id);
  }, [activeTab, selectedPhone, fetchInbox]);

  // Load messages when user switches selected thread
  useEffect(() => {
    if (!selectedPhone) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingMessages(true);
    fetch(`/api/whatsapp/inbox?phone=${encodeURIComponent(selectedPhone)}`, {
      headers: getAdminAuthHeaders(),
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.ok) {
          if (Array.isArray(data.messages)) setMessages(data.messages);
          if (Array.isArray(data.threads)) setThreads(data.threads);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });

    // Clear unread count quietly when opened
    const thread = threads.find((t) => t.phone === selectedPhone);
    if (thread && thread.unreadCount > 0) {
      fetch('/api/whatsapp/inbox', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ scope: 'thread', phone: selectedPhone, unreadCount: 0 }),
      }).catch(() => {});
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPhone]);

  // Sync draft editor when selected thread's pending draft changes
  useEffect(() => {
    if (selectedThread?.pendingDraft) {
      setDraftEditText(selectedThread.pendingDraft);
    } else {
      setDraftEditText('');
    }
    if (selectedThread) {
      setQuickLocation(selectedThread.location || '');
      setQuickBeamType(selectedThread.beamType || settings.defaultBeamType);
    }
  }, [selectedThread?.phone, selectedThread?.pendingDraft, selectedThread?.location, selectedThread?.beamType, settings.defaultBeamType]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    simEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [simMessages.length]);

  const updateSettings = async (patch: Partial<WhatsAppSettings>) => {
    setSavingSettings(true);
    const optimistic = { ...settings, ...patch };
    setSettings(optimistic);
    try {
      const res = await fetch('/api/whatsapp/inbox', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ scope: 'settings', ...patch }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Failed to save settings');
      setSettings(data.settings);
      if (data.providerStatus) setProviderStatus(data.providerStatus);
      toast({
        title: 'WhatsApp AI Updated',
        description:
          patch.aiMode === 'autopilot'
            ? 'Full Auto-Pilot active inside free 24h windows (KES 0).'
            : patch.aiMode === 'copilot'
            ? 'Stealth Copilot active — AI drafts replies silently for your 1-click approval.'
            : patch.aiMode === 'off'
            ? 'AI paused globally — manual replies only.'
            : 'Configuration saved live.',
      });
    } catch (err: any) {
      toast({ title: 'Update Failed', description: err?.message, variant: 'destructive' });
      fetchInbox(selectedPhone, true);
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleThreadAiPause = async (thread: WhatsAppThread) => {
    const nextPaused = !thread.aiPaused;
    setThreads((prev) =>
      prev.map((t) => (t.phone === thread.phone ? { ...t, aiPaused: nextPaused } : t))
    );
    try {
      const res = await fetch('/api/whatsapp/inbox', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ scope: 'thread', phone: thread.phone, aiPaused: nextPaused }),
      });
      if (!res.ok) throw new Error('Failed to toggle AI pause');
      toast({
        title: nextPaused ? 'AI Paused for this Chat' : 'AI Resumed for this Chat',
        description: nextPaused
          ? 'Only you can reply to this client until resumed.'
          : 'AI will assist on new inbound messages from this client.',
      });
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message, variant: 'destructive' });
    }
  };

  const discardPendingDraft = async (phone: string) => {
    try {
      await fetch('/api/whatsapp/inbox', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ scope: 'thread', phone, clearDraft: true }),
      });
      setThreads((prev) =>
        prev.map((t) =>
          t.phone === phone ? { ...t, pendingDraft: null, pendingQuote: null } : t
        )
      );
      toast({ title: 'AI Draft Discarded' });
    } catch {
      // ignore
    }
  };

  const sendReply = async (opts: {
    text: string;
    approveDraft?: boolean;
    attachQuote?: WhatsAppQuoteSummary | null;
  }) => {
    if (!selectedThread || !opts.text.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({
          action: 'send_reply',
          phone: selectedThread.phone,
          text: opts.text.trim(),
          approveDraft: Boolean(opts.approveDraft),
          attachQuote: opts.attachQuote || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: data.windowClosed ? '24h Free Window Closed (KES 0 Guard)' : 'WhatsApp Send Notice',
          description: data.error || 'Could not deliver message.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: opts.approveDraft ? 'AI Draft Sent!' : 'Reply Sent!',
          description: opts.attachQuote
            ? `Delivered with Official Quote PDF ${opts.attachQuote.invoiceNumber}.`
            : 'Delivered free inside the 24-hour WhatsApp window.',
        });
        if (!opts.approveDraft) setReplyText('');
      }
      await fetchInbox(selectedThread.phone, true);
    } catch (err: any) {
      toast({ title: 'Send Error', description: err?.message, variant: 'destructive' });
    } finally {
      setSendingReply(false);
    }
  };

  const saveTrainingRules = async (nextRules: WhatsAppTrainingRule[], successMsg: string) => {
    setSavingRules(true);
    try {
      const res = await fetch('/api/whatsapp/inbox', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ scope: 'settings', trainingRules: nextRules }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Failed to save training rule');
      setSettings(data.settings);
      toast({ title: successMsg });
    } catch (err: any) {
      toast({ title: 'Save Error', description: err?.message, variant: 'destructive' });
    } finally {
      setSavingRules(false);
    }
  };

  const handleAddTrainingRule = async () => {
    const triggers = newRuleTriggers
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    const reply = newRuleReply.trim();
    if (triggers.length === 0 || !reply) {
      toast({
        title: 'Enter trigger words and a short English reply',
        variant: 'destructive',
      });
      return;
    }
    const existing = settings.trainingRules || [];
    const nextRules: WhatsAppTrainingRule[] = [
      { id: `rule-${Date.now()}`, triggers, reply, active: true },
      ...existing,
    ];
    await saveTrainingRules(nextRules, 'AI Trained! Rule Active Immediately ($0/mo)');
    setNewRuleTriggers('');
    setNewRuleReply('');
  };

  const handleDeleteTrainingRule = async (id: string) => {
    const nextRules = (settings.trainingRules || []).filter((r) => r.id !== id);
    await saveTrainingRules(nextRules, 'Training Rule Removed');
  };

  const handleToggleTrainingRule = async (id: string) => {
    const nextRules = (settings.trainingRules || []).map((r) =>
      r.id === id ? { ...r, active: !r.active } : r
    );
    await saveTrainingRules(nextRules, 'Training Rule Updated');
  };

  const handleQuickQuote = async () => {
    if (!selectedThread) return;
    const areaNum = parseFloat(quickAreaSqm);
    if (!areaNum || areaNum < 5) {
      toast({ title: 'Enter valid slab area (min 5 m²)', variant: 'destructive' });
      return;
    }
    setGeneratingQuickQuote(true);
    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({
          action: 'generate_and_send_quote',
          phone: selectedThread.phone,
          clientName: selectedThread.clientName,
          location: quickLocation.trim() || selectedThread.location || '',
          beamType: quickBeamType,
          areaSqm: areaNum,
          sendNow: Boolean(selectedThread.freeWindow?.isOpen),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Failed to build quote');
      toast({
        title: `Quote ${data.quote?.invoiceNumber} Created!`,
        description: data.note,
      });
      setShowQuickQuote(false);
      await fetchInbox(selectedThread.phone, true);
    } catch (err: any) {
      toast({ title: 'Quote Error', description: err?.message, variant: 'destructive' });
    } finally {
      setGeneratingQuickQuote(false);
    }
  };

  const runSimulatorMessage = async (rawText?: string) => {
    const text = (rawText ?? simInput).trim();
    if (!text || simRunning) return;

    const nowTime = new Date().toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' });
    const userMsg: SimMessage = {
      id: `u-${Date.now()}`,
      direction: 'inbound',
      sender: 'client',
      text,
      timestamp: nowTime,
    };

    const nextHistory = [...simMessages.filter((m) => m.id !== 'welcome'), userMsg];
    setSimMessages((prev) => [...prev, userMsg]);
    if (!rawText) setSimInput('');
    setSimRunning(true);

    try {
      const res = await fetch('/api/whatsapp/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({
          message: text,
          history: nextHistory.slice(0, -1).map((m) => ({
            direction: m.direction,
            sender: m.sender,
            text: m.text,
            timestamp: m.timestamp,
          })),
          context: simContext,
          defaultBeamType: settings.defaultBeamType,
          saveToSystem: simSaveToSystem,
          mirrorToInbox: simMirrorToInbox,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Simulation error');

      const r = data.result;
      setSimContext((prev) => ({
        ...prev,
        clientName: r.extractedName || prev.clientName,
        location: r.extractedLocation || prev.location,
        beamType: r.extractedBeamType || prev.beamType,
      }));

      const aiMsg: SimMessage = {
        id: `a-${Date.now()}`,
        direction: 'outbound',
        sender: 'ai',
        text:
          r.shouldReply === false
            ? `[AI Stayed Silent — Left for Simon] ${r.skipReason || 'Did not fully understand the request, so no generic reply was sent.'}`
            : r.replyText,
        timestamp: new Date().toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' }),
        intent: r.intent,
        shouldReply: r.shouldReply,
        skipReason: r.skipReason,
        usedFallback: r.usedFallback,
        extracted: {
          name: r.extractedName,
          location: r.extractedLocation,
          beamType: r.extractedBeamType,
          areaSqm: r.extractedAreaSqm,
          roomsCount: r.extractedRooms?.length,
        },
        quote: r.savedQuote,
      };
      setSimMessages((prev) => [...prev, aiMsg]);

      if (r.savedQuote) {
        toast({
          title: `Quote ${r.savedQuote.invoiceNumber} Auto-Saved!`,
          description: `KES ${Math.round(r.savedQuote.grandTotal).toLocaleString()} (${r.savedQuote.totalArea.toFixed(1)} m²) saved to Projects & Quotes.`,
        });
      }
      if (simMirrorToInbox) {
        fetchInbox(simContext.phone, true);
      }
    } catch (err: any) {
      toast({ title: 'Simulator Error', description: err?.message, variant: 'destructive' });
    } finally {
      setSimRunning(false);
    }
  };

  const filteredThreads = threads.filter((t) => {
    if (!threadSearch.trim()) return true;
    const q = threadSearch.toLowerCase();
    return (
      t.clientName.toLowerCase().includes(q) ||
      t.phone.includes(q) ||
      (t.location || '').toLowerCase().includes(q) ||
      t.lastMessageText.toLowerCase().includes(q)
    );
  });

  const totalUnread = threads.reduce((s, t) => s + (t.unreadCount || 0), 0);
  const totalDrafts = threads.filter((t) => Boolean(t.pendingDraft)).length;

  return (
    <div className="space-y-5">
      {/* Header + 3-Way Stealth AI Control Card */}
      <Card className="border-slate-200/80 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-[#07365a] via-[#095388] to-emerald-800 px-5 py-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/20 border border-emerald-300/30">
                <MessageCircle className="h-5 w-5 text-emerald-300" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-black tracking-tight">
                    WhatsApp Live Inbox &amp; Stealth AI Closer
                  </h1>
                  <Badge className="bg-emerald-400/20 text-emerald-200 border border-emerald-300/30 text-[10px] font-bold">
                    <ShieldCheck className="mr-1 h-3 w-3" /> KES 0 Billing Shield Active
                  </Badge>
                </div>
                <p className="text-xs text-sky-100/85 mt-0.5">
                  Same phone number ({settings.fromNumber}) stays active on your WhatsApp Business
                  app · Auto-understands products, quotes, saves Projects &amp; shares official PDFs
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {providerStatus?.activeProvider === 'ycloud' ? (
                <Badge className="bg-emerald-500 text-white border-0 text-[11px] font-bold px-2.5 py-1">
                  ● YCloud Coexistence Connected
                </Badge>
              ) : providerStatus?.activeProvider === 'meta_cloud' ? (
                <Badge className="bg-sky-500 text-white border-0 text-[11px] font-bold px-2.5 py-1">
                  ● Meta Cloud API Connected
                </Badge>
              ) : (
                <Badge className="bg-amber-400 text-slate-950 border-0 text-[11px] font-bold px-2.5 py-1">
                  ● Ready — Connect Phone (2 Mins)
                </Badge>
              )}

              {onOpenMarketingAi && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={onOpenMarketingAi}
                  className="h-8 bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-bold"
                >
                  <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-300" />
                  Post &amp; Run Meta Ad
                </Button>
              )}

              <Button
                size="sm"
                variant="secondary"
                onClick={() => setShowTrainingDrawer((v) => !v)}
                className="h-8 bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 border border-amber-300/40 text-xs font-bold"
              >
                <Bot className="mr-1.5 h-3.5 w-3.5 text-amber-300" />
                Train AI ($0/mo)
                {(settings.trainingRules || []).length > 0 && (
                  <span className="ml-1.5 rounded-full bg-amber-300/30 px-1.5 text-[10px]">
                    {(settings.trainingRules || []).length}
                  </span>
                )}
                {showTrainingDrawer ? (
                  <ChevronUp className="ml-1 h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="ml-1 h-3.5 w-3.5" />
                )}
              </Button>

              <Button
                size="sm"
                variant="secondary"
                onClick={() => setShowSetupGuide((v) => !v)}
                className="h-8 bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-bold"
              >
                <Smartphone className="mr-1.5 h-3.5 w-3.5" />
                Connect Phone ({settings.fromNumber})
                {showSetupGuide ? (
                  <ChevronUp className="ml-1 h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="ml-1 h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Collapsible Zero-API AI Training Rules Drawer ($0/mo — No Paid API Required!) */}
        {showTrainingDrawer && (
          <div className="border-b border-amber-200 bg-amber-50/70 px-5 py-4 text-xs text-slate-800 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-black text-amber-950 text-sm flex items-center gap-1.5">
                  <Bot className="h-4 w-4 text-amber-700" />
                  Train Your Zero-API WhatsApp AI ($0/month — Instant Learning)
                </h3>
                <p className="text-slate-600 mt-0.5">
                  Teach the AI how to answer real client phrases in short English without any paid API.
                  Supports live price tags:{' '}
                  <code className="font-mono bg-white px-1 rounded border border-amber-200">{'{flat_beam_rate}'}</code>{' '}
                  <code className="font-mono bg-white px-1 rounded border border-amber-200">{'{tbeam_rate}'}</code>{' '}
                  <code className="font-mono bg-white px-1 rounded border border-amber-200">{'{flat_block_rate}'}</code>{' '}
                  <code className="font-mono bg-white px-1 rounded border border-amber-200">{'{flat_sqm}'}</code>{' '}
                  <code className="font-mono bg-white px-1 rounded border border-amber-200">{'{tbeam_sqm}'}</code>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 bg-white p-3 rounded-xl border border-amber-200/80">
              <div className="md:col-span-5 space-y-1">
                <label className="font-bold text-slate-700 block text-[11px]">
                  When client asks / says (comma-separated words or Swahili/English phrases)
                </label>
                <Input
                  value={newRuleTriggers}
                  onChange={(e) => setNewRuleTriggers(e.target.value)}
                  placeholder="e.g. warranty, guarantee, how many years, durability"
                  className="h-8 text-xs"
                />
              </div>
              <div className="md:col-span-5 space-y-1">
                <label className="font-bold text-slate-700 block text-[11px]">
                  AI Short English Reply
                </label>
                <Input
                  value={newRuleReply}
                  onChange={(e) => setNewRuleReply(e.target.value)}
                  placeholder="e.g. Our BS 8110 precast beams last 50+ years. Share your house plan for a quote!"
                  className="h-8 text-xs"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddTrainingRule}
                  disabled={savingRules}
                  className="w-full h-8 bg-[#095388] hover:bg-[#073F68] text-white font-bold text-xs rounded-lg"
                >
                  {savingRules ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                  Save Rule
                </Button>
              </div>
            </div>

            {(settings.trainingRules || []).length === 0 ? (
              <p className="text-[11px] text-slate-500 italic">
                No custom rules added yet — built-in SilaPrecast Brain (unit rates, beams-only, Swahili/Sheng math, invoice PDFs, spans, koroga, delivery, terms) is already active at $0/month.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {(settings.trainingRules || []).map((rule) => (
                  <div
                    key={rule.id}
                    className={`rounded-lg border px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      rule.active ? 'bg-white border-amber-200' : 'bg-slate-50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap gap-1">
                        {rule.triggers.map((t, i) => (
                          <Badge key={i} variant="outline" className="text-[10px] font-mono bg-amber-50 border-amber-200 text-amber-900">
                            {t}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-slate-800 font-medium text-[11.5px]">{rule.reply}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleToggleTrainingRule(rule.id)}
                        disabled={savingRules}
                        className="h-7 px-2 text-[10px] font-bold"
                      >
                        {rule.active ? 'Active' : 'Paused'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleDeleteTrainingRule(rule.id)}
                        disabled={savingRules}
                        className="h-7 px-2 text-rose-600 border-rose-200 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Collapsible 2-Min YCloud Coexistence Setup Drawer */}
        {showSetupGuide && (
          <div className="border-b border-emerald-200 bg-emerald-50/70 px-5 py-4 text-xs text-slate-800 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-black text-emerald-950 text-sm flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  Connect {settings.fromNumber} via Official Meta Coexistence (YCloud Free Plan ·
                  $0/month)
                </h3>
                <p className="text-slate-600 mt-0.5">
                  Zero ban risk · You keep using WhatsApp Business on your phone normally · Every
                  inbound client chat streams right here into <code className="font-mono">/admin</code>.
                </p>
              </div>
              <a
                href="https://www.ycloud.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white hover:bg-emerald-800"
              >
                Open YCloud Free Signup <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl bg-white border border-emerald-200/80 p-3 space-y-2">
                <p className="font-bold text-slate-900">Your Live Webhook Endpoint (Paste in YCloud)</p>
                <div className="flex items-center gap-1.5">
                  <Input
                    readOnly
                    value={providerStatus?.webhookUrl || 'https://silaprecast.co.ke/api/whatsapp'}
                    className="h-8 font-mono text-[11px] bg-slate-50"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 px-2.5 shrink-0"
                    onClick={() =>
                      copyText(
                        'webhook',
                        providerStatus?.webhookUrl || 'https://silaprecast.co.ke/api/whatsapp'
                      )
                    }
                  >
                    {copiedKey === 'webhook' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Subscribe to events:{' '}
                  <code className="font-mono text-emerald-800 bg-emerald-50 px-1 rounded">
                    whatsapp.inbound_message.received
                  </code>{' '}
                  and{' '}
                  <code className="font-mono text-emerald-800 bg-emerald-50 px-1 rounded">
                    whatsapp.smb.message.echoes
                  </code>
                </p>
              </div>

              <div className="rounded-xl bg-white border border-emerald-200/80 p-3 space-y-1.5">
                <p className="font-bold text-slate-900">4-Step Go-Live Checklist</p>
                <ol className="list-decimal pl-4 space-y-1 text-[11px] text-slate-700">
                  <li>
                    Sign up for <strong>YCloud Free Plan ($0/mo)</strong> and go to{' '}
                    <strong>WhatsApp → Add Number → Connect WhatsApp Business App</strong>.
                  </li>
                  <li>
                    Scan Meta&apos;s official Coexistence QR code using your phone WhatsApp Business
                    app (keeps {settings.fromNumber} active on your phone!).
                  </li>
                  <li>
                    In YCloud <strong>Developers → Webhooks</strong>, paste the Webhook URL on the
                    left and enable inbound + phone-echo events.
                  </li>
                  <li>
                    Copy your <strong>YCloud API Key</strong> and give it to Antigravity to bind
                    securely into Firebase Secret Manager (<code className="font-mono">YCLOUD_API_KEY</code>).
                  </li>
                </ol>
              </div>
            </div>
          </div>
        )}

        {/* Live Synced AI Pricing & Separate Margins Strip */}
        {livePricing && (
          <div className="border-b border-slate-200 bg-slate-50/90 px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              AI Live Synced Rates:
            </span>
            <div className="flex flex-wrap items-center gap-2 font-mono">
              <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-900">
                Flat: KES {livePricing.beamFlatRate}/m · Block {livePricing.blockFlatRate} · Margin {livePricing.flatProfitMarginPercentage}% (~KES {livePricing.flatSupplyPerSqm.toLocaleString()}/m²)
              </span>
              <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-sky-900">
                T-Beam: KES {livePricing.beamTbeamRate}/m · Block {livePricing.blockTbeamRate} · Margin {livePricing.tbeamProfitMarginPercentage}% (~KES {livePricing.tbeamSupplyPerSqm.toLocaleString()}/m²)
              </span>
            </div>
          </div>
        )}

        {/* 3-Way AI Mode + Settings Bar */}
        <CardContent className="p-4 bg-white">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* AI Mode Switcher */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5 text-[#095388]" /> Stealth AI Response Mode
                {savingSettings && <Loader2 className="h-3 w-3 animate-spin text-sky-600" />}
              </p>
              <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 gap-1">
                {(
                  [
                    {
                      id: 'off',
                      label: 'AI Off (Manual)',
                      desc: 'Store chats only',
                      activeClass: 'bg-slate-800 text-white shadow-xs',
                    },
                    {
                      id: 'copilot',
                      label: 'Stealth Copilot (Drafts)',
                      desc: '1-Click Approve',
                      activeClass: 'bg-indigo-600 text-white shadow-xs',
                    },
                    {
                      id: 'autopilot',
                      label: 'Full Auto-Pilot',
                      desc: 'Auto-Reply + PDF',
                      activeClass: 'bg-emerald-600 text-white shadow-xs',
                    },
                  ] as const
                ).map((mode) => {
                  const active = settings.aiMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      disabled={savingSettings}
                      onClick={() => updateSettings({ aiMode: mode.id })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                        active
                          ? mode.activeClass
                          : 'text-slate-600 hover:bg-white hover:text-slate-900'
                      }`}
                    >
                      <span>{mode.label}</span>
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded font-semibold ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-500'
                        }`}
                      >
                        {mode.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Guard & Beam Defaults */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 bg-slate-50">
                <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
                <span className="text-[11px] font-semibold text-slate-600">Default System:</span>
                <button
                  onClick={() =>
                    updateSettings({
                      defaultBeamType: settings.defaultBeamType === 'flat' ? 'tbeam' : 'flat',
                    })
                  }
                  className="font-black text-[#095388] underline decoration-dotted cursor-pointer"
                >
                  {settings.defaultBeamType === 'tbeam' ? 'T-Beam' : 'Flat Beam'}
                </button>
              </div>

              <button
                onClick={() =>
                  updateSettings({ autoSendQuotePdf: !settings.autoSendQuotePdf })
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  settings.autoSendQuotePdf
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Auto-Attach PDF: {settings.autoSendQuotePdf ? 'ON' : 'OFF'}
              </button>

              <button
                onClick={() =>
                  updateSettings({ autoPauseOnHumanReply: !settings.autoPauseOnHumanReply })
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  settings.autoPauseOnHumanReply
                    ? 'border-sky-200 bg-sky-50 text-sky-800'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <Pause className="h-3.5 w-3.5" />
                Pause AI When I Reply on Phone: {settings.autoPauseOnHumanReply ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Primary Sub-Tab Bar: Live Inbox vs Private AI Training Simulator */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-xs">
          <button
            onClick={() => setActiveTab('inbox')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
              activeTab === 'inbox'
                ? 'bg-[#095388] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <MessageCircle className="h-4 w-4" />
            Live WhatsApp Inbox
            {totalUnread > 0 && (
              <Badge className="bg-emerald-500 text-white border-0 text-[10px] px-1.5 py-0">
                {totalUnread}
              </Badge>
            )}
            {totalDrafts > 0 && (
              <Badge className="bg-indigo-500 text-white border-0 text-[10px] px-1.5 py-0">
                {totalDrafts} drafts
              </Badge>
            )}
          </button>

          <button
            onClick={() => setActiveTab('simulator')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
              activeTab === 'simulator'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FlaskConical className="h-4 w-4" />
            Private AI Training Simulator
            <Badge
              className={`border-0 text-[9px] px-1.5 py-0 ${
                activeTab === 'simulator'
                  ? 'bg-white/20 text-white'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              TEST LIVE NOW
            </Badge>
          </button>
        </div>

        {activeTab === 'inbox' && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => fetchInbox(selectedPhone, false)}
            disabled={loadingInbox}
            className="h-9 text-xs font-bold bg-white"
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loadingInbox ? 'animate-spin' : ''}`} />
            Refresh Chats
          </Button>
        )}
      </div>

      {/* ================= TAB 1: LIVE WHATSAPP INBOX ================= */}
      {activeTab === 'inbox' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[600px]">
          {/* Left Thread List */}
          <Card className="lg:col-span-4 border-slate-200/80 flex flex-col overflow-hidden">
            <CardHeader className="p-3.5 border-b border-slate-100 space-y-2.5 bg-slate-50/60">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-black text-slate-900">
                  Client Chats ({threads.length})
                </CardTitle>
                <span className="text-[10px] font-semibold text-slate-400">Auto-syncs 12s</span>
              </div>
              <Input
                value={threadSearch}
                onChange={(e) => setThreadSearch(e.target.value)}
                placeholder="Search name, phone, or town..."
                className="h-8 text-xs bg-white"
              />
            </CardHeader>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[540px]">
              {loadingInbox && threads.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-2">
                  <Loader2 className="h-6 w-6 animate-spin text-[#095388]" />
                  <p className="text-xs font-medium">Loading WhatsApp conversations...</p>
                </div>
              ) : filteredThreads.length === 0 ? (
                <div className="p-6 text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                    <MessageCircle className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-800">No live WhatsApp chats yet</p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Test your AI right now in the{' '}
                      <strong className="text-emerald-700">Private AI Training Simulator</strong>{' '}
                      (turn on &ldquo;Mirror into Live Inbox&rdquo; to preview Copilot drafts here),
                      or click <strong>Connect Phone</strong> above to link {settings.fromNumber}.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => setActiveTab('simulator')}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <FlaskConical className="mr-1.5 h-3.5 w-3.5" />
                    Open AI Simulator Now
                  </Button>
                </div>
              ) : (
                filteredThreads.map((thread) => {
                  const isSelected = thread.phone === selectedPhone;
                  const win = thread.freeWindow;
                  return (
                    <button
                      key={thread.id}
                      onClick={() => setSelectedPhone(thread.phone)}
                      className={`w-full text-left p-3.5 transition-colors hover:bg-slate-50 ${
                        isSelected ? 'bg-sky-50/80 border-l-4 border-l-[#095388]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-black text-slate-900 truncate">
                            {thread.clientName}
                          </p>
                          <p className="text-[10px] text-slate-500 font-mono">+{thread.phone}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="text-[10px] font-medium text-slate-400">
                            {formatShortTime(thread.lastMessageAt)}
                          </span>
                          {thread.unreadCount > 0 && (
                            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[9px] font-black text-white">
                              {thread.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="mt-1.5 text-[11px] text-slate-600 line-clamp-2">
                        {thread.lastMessageDirection === 'outbound' ? 'You: ' : ''}
                        {thread.lastMessageText || 'No messages yet'}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {win?.isOpen ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800">
                            <Clock className="h-2.5 w-2.5" /> Free {win.hoursLeft}h {win.minutesLeft}m
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                            <ShieldAlert className="h-2.5 w-2.5" /> 24h Closed · Phone Free
                          </span>
                        )}

                        {thread.source === 'click_to_whatsapp_ad' && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-800">
                            Meta Ad
                          </span>
                        )}

                        {thread.needsHumanReview && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-900">
                            Needs Human (AI Silent)
                          </span>
                        )}

                        {thread.pendingDraft && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold text-indigo-800">
                            <Sparkles className="h-2.5 w-2.5" /> AI Draft
                          </span>
                        )}

                        {thread.aiPaused && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-700">
                            <Pause className="h-2.5 w-2.5" /> AI Paused
                          </span>
                        )}

                        {thread.location && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-sky-100 px-1.5 py-0.5 text-[9px] font-bold text-sky-800">
                            <MapPin className="h-2.5 w-2.5" /> {thread.location}
                          </span>
                        )}

                        {thread.latestQuote && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-[#095388]/10 px-1.5 py-0.5 text-[9px] font-black text-[#095388]">
                            KES {Math.round(thread.latestQuote.grandTotal).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </Card>

          {/* Right Conversation Panel */}
          <Card className="lg:col-span-8 border-slate-200/80 flex flex-col overflow-hidden">
            {!selectedThread ? (
              <div className="flex flex-1 flex-col items-center justify-center p-10 text-center text-slate-400 space-y-2">
                <MessageCircle className="h-10 w-10 text-slate-300" />
                <p className="text-sm font-bold text-slate-600">Select a WhatsApp conversation</p>
                <p className="text-xs max-w-md">
                  View live client messages, review Stealth Copilot AI drafts, build &amp; share
                  instant Quote PDFs, or take over manually anytime.
                </p>
              </div>
            ) : (
              <>
                {/* Active Thread Header */}
                <div className="border-b border-slate-200 bg-slate-50/80 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#095388] text-white font-black text-xs">
                        {selectedThread.clientName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-black text-slate-900">
                            {selectedThread.clientName}
                          </h3>
                          {selectedThread.location && (
                            <Badge variant="outline" className="text-[10px] py-0 bg-white">
                              <MapPin className="mr-0.5 h-2.5 w-2.5 text-sky-600" />
                              {selectedThread.location}
                            </Badge>
                          )}
                          {selectedThread.beamType && (
                            <Badge variant="outline" className="text-[10px] py-0 bg-white">
                              {selectedThread.beamType === 'tbeam' ? 'T-Beam' : 'Flat Beam'}
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 font-mono">
                          +{selectedThread.phone}
                          {selectedThread.freeWindow?.isOpen ? (
                            <span className="ml-2 font-sans font-bold text-emerald-700">
                              ● Free KES 0 Window ({selectedThread.freeWindow.hoursLeft}h{' '}
                              {selectedThread.freeWindow.minutesLeft}m left)
                            </span>
                          ) : (
                            <span className="ml-2 font-sans font-bold text-amber-700">
                              ● 24h Window Closed — Follow up Free on Phone App
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowQuickQuote((v) => !v)}
                        className="h-8 text-[11px] font-bold bg-white border-sky-200 text-[#095388] hover:bg-sky-50"
                      >
                        <Calculator className="mr-1 h-3.5 w-3.5" />
                        Quick Quote PDF
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toggleThreadAiPause(selectedThread)}
                        className={`h-8 text-[11px] font-bold ${
                          selectedThread.aiPaused
                            ? 'bg-amber-50 border-amber-300 text-amber-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        {selectedThread.aiPaused ? (
                          <>
                            <Play className="mr-1 h-3.5 w-3.5 text-emerald-600" /> Resume AI
                          </>
                        ) : (
                          <>
                            <Pause className="mr-1 h-3.5 w-3.5 text-amber-600" /> Pause AI
                          </>
                        )}
                      </Button>

                      <a
                        href={
                          selectedThread.freeWindow?.waMeUrl ||
                          `https://wa.me/${selectedThread.phone}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                        title="Open this client chat on your phone WhatsApp Business app for KES 0"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Phone App
                      </a>
                    </div>
                  </div>

                  {/* Inline Quick Quote Generator Drawer */}
                  {showQuickQuote && (
                    <div className="mt-3 rounded-xl border border-sky-200 bg-white p-3 shadow-xs space-y-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-black text-[#095388] flex items-center gap-1.5">
                          <Calculator className="h-3.5 w-3.5" /> Build, Save &amp; Send Official
                          Quote PDF
                        </p>
                        <button
                          onClick={() => setShowQuickQuote(false)}
                          className="text-[11px] text-slate-400 hover:text-slate-700"
                        >
                          Close
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase">
                            Slab Area (m²)
                          </label>
                          <Input
                            type="number"
                            min={5}
                            value={quickAreaSqm}
                            onChange={(e) => setQuickAreaSqm(e.target.value)}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase">
                            Beam System
                          </label>
                          <select
                            value={quickBeamType}
                            onChange={(e) => setQuickBeamType(e.target.value as 'flat' | 'tbeam')}
                            className="h-8 w-full rounded-md border border-input bg-white px-2 text-xs font-semibold"
                          >
                            <option value="flat">Flat Precast Beam</option>
                            <option value="tbeam">Prestressed T-Beam</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase">
                            Site Town
                          </label>
                          <Input
                            value={quickLocation}
                            onChange={(e) => setQuickLocation(e.target.value)}
                            placeholder="e.g. Ruiru"
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="flex items-end">
                          <Button
                            size="sm"
                            disabled={generatingQuickQuote}
                            onClick={handleQuickQuote}
                            className="w-full h-8 bg-[#095388] hover:bg-[#073f69] text-white text-xs font-bold"
                          >
                            {generatingQuickQuote ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                            ) : (
                              <FileText className="h-3.5 w-3.5 mr-1" />
                            )}
                            Save &amp; {selectedThread.freeWindow?.isOpen ? 'Send PDF' : 'Save PDF'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Messages Feed */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#efeae2]/45 max-h-[380px] min-h-[260px]">
                  {loadingMessages ? (
                    <div className="flex items-center justify-center py-12 text-slate-400 gap-2">
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="text-xs">Loading chat messages...</span>
                    </div>
                  ) : messages.length === 0 ? (
                    <p className="text-center text-xs text-slate-400 py-10">
                      No messages recorded in this thread yet.
                    </p>
                  ) : (
                    messages.map((m) => {
                      const isInbound = m.direction === 'inbound';
                      return (
                        <div
                          key={m.id}
                          className={`flex ${isInbound ? 'justify-start' : 'justify-end'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs ${
                              isInbound
                                ? 'bg-white text-slate-800 border border-slate-200/80 rounded-tl-sm'
                                : m.sender === 'ai'
                                ? 'bg-emerald-50 text-slate-900 border border-emerald-200 rounded-tr-sm'
                                : m.sender === 'phone'
                                ? 'bg-sky-50 text-slate-900 border border-sky-200 rounded-tr-sm'
                                : 'bg-[#095388] text-white rounded-tr-sm'
                            }`}
                          >
                            <div className="mb-1 flex items-center justify-between gap-3">
                              <span
                                className={`text-[9px] font-black uppercase tracking-wider flex items-center gap-1 ${
                                  isInbound
                                    ? 'text-slate-400'
                                    : m.sender === 'admin'
                                    ? 'text-sky-200'
                                    : m.sender === 'phone'
                                    ? 'text-sky-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {isInbound && (
                                  <>
                                    <User className="h-2.5 w-2.5" /> Client
                                  </>
                                )}
                                {!isInbound && m.sender === 'ai' && (
                                  <>
                                    <Bot className="h-2.5 w-2.5" /> SilaPrecast AI Closer
                                  </>
                                )}
                                {!isInbound && m.sender === 'phone' && (
                                  <>
                                    <Smartphone className="h-2.5 w-2.5" /> Your Phone WhatsApp
                                  </>
                                )}
                                {!isInbound && m.sender === 'admin' && <>Admin Portal</>}
                              </span>
                              <span
                                className={`text-[9px] ${
                                  !isInbound && m.sender === 'admin'
                                    ? 'text-sky-200/80'
                                    : 'text-slate-400'
                                }`}
                              >
                                {formatShortTime(m.timestampMs)}
                              </span>
                            </div>

                            <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>

                            {m.quote && <QuoteAttachmentCard quote={m.quote} />}

                            {m.deliveryError && (
                              <p className="mt-1.5 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                                Delivery note: {m.deliveryError}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Stealth Copilot Draft Approval Box */}
                {selectedThread.pendingDraft && (
                  <div className="border-t border-indigo-200 bg-indigo-50/90 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                        <Sparkles className="h-4 w-4 text-indigo-600" />
                        Stealth Copilot Draft Ready — Review &amp; Approve
                      </p>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => discardPendingDraft(selectedThread.phone)}
                        className="h-7 text-[11px] text-slate-500 hover:text-red-600"
                      >
                        <Trash2 className="mr-1 h-3 w-3" /> Discard
                      </Button>
                    </div>

                    <Textarea
                      value={draftEditText}
                      onChange={(e) => setDraftEditText(e.target.value)}
                      rows={3}
                      className="bg-white text-xs border-indigo-200"
                    />

                    {selectedThread.pendingQuote && (
                      <QuoteAttachmentCard quote={selectedThread.pendingQuote} />
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {selectedThread.freeWindow?.isOpen ? (
                        <Button
                          size="sm"
                          disabled={sendingReply}
                          onClick={() =>
                            sendReply({
                              text: draftEditText,
                              approveDraft: true,
                              attachQuote: selectedThread.pendingQuote,
                            })
                          }
                          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                        >
                          {sendingReply ? (
                            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="mr-1.5 h-3.5 w-3.5" />
                          )}
                          Approve &amp; Send
                          {selectedThread.pendingQuote ? ' + Attach PDF' : ''}
                        </Button>
                      ) : (
                        <a
                          href={`https://wa.me/${selectedThread.phone}?text=${encodeURIComponent(
                            draftEditText
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <Smartphone className="h-3.5 w-3.5" />
                          Send Draft Free on Phone WhatsApp (KES 0)
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Bottom Manual Reply Composer / KES 0 Billing Shield */}
                <div className="border-t border-slate-200 bg-white p-3.5">
                  {selectedThread.freeWindow?.isOpen ? (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <Textarea
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder={`Reply to ${selectedThread.clientName} (KES 0 inside free window)...`}
                          rows={2}
                          className="text-xs resize-none"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              sendReply({ text: replyText });
                            }
                          }}
                        />
                        <Button
                          disabled={sendingReply || !replyText.trim()}
                          onClick={() => sendReply({ text: replyText })}
                          className="h-auto bg-emerald-600 hover:bg-emerald-700 text-white px-4 font-bold text-xs"
                        >
                          {sendingReply ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Send className="h-4 w-4 mr-1.5" /> Send
                            </>
                          )}
                        </Button>
                      </div>
                      <p className="text-[10px] text-slate-400">
                        Free 24-hour customer service window open · Sending manually automatically
                        pauses AI on this chat so you stay in control.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                          <ShieldCheck className="h-4 w-4 text-emerald-700" />
                          KES 0 Protection: Free 24-Hour API Window Expired
                        </p>
                        <p className="text-[11px] text-amber-800">
                          To make sure Meta never bills your API, website sending is locked after 24
                          hours. Follow up free directly on your phone WhatsApp Business app!
                        </p>
                      </div>
                      <a
                        href={`https://wa.me/${selectedThread.phone}?text=${encodeURIComponent(
                          replyText.trim() ||
                            `Hi ${selectedThread.clientName}, following up from SilaPrecast & EcoSlabs regarding your slab quote!`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs"
                      >
                        <Smartphone className="h-4 w-4" />
                        Follow Up Free on Phone (KES 0)
                      </a>
                    </div>
                  )}
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {/* ================= TAB 2: PRIVATE AI TRAINING SIMULATOR ================= */}
      {activeTab === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Simulator Controls & Test Scenarios */}
          <Card className="lg:col-span-4 border-slate-200/80 h-fit">
            <CardHeader className="p-4 border-b border-slate-100">
              <CardTitle className="text-sm font-black text-slate-900 flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-emerald-600" />
                Private AI Sandbox
              </CardTitle>
              <CardDescription className="text-xs">
                Test how the AI answers product questions, asks for slab measurements, saves real
                Projects + Quotes in Firestore, and generates official PDFs — completely invisible
                to customers!
              </CardDescription>
            </CardHeader>

            <CardContent className="p-4 space-y-4">
              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  1-Click Realistic Kenyan Client Tests
                </p>
                <div className="space-y-1.5">
                  {SIMULATOR_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      disabled={simRunning}
                      onClick={() => runSimulatorMessage(preset.text)}
                      className="w-full text-left rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50 hover:border-emerald-200 p-2.5 transition-colors"
                    >
                      <p className="text-xs font-bold text-slate-900">{preset.label}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                        &ldquo;{preset.text}&rdquo;
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Simulator Options
                </p>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simSaveToSystem}
                    onChange={(e) => setSimSaveToSystem(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>
                    Auto-save Quotes &amp; Projects to Firestore + generate real downloadable PDF
                  </span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simMirrorToInbox}
                    onChange={(e) => setSimMirrorToInbox(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Also mirror chat into Live Inbox (test Copilot draft approval)</span>
                </label>
              </div>

              {/* Live Extracted Lead Memory */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Building2 className="h-3 w-3" /> AI Lead Memory (Current Session)
                </p>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div>
                    <span className="text-slate-400">Client:</span>{' '}
                    <strong className="text-slate-800">{simContext.clientName || 'Unknown'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">Town:</span>{' '}
                    <strong className="text-slate-800">{simContext.location || 'Unknown'}</strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400">Preferred Beam:</span>{' '}
                    <strong className="text-slate-800">
                      {simContext.beamType === 'tbeam'
                        ? 'Prestressed T-Beam'
                        : simContext.beamType === 'flat'
                        ? 'Flat Precast Beam'
                        : `Default (${settings.defaultBeamType === 'tbeam' ? 'T-Beam' : 'Flat'})`}
                    </strong>
                  </div>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSimMessages([
                    {
                      id: 'welcome',
                      direction: 'outbound',
                      sender: 'ai',
                      text: 'Simulator reset! Send a new client message or click a preset above to test again.',
                      timestamp: new Date().toLocaleTimeString('en-KE', {
                        hour: '2-digit',
                        minute: '2-digit',
                      }),
                    },
                  ]);
                  setSimContext({ phone: '254700123456' });
                }}
                className="w-full text-xs font-bold"
              >
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Reset Test Conversation
              </Button>
            </CardContent>
          </Card>

          {/* Right Live WhatsApp Simulator Chat */}
          <Card className="lg:col-span-8 border-slate-200/80 flex flex-col overflow-hidden">
            <div className="bg-[#075E54] px-4 py-3 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 font-black text-xs">
                  SP
                </div>
                <div>
                  <p className="text-sm font-black">SilaPrecast &amp; EcoSlabs — AI Preview</p>
                  <p className="text-[10px] text-emerald-100">
                    Live Firestore Pricing · Zero Internal Buy Rates Exposed
                  </p>
                </div>
              </div>
              <Badge className="bg-emerald-400/20 text-emerald-100 border border-emerald-300/30 text-[10px]">
                Private Test Mode
              </Badge>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#efeae2] min-h-[380px] max-h-[500px]">
              {simMessages.map((m) => {
                const isClient = m.direction === 'inbound';
                return (
                  <div key={m.id} className={`flex ${isClient ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs ${
                        isClient
                          ? 'bg-[#d9fdd3] text-slate-900 rounded-tr-sm'
                          : 'bg-white text-slate-800 border border-slate-200/70 rounded-tl-sm'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-3">
                        <span className="text-[9px] font-black uppercase tracking-wider text-slate-500">
                          {isClient ? 'Simulated Client' : 'SilaPrecast AI Closer'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {m.intent && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                              {m.intent}
                            </span>
                          )}
                          <span className="text-[9px] text-slate-400">{m.timestamp}</span>
                        </div>
                      </div>

                      <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>

                      {m.extracted &&
                        (m.extracted.name ||
                          m.extracted.location ||
                          m.extracted.beamType ||
                          m.extracted.areaSqm ||
                          m.extracted.roomsCount) && (
                          <div className="mt-2 flex flex-wrap gap-1 border-t border-slate-100 pt-1.5">
                            {m.extracted.name && (
                              <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-bold text-sky-800">
                                Name: {m.extracted.name}
                              </span>
                            )}
                            {m.extracted.location && (
                              <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-bold text-sky-800">
                                Town: {m.extracted.location}
                              </span>
                            )}
                            {m.extracted.beamType && (
                              <span className="rounded bg-purple-50 px-1.5 py-0.5 text-[9px] font-bold text-purple-800">
                                System: {m.extracted.beamType === 'tbeam' ? 'T-Beam' : 'Flat Beam'}
                              </span>
                            )}
                            {m.extracted.areaSqm && (
                              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800">
                                Area: {m.extracted.areaSqm} m²
                              </span>
                            )}
                            {m.extracted.roomsCount && (
                              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800">
                                {m.extracted.roomsCount} Rooms Extracted
                              </span>
                            )}
                          </div>
                        )}

                      {m.quote && <QuoteAttachmentCard quote={m.quote} />}
                    </div>
                  </div>
                );
              })}

              {simRunning && (
                <div className="flex justify-start">
                  <div className="rounded-2xl bg-white px-4 py-2.5 text-xs text-slate-500 shadow-xs flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                    Thinking, checking live rates &amp; generating quote if measurements provided...
                  </div>
                </div>
              )}
              <div ref={simEndRef} />
            </div>

            <div className="border-t border-slate-200 bg-white p-3.5">
              <div className="flex gap-2">
                <Input
                  value={simInput}
                  onChange={(e) => setSimInput(e.target.value)}
                  placeholder='Type a client message, e.g. "Quote 150 sqm T-beam in Thika"...'
                  className="text-xs h-10"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      runSimulatorMessage();
                    }
                  }}
                />
                <Button
                  disabled={simRunning || !simInput.trim()}
                  onClick={() => runSimulatorMessage()}
                  className="h-10 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-5"
                >
                  {simRunning ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="h-4 w-4 mr-1.5" /> Test AI
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
