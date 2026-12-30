'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Flame,
  CalendarClock,
  PhoneCall,
  MessageCircle,
  MapPin,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  Building2,
  Trash2,
  Sparkles,
  Loader2,
  Send,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type {
  HotDealPriority,
  HotDealRecord,
  HotDealStatus,
  HotDealType,
} from '@/lib/hot-deals';

const STATUS_META: Record<
  HotDealStatus,
  { label: string; badgeClass: string }
> = {
  new: {
    label: 'New — Call Now',
    badgeClass: 'bg-red-100 text-red-700 border-red-200',
  },
  appointment_booked: {
    label: 'Appointment Booked',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  called: {
    label: 'Called / Following Up',
    badgeClass: 'bg-sky-100 text-sky-700 border-sky-200',
  },
  visited: {
    label: 'Site / Yard Visited',
    badgeClass: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  },
  closed_won: {
    label: 'Closed Won (Paid)',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  lost: {
    label: 'Lost / Cold',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

const DEAL_TYPE_LABELS: Record<HotDealType, string> = {
  site_visit: 'Site Visit',
  yard_visit: 'Ruiru Yard Visit',
  apartment_project: 'Apartment / Multi-Storey',
  hot_slab_quote: 'Hot Slab Quote',
  call_request: 'Call Request',
};

function formatPhoneDisplay(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) {
    return `+254 ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`;
  }
  return phone ? `+${digits}` : '';
}

export function HotDealsPanel() {
  const firestore = useFirestore();
  const { toast } = useToast();

  const [deals, setDeals] = useState<HotDealRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<
    'all' | 'appointments' | 'urgent' | 'uncalled' | 'corridor' | 'won'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isRunningFollowUps, setIsRunningFollowUps] = useState(false);
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [editingNotesText, setEditingNotesText] = useState('');
  const [editingApptDate, setEditingApptDate] = useState('');

  // Add manual deal / appointment state
  const [newDeal, setNewDeal] = useState({
    clientName: '',
    phone: '',
    location: '',
    dealType: 'site_visit' as HotDealType,
    priority: 'urgent' as HotDealPriority,
    areaSqm: '',
    estimatedValueKes: '',
    appointmentDate: '',
    castingTimeline: '',
    notes: '',
  });
  const [savingNew, setSavingNew] = useState(false);

  useEffect(() => {
    if (!firestore) return;
    const q = query(
      collection(firestore, 'sales_activities'),
      where('channel', '==', 'hot_deal')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: HotDealRecord[] = [];
        snap.forEach((d) => {
          list.push({ ...(d.data() as HotDealRecord), id: d.id });
        });
        // Sort: appointments & urgent first, then newest updated
        const prioRank: Record<string, number> = { urgent: 0, hot: 1, warm: 2 };
        list.sort((a, b) => {
          const aDone = a.status === 'closed_won' || a.status === 'lost' ? 1 : 0;
          const bDone = b.status === 'closed_won' || b.status === 'lost' ? 1 : 0;
          if (aDone !== bDone) return aDone - bDone;
          const aAppt = a.appointmentDate ? 0 : 1;
          const bAppt = b.appointmentDate ? 0 : 1;
          if (aAppt !== bAppt) return aAppt - bAppt;
          const pr = (prioRank[a.priority] ?? 2) - (prioRank[b.priority] ?? 2);
          if (pr !== 0) return pr;
          return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
        });
        setDeals(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [firestore]);

  const stats = useMemo(() => {
    const active = deals.filter((d) => d.status !== 'lost');
    const appointments = active.filter(
      (d) =>
        d.status === 'appointment_booked' ||
        d.dealType === 'site_visit' ||
        d.dealType === 'yard_visit' ||
        Boolean(d.appointmentDate)
    );
    const uncalled = active.filter(
      (d) => d.status === 'new' || d.status === 'appointment_booked'
    );
    const pipelineKes = active
      .filter((d) => d.status !== 'closed_won')
      .reduce((sum, d) => sum + (Number(d.estimatedValueKes) || 0), 0);
    const corridorCount = active.filter((d) => d.inTargetCorridor).length;
    return {
      totalActive: active.length,
      appointments: appointments.length,
      uncalled: uncalled.length,
      pipelineKes,
      corridorCount,
    };
  }, [deals]);

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deals.filter((d) => {
      if (
        filterTab === 'appointments' &&
        !(
          d.status === 'appointment_booked' ||
          d.dealType === 'site_visit' ||
          d.dealType === 'yard_visit' ||
          Boolean(d.appointmentDate)
        )
      ) {
        return false;
      }
      if (filterTab === 'urgent' && d.priority !== 'urgent') return false;
      if (
        filterTab === 'uncalled' &&
        !(d.status === 'new' || d.status === 'appointment_booked')
      ) {
        return false;
      }
      if (filterTab === 'corridor' && !d.inTargetCorridor) return false;
      if (filterTab === 'won' && d.status !== 'closed_won') return false;

      if (!q) return true;
      const hay = [
        d.clientName,
        d.phone,
        d.location,
        d.appointmentDate,
        d.notes,
        d.lastClientMessage,
        d.invoiceNumber,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [deals, filterTab, searchQuery]);

  async function handleStatusChange(deal: HotDealRecord, nextStatus: HotDealStatus) {
    if (!firestore) return;
    try {
      await updateDoc(doc(firestore, 'sales_activities', deal.id), {
        status: nextStatus,
        updatedAtMs: Date.now(),
      });
      toast({
        title: 'Deal Updated',
        description: `${deal.clientName} marked as ${STATUS_META[nextStatus].label}.`,
      });
    } catch (e: any) {
      toast({
        title: 'Update Failed',
        description: e?.message || 'Could not update deal status.',
        variant: 'destructive',
      });
    }
  }

  async function handleSaveNotes(deal: HotDealRecord) {
    if (!firestore) return;
    try {
      await updateDoc(doc(firestore, 'sales_activities', deal.id), {
        notes: editingNotesText.trim(),
        appointmentDate: editingApptDate.trim() || null,
        updatedAtMs: Date.now(),
      });
      setEditingNotesId(null);
      toast({ title: 'Saved', description: 'Notes & appointment date updated.' });
    } catch (e: any) {
      toast({
        title: 'Save Failed',
        description: e?.message || 'Could not save notes.',
        variant: 'destructive',
      });
    }
  }

  async function handleDeleteDeal(deal: HotDealRecord) {
    if (!firestore) return;
    if (!window.confirm(`Remove ${deal.clientName} from Hot Deals?`)) return;
    await deleteDoc(doc(firestore, 'sales_activities', deal.id)).catch(() => {});
  }

  async function handleAddManualDeal() {
    if (!firestore) return;
    const rawDigits = newDeal.phone.replace(/\D/g, '');
    const cleanPhone = rawDigits.startsWith('0')
      ? `254${rawDigits.slice(1)}`
      : rawDigits.startsWith('254')
      ? rawDigits
      : rawDigits;
    if (!cleanPhone || cleanPhone.length < 9) {
      toast({
        title: 'Valid Phone Required',
        description: 'Enter a Kenyan phone number (e.g. 0722123456).',
        variant: 'destructive',
      });
      return;
    }

    setSavingNew(true);
    try {
      const docId = `deal_${cleanPhone}`;
      const now = Date.now();
      const loc = newDeal.location.trim();
      const inTargetCorridor =
        /\b(kiambu|ruiru|juja|thika|kikuyu|limuru|nairobi|embakasi|tassia|karen|utawala|ruai|kamulu|joska|malaa|machakos|syokimau|mlolongo|athi\s*river|makueni|wote|emali|makindu|murang'?a|kenol|kangema|kirinyaga|embu|meru|nkubu|nanyuki|laikipia|nyeri|isiolo)\b/i.test(
          loc
        );

      const payload: HotDealRecord = {
        id: docId,
        channel: 'hot_deal',
        phone: cleanPhone,
        clientName: newDeal.clientName.trim() || `+${cleanPhone}`,
        location: loc,
        inTargetCorridor,
        dealType: newDeal.dealType,
        priority: newDeal.priority,
        status: newDeal.appointmentDate.trim() ? 'appointment_booked' : 'new',
        ...(newDeal.areaSqm ? { areaSqm: Number(newDeal.areaSqm) } : {}),
        ...(newDeal.estimatedValueKes
          ? { estimatedValueKes: Number(newDeal.estimatedValueKes) }
          : {}),
        ...(newDeal.appointmentDate.trim()
          ? { appointmentDate: newDeal.appointmentDate.trim() }
          : {}),
        ...(newDeal.castingTimeline.trim()
          ? { castingTimeline: newDeal.castingTimeline.trim() }
          : {}),
        notes: newDeal.notes.trim(),
        source: 'manual_admin',
        createdAtMs: now,
        updatedAtMs: now,
      };
      await setDoc(doc(firestore, 'sales_activities', docId), payload, { merge: true });
      setIsAddOpen(false);
      setNewDeal({
        clientName: '',
        phone: '',
        location: '',
        dealType: 'site_visit',
        priority: 'urgent',
        areaSqm: '',
        estimatedValueKes: '',
        appointmentDate: '',
        castingTimeline: '',
        notes: '',
      });
      toast({
        title: 'Hot Deal Recorded',
        description: `${payload.clientName} added to Hot Deals & Appointments.`,
      });
    } catch (e: any) {
      toast({
        title: 'Error',
        description: e?.message || 'Failed to save deal.',
        variant: 'destructive',
      });
    } finally {
      setSavingNew(false);
    }
  }

  async function handleRunFollowUps() {
    setIsRunningFollowUps(true);
    try {
      const res = await fetch('/api/whatsapp/follow-ups?minHours=14', {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Follow-up run failed');
      }
      toast({
        title: `Free Quote Follow-Ups Complete`,
        description:
          data.sentCount > 0
            ? `Sent warm check-ins to ${data.sentCount} quoted client(s) inside their free window!`
            : `Checked ${data.checkedThreads} chats — no unfollowed quotes currently due in the 14–23h free window.`,
      });
    } catch (e: any) {
      toast({
        title: 'Follow-Up Error',
        description: e?.message || 'Could not trigger follow-ups.',
        variant: 'destructive',
      });
    } finally {
      setIsRunningFollowUps(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Flame className="h-7 w-7 text-orange-500" />
            Hot Deals &amp; Appointments
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Auto-logged site visits, Ruiru yard visits, apartment projects &amp; ready-to-cast slab quotes across your 9 target counties.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRunFollowUps}
            disabled={isRunningFollowUps}
            className="border-emerald-300 text-emerald-700 hover:bg-emerald-50 font-bold text-xs rounded-xl h-9"
          >
            {isRunningFollowUps ? (
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5 mr-1.5" />
            )}
            Run Free Quote Follow-Ups
          </Button>
          <Button
            size="sm"
            onClick={() => setIsAddOpen(true)}
            className="bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-xl h-9 shadow-sm"
          >
            <Plus className="h-4 w-4 mr-1" /> Log Deal / Visit
          </Button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-orange-200/80 bg-gradient-to-br from-orange-50 to-white shadow-xs">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600 flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5" /> Booked Visits &amp; Calls
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">{stats.appointments}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Site visits &amp; Ruiru yard</p>
          </CardContent>
        </Card>
        <Card className="border-red-200/80 bg-gradient-to-br from-red-50 to-white shadow-xs">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-red-600 flex items-center gap-1.5">
              <PhoneCall className="h-3.5 w-3.5" /> Needs Call Today
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">{stats.uncalled}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">New or awaiting confirmation</p>
          </CardContent>
        </Card>
        <Card className="border-sky-200/80 bg-gradient-to-br from-sky-50 to-white shadow-xs">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700 flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5" /> Open Slab Pipeline
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              KES {stats.pipelineKes.toLocaleString('en-KE')}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.totalActive} active hot deals</p>
          </CardContent>
        </Card>
        <Card className="border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white shadow-xs">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" /> Target Corridor
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">{stats.corridorCount}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Nairobi, Kiambu, Mt. Kenya, Eastern</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: `All (${deals.length})` },
            { id: 'appointments', label: 'Appointments & Visits' },
            { id: 'urgent', label: 'Urgent Priority' },
            { id: 'uncalled', label: 'Needs Call' },
            { id: 'corridor', label: 'Target Corridor' },
            { id: 'won', label: 'Closed Won' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                filterTab === tab.id
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-64">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search phone, town, notes..."
            className="pl-8 h-9 text-xs bg-white rounded-xl"
          />
        </div>
      </div>

      {/* Deals List */}
      {loading ? (
        <div className="py-16 flex items-center justify-center text-slate-400 gap-2 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-orange-500" /> Loading hot deals &amp; appointments...
        </div>
      ) : filteredDeals.length === 0 ? (
        <Card className="border-dashed border-2 border-slate-200 shadow-none">
          <CardContent className="py-14 text-center text-slate-500 text-sm">
            No hot deals match this filter yet. New site visits, booked dates, and high-value WhatsApp slab quotes will appear here automatically.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredDeals.map((deal) => {
            const st = STATUS_META[deal.status] || STATUS_META.new;
            const isEditing = editingNotesId === deal.id;
            return (
              <Card
                key={deal.id}
                className={`border transition-all shadow-xs ${
                  deal.appointmentDate
                    ? 'border-l-4 border-l-amber-500 border-amber-200/80 bg-amber-50/20'
                    : deal.priority === 'urgent'
                    ? 'border-l-4 border-l-red-500 border-slate-200 bg-white'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <CardContent className="p-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    {/* Left Info */}
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-slate-900 text-base">
                          {deal.clientName}
                        </span>
                        <span className="font-mono text-xs font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                          {formatPhoneDisplay(deal.phone)}
                        </span>
                        <Badge variant="outline" className={`text-[10px] font-bold ${st.badgeClass}`}>
                          {st.label}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="text-[10px] font-bold bg-slate-100 text-slate-700 border-slate-200"
                        >
                          {DEAL_TYPE_LABELS[deal.dealType] || deal.dealType}
                        </Badge>
                        {deal.inTargetCorridor && (
                          <Badge className="text-[10px] font-bold bg-emerald-600 text-white border-0">
                            Target Corridor
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        {deal.location && (
                          <span className="flex items-center gap-1 font-semibold text-slate-800">
                            <MapPin className="h-3.5 w-3.5 text-rose-500" /> {deal.location}
                          </span>
                        )}
                        {deal.appointmentDate && (
                          <span className="flex items-center gap-1 font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300">
                            <CalendarClock className="h-3.5 w-3.5" /> Visit Date: {deal.appointmentDate}
                          </span>
                        )}
                        {deal.areaSqm ? (
                          <span className="font-bold text-slate-800">
                            Slab: {deal.areaSqm} m²
                          </span>
                        ) : null}
                        {deal.estimatedValueKes ? (
                          <span className="font-black text-emerald-700">
                            Est. KES {Number(deal.estimatedValueKes).toLocaleString('en-KE')}
                          </span>
                        ) : null}
                        {deal.invoiceNumber && (
                          <span className="font-mono text-[11px] text-slate-500">
                            Ref: {deal.invoiceNumber}
                          </span>
                        )}
                        {deal.castingTimeline && (
                          <span className="text-orange-700 font-semibold">
                            Timeline: {deal.castingTimeline}
                          </span>
                        )}
                      </div>

                      {deal.lastClientMessage && (
                        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/70 rounded-lg px-3 py-1.5 italic">
                          &ldquo;{deal.lastClientMessage}&rdquo;
                        </p>
                      )}

                      {isEditing ? (
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <Input
                            value={editingApptDate}
                            onChange={(e) => setEditingApptDate(e.target.value)}
                            placeholder="Appointment date (e.g. 4th Jan 2027)"
                            className="h-8 text-xs sm:w-52 bg-white"
                          />
                          <Input
                            value={editingNotesText}
                            onChange={(e) => setEditingNotesText(e.target.value)}
                            placeholder="Call notes / next action..."
                            className="h-8 text-xs flex-1 bg-white"
                          />
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              onClick={() => handleSaveNotes(deal)}
                              className="h-8 text-xs bg-sky-600 hover:bg-sky-700 text-white"
                            >
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingNotesId(null)}
                              className="h-8 text-xs"
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span>
                            <strong className="text-slate-700">Notes:</strong>{' '}
                            {deal.notes || 'No notes yet'}
                          </span>
                          <button
                            onClick={() => {
                              setEditingNotesId(deal.id);
                              setEditingNotesText(deal.notes || '');
                              setEditingApptDate(deal.appointmentDate || '');
                            }}
                            className="text-sky-600 hover:underline font-semibold text-[11px]"
                          >
                            Edit
                          </button>
                          {deal.followUpSentAtMs && (
                            <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-0.5 ml-2">
                              <CheckCircle2 className="h-3 w-3" /> 20h Follow-Up Sent
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right Action Controls */}
                    <div className="flex flex-wrap lg:flex-col items-center lg:items-end gap-2 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`tel:+${deal.phone.replace(/\D/g, '')}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs"
                        >
                          <PhoneCall className="h-3.5 w-3.5" /> Call Now
                        </a>
                        <a
                          href={`https://wa.me/${deal.phone.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-xs"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                        </a>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDeleteDeal(deal)}
                          className="h-8 w-8 text-slate-400 hover:text-red-600"
                          title="Delete record"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      <select
                        value={deal.status}
                        onChange={(e) =>
                          handleStatusChange(deal, e.target.value as HotDealStatus)
                        }
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700"
                      >
                        {Object.entries(STATUS_META).map(([val, meta]) => (
                          <option key={val} value={val}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Manual Add Deal / Appointment Modal */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="w-[94vw] sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black">
              <Sparkles className="h-5 w-5 text-orange-500" /> Record Hot Deal / Appointment
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2 text-xs">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Client Name</label>
              <Input
                value={newDeal.clientName}
                onChange={(e) => setNewDeal({ ...newDeal, clientName: e.target.value })}
                placeholder="e.g. Mr. Kamau"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Phone *</label>
              <Input
                value={newDeal.phone}
                onChange={(e) => setNewDeal({ ...newDeal, phone: e.target.value })}
                placeholder="0722 123 456"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Site Location</label>
              <Input
                value={newDeal.location}
                onChange={(e) => setNewDeal({ ...newDeal, location: e.target.value })}
                placeholder="e.g. Embu / Juja / Ruiru"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Deal Type</label>
              <select
                value={newDeal.dealType}
                onChange={(e) =>
                  setNewDeal({ ...newDeal, dealType: e.target.value as HotDealType })
                }
                className="w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold"
              >
                <option value="site_visit">Technician Site Visit</option>
                <option value="yard_visit">Ruiru Yard Visit</option>
                <option value="apartment_project">Apartment / Multi-Storey</option>
                <option value="hot_slab_quote">Hot Slab Quote</option>
                <option value="call_request">Call Request</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Appointment Date</label>
              <Input
                value={newDeal.appointmentDate}
                onChange={(e) =>
                  setNewDeal({ ...newDeal, appointmentDate: e.target.value })
                }
                placeholder="e.g. 4th Jan 2027"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Slab Area (m²)</label>
              <Input
                type="number"
                value={newDeal.areaSqm}
                onChange={(e) => setNewDeal({ ...newDeal, areaSqm: e.target.value })}
                placeholder="e.g. 155"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Est. Value (KES)</label>
              <Input
                type="number"
                value={newDeal.estimatedValueKes}
                onChange={(e) =>
                  setNewDeal({ ...newDeal, estimatedValueKes: e.target.value })
                }
                placeholder="e.g. 450000"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Casting Timeline</label>
              <Input
                value={newDeal.castingTimeline}
                onChange={(e) =>
                  setNewDeal({ ...newDeal, castingTimeline: e.target.value })
                }
                placeholder="e.g. Walls at ring beam"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">Notes</label>
              <Input
                value={newDeal.notes}
                onChange={(e) => setNewDeal({ ...newDeal, notes: e.target.value })}
                placeholder="Any key instructions or follow-up details..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAddManualDeal}
              disabled={savingNew}
              className="bg-orange-600 hover:bg-orange-700 text-white font-bold"
            >
              {savingNew && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
              Save Deal / Appointment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
