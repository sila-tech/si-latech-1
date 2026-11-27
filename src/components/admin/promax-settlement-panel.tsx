'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Download,
  Save,
  Plus,
  Trash2,
  Copy,
  Check,
  FileSpreadsheet,
  Loader2,
  Coins,
  Wallet,
} from 'lucide-react';
import {
  calculatePromaxSettlement,
  type PromaxPaymentRecord,
} from '@/lib/promax-settlement';
import { syncRunningProjectToFinances } from '@/lib/project-finance-sync';
import { generateQuotePdf, generatePromaxSettlementPdf } from '@/lib/pdf-utils';
import { useFirestore } from '@/firebase';
import {
  doc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

const MARGIN_PRESETS = [8, 10, 12, 15];

function fmtKes(n: number): string {
  return n.toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

interface PromaxSettlementPanelProps {
  project: any;
  pricingRates?: Record<string, number> | null;
  onSaved?: (updatedProjectPatch: any) => void;
}

export function PromaxSettlementPanel({
  project,
  pricingRates,
  onSaved,
}: PromaxSettlementPanelProps) {
  const firestore = useFirestore();
  const { toast } = useToast();

  // Compute baseline initial values from project + pricingRates
  const initial = useMemo(
    () => calculatePromaxSettlement(project, pricingRates),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project?.id]
  );

  const [soldTbeamRate, setSoldTbeamRate] = useState<number>(initial.soldTbeamRate);
  const [soldFlatBeamRate, setSoldFlatBeamRate] = useState<number>(initial.soldFlatBeamRate);
  const [soldTblockRate, setSoldTblockRate] = useState<number>(initial.soldTblockRate);
  const [soldFlatBlockRate, setSoldFlatBlockRate] = useState<number>(initial.soldFlatBlockRate);
  const [promaxTbeamBuyRate, setPromaxTbeamBuyRate] = useState<number>(initial.promaxTbeamBuyRate);
  const [promaxFlatBuyRate, setPromaxFlatBuyRate] = useState<number>(initial.promaxFlatBuyRate);
  const [profitMarginPercentage, setProfitMarginPercentage] = useState<number>(
    initial.profitMarginPercentage
  );
  const [vatOnExtraTBeamsOnly, setVatOnExtraTBeamsOnly] = useState<boolean>(
    initial.vatOnExtraTBeamsOnly
  );
  const [discountType, setDiscountType] = useState<'none' | 'percent' | 'amount'>(
    (project?.promaxSettlement?.discountType || project?.discountType || 'none') as any
  );
  const [discountValue, setDiscountValue] = useState<number>(
    Number(project?.promaxSettlement?.discountValue ?? project?.discountValue ?? 0)
  );
  const [payments, setPayments] = useState<PromaxPaymentRecord[]>(initial.payments);

  // New payment form
  const [newPayAmount, setNewPayAmount] = useState<string>('');
  const [newPayDate, setNewPayDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [newPayRef, setNewPayRef] = useState<string>('');
  const [newPayNote, setNewPayNote] = useState<string>('');

  const [isSaving, setIsSaving] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);

  // Sync local state whenever a different project is opened
  useEffect(() => {
    const fresh = calculatePromaxSettlement(project, pricingRates);
    setSoldTbeamRate(fresh.soldTbeamRate);
    setSoldFlatBeamRate(fresh.soldFlatBeamRate);
    setSoldTblockRate(fresh.soldTblockRate);
    setSoldFlatBlockRate(fresh.soldFlatBlockRate);
    setPromaxTbeamBuyRate(fresh.promaxTbeamBuyRate);
    setPromaxFlatBuyRate(fresh.promaxFlatBuyRate);
    setProfitMarginPercentage(fresh.profitMarginPercentage);
    setVatOnExtraTBeamsOnly(fresh.vatOnExtraTBeamsOnly);
    setDiscountType(
      (project?.promaxSettlement?.discountType || project?.discountType || 'none') as any
    );
    setDiscountValue(
      Number(project?.promaxSettlement?.discountValue ?? project?.discountValue ?? 0)
    );
    setPayments(fresh.payments);
  }, [project?.id, pricingRates]);

  // Live recalculated settlement
  const settlement = useMemo(
    () =>
      calculatePromaxSettlement(project, pricingRates, {
        soldTbeamRate,
        soldFlatBeamRate,
        soldTblockRate,
        soldFlatBlockRate,
        promaxTbeamBuyRate,
        promaxFlatBuyRate,
        profitMarginPercentage,
        vatOnExtraTBeamsOnly,
        discountType,
        discountValue,
        payments,
      }),
    [
      project,
      pricingRates,
      soldTbeamRate,
      soldFlatBeamRate,
      soldTblockRate,
      soldFlatBlockRate,
      promaxTbeamBuyRate,
      promaxFlatBuyRate,
      profitMarginPercentage,
      vatOnExtraTBeamsOnly,
      discountType,
      discountValue,
      payments,
    ]
  );

  // Persist negotiated rates, quote total, and Promax settlement to Firestore
  const persistToFirestore = async (
    nextPayments: PromaxPaymentRecord[],
    nextSettlement = settlement
  ) => {
    if (!firestore || !project?.id) return false;
    setIsSaving(true);
    try {
      const sanitizedPayments = nextPayments.map((p) => ({
        id: p.id,
        amount: Number(p.amount) || 0,
        date: p.date || '',
        reference: p.reference || '',
        note: p.note || '',
      }));

      const settlementDocPayload = {
        soldTbeamRate,
        soldFlatBeamRate,
        soldTblockRate,
        soldFlatBlockRate,
        promaxTbeamBuyRate,
        promaxFlatBuyRate,
        profitMarginPercentage,
        vatOnExtraTBeamsOnly,
        discountType,
        discountValue,
        payments: sanitizedPayments,
        totalGrossDue: Number(nextSettlement.totalGrossDue.toFixed(2)),
        totalVat: Number(nextSettlement.totalVat.toFixed(2)),
        totalNetDue: Number(nextSettlement.totalNetDue.toFixed(2)),
        totalPaidByPromax: Number(nextSettlement.totalPaidByPromax.toFixed(2)),
        remainingBalanceOwed: Number(nextSettlement.remainingBalanceOwed.toFixed(2)),
        netClientSale: Number(nextSettlement.netClientSale.toFixed(2)),
      };

      const projectPatch: any = {
        settings: {
          ...(project.settings || {}),
          beamType: nextSettlement.effectiveSettings.beamType,
          beamTbeamRate: soldTbeamRate,
          beamFlatRate: soldFlatBeamRate,
          blockTbeamRate: soldTblockRate,
          blockFlatRate: soldFlatBlockRate,
          profitMarginPercentage,
        },
        discountType,
        discountValue,
        profit: Number(nextSettlement.totalNetDue.toFixed(2)),
        promaxSettlement: settlementDocPayload,
        calculatedTotals: {
          ...(project.calculatedTotals || {}),
          totalArea: nextSettlement.totalArea,
          totalBlocks: nextSettlement.totalBlocks,
          totalInvoiceBeamLength: nextSettlement.calculatedTotals.totalInvoiceBeamLength,
          totalActualBeamLength: nextSettlement.calculatedTotals.totalActualBeamLength,
          beamsTonnage: nextSettlement.beamsTonnage,
          blocksTonnage: nextSettlement.blocksTonnage,
          totalTonnage: nextSettlement.totalTonnage,
          isHybrid: nextSettlement.isHybrid,
          beamType: nextSettlement.beamType,
          hybridBreakdown: nextSettlement.calculatedTotals.hybridBreakdown || null,
          precastGrandTotal: Number(nextSettlement.netClientSale.toFixed(2)),
          totalProjectProfit: Number(nextSettlement.totalNetDue.toFixed(2)),
        },
        totals: {
          ...(project.totals || {}),
          totalArea: nextSettlement.totalArea,
          totalBlocks: nextSettlement.totalBlocks,
          totalInvoiceBeamLength: nextSettlement.calculatedTotals.totalInvoiceBeamLength,
          totalActualBeamLength: nextSettlement.calculatedTotals.totalActualBeamLength,
          beamsTonnage: nextSettlement.beamsTonnage,
          blocksTonnage: nextSettlement.blocksTonnage,
          totalTonnage: nextSettlement.totalTonnage,
          isHybrid: nextSettlement.isHybrid,
          beamType: nextSettlement.beamType,
          hybridBreakdown: nextSettlement.calculatedTotals.hybridBreakdown || null,
          beamPrice:
            nextSettlement.beamType === 'tbeam' ? soldTbeamRate : soldFlatBeamRate,
          blockPrice:
            nextSettlement.beamType === 'tbeam' ? soldTblockRate : soldFlatBlockRate,
          totalProjectCost: Number(nextSettlement.netClientSale.toFixed(2)),
        },
        updatedAt: serverTimestamp(),
      };

      await updateDoc(doc(firestore, 'projects', project.id), projectPatch);

      // If this project is already running (or finished), keep its Finances ledger entry synced automatically
      if (project.status === 'running' || project.status === 'finished') {
        await syncRunningProjectToFinances(
          firestore,
          { ...project, ...projectPatch },
          pricingRates,
          nextSettlement
        );
      }

      // Also sync the latest linked quote in `quotes` collection (or create one)
      const quotesCol = collection(firestore, 'quotes');
      let matchingQuoteDoc: any = null;
      const byProjectIdSnap = await getDocs(
        query(quotesCol, where('projectId', '==', project.id))
      );
      if (!byProjectIdSnap.empty) {
        matchingQuoteDoc = byProjectIdSnap.docs[0];
      } else if (project.name) {
        const byNameSnap = await getDocs(
          query(quotesCol, where('projectName', '==', project.name))
        );
        if (!byNameSnap.empty) {
          matchingQuoteDoc = byNameSnap.docs[0];
        }
      }

      const quotePricingPayload = {
        beamTbeamRate: soldTbeamRate,
        beamFlatRate: soldFlatBeamRate,
        blockTbeamRate: soldTblockRate,
        blockFlatRate: soldFlatBlockRate,
      };

      const cleanTotalsForDb = JSON.parse(
        JSON.stringify({
          totalArea: nextSettlement.totalArea,
          totalBlocks: nextSettlement.totalBlocks,
          totalInvoiceBeamLength: nextSettlement.calculatedTotals.totalInvoiceBeamLength,
          totalActualBeamLength: nextSettlement.calculatedTotals.totalActualBeamLength,
          beamsTonnage: nextSettlement.beamsTonnage,
          blocksTonnage: nextSettlement.blocksTonnage,
          totalTonnage: nextSettlement.totalTonnage,
          isHybrid: nextSettlement.isHybrid,
          beamType: nextSettlement.beamType,
          hybridBreakdown: nextSettlement.calculatedTotals.hybridBreakdown || null,
          brc: nextSettlement.calculatedTotals.brc || { rollsNeeded: 0 },
          beamPrice:
            nextSettlement.beamType === 'tbeam' ? soldTbeamRate : soldFlatBeamRate,
          blockPrice:
            nextSettlement.beamType === 'tbeam' ? soldTblockRate : soldFlatBlockRate,
          totalProjectCost: Number(nextSettlement.netClientSale.toFixed(2)),
        })
      );

      const quotePatch: any = {
        projectId: project.id,
        projectName: project.name || 'Project',
        clientName: project.clientName || 'Valued Client',
        projectLocation: project.projectLocation || project.location || '',
        clientContact: project.clientContact || '',
        contactPerson: project.contactPerson || '',
        grandTotal: Number(nextSettlement.netClientSale.toFixed(2)),
        grossTotal: Number(nextSettlement.grossClientSale.toFixed(2)),
        discountType,
        discountValue,
        discountAmount: Number(nextSettlement.discountAmount.toFixed(2)),
        pricingRates: quotePricingPayload,
        totals: cleanTotalsForDb,
        rooms: JSON.parse(JSON.stringify(project.rooms || [])),
        updatedAt: serverTimestamp(),
      };

      if (matchingQuoteDoc) {
        await updateDoc(doc(firestore, 'quotes', matchingQuoteDoc.id), quotePatch);
      } else {
        await addDoc(quotesCol, {
          invoiceNumber: `SILA-${project.id.slice(0, 6).toUpperCase()}-REV`,
          ...quotePatch,
          createdAt: serverTimestamp(),
        });
      }

      if (onSaved) onSaved(projectPatch);
      return true;
    } catch (err) {
      console.error('Failed to save Promax settlement & revised quote:', err);
      toast({
        title: 'Save Failed',
        description: 'Could not save revised rates and settlement to database.',
        variant: 'destructive',
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveRatesOnly = async () => {
    const ok = await persistToFirestore(payments, settlement);
    if (ok) {
      toast({
        title: 'Rates & Settlement Saved',
        description: `Updated client quote (KES ${fmtKes(settlement.netClientSale)}) and Promax balance (KES ${fmtKes(settlement.remainingBalanceOwed)}).`,
      });
    }
  };

  const handleSaveAndDownloadQuote = async () => {
    const ok = await persistToFirestore(payments, settlement);
    const invNum = `SILA-${(project.id || 'QUOTE').slice(0, 6).toUpperCase()}-REV`;
    generateQuotePdf({
      invoiceNumber: invNum,
      clientInfo: {
        clientName: project.clientName || 'Valued Client',
        projectName: project.name || 'Project',
        projectLocation: project.projectLocation || project.location || 'N/A',
        clientContact: project.clientContact || 'N/A',
        contactPerson: project.contactPerson || 'N/A',
      },
      totals: {
        ...settlement.calculatedTotals,
        beamPrice: settlement.beamType === 'tbeam' ? soldTbeamRate : soldFlatBeamRate,
        blockPrice: settlement.beamType === 'tbeam' ? soldTblockRate : soldFlatBlockRate,
      },
      perRoomCalculations: settlement.calculatedTotals.perRoomCalculations || project.rooms || [],
      discountType,
      discountValue,
      beamsAndBlocksOnly: true,
      pricingRates: {
        beamTbeamRate: soldTbeamRate,
        beamFlatRate: soldFlatBeamRate,
        blockTbeamRate: soldTblockRate,
        blockFlatRate: soldFlatBlockRate,
      },
    });
    if (ok) {
      toast({
        title: 'Revised Quote Saved & Downloaded',
        description: `Saved new rates to Firestore and downloaded updated Client Quote PDF.`,
      });
    }
  };

  const handleAddPayment = async () => {
    const amt = parseFloat(newPayAmount);
    if (!amt || amt <= 0) {
      toast({
        title: 'Enter Amount',
        description: 'Please enter a positive payment amount received from Promax.',
        variant: 'destructive',
      });
      return;
    }
    const nextPayments: PromaxPaymentRecord[] = [
      ...payments,
      {
        id: `pay-${Date.now()}`,
        amount: amt,
        date: newPayDate || new Date().toISOString().slice(0, 10),
        reference: newPayRef.trim(),
        note: newPayNote.trim() || 'Promax payout',
      },
    ];
    setPayments(nextPayments);
    setNewPayAmount('');
    setNewPayRef('');
    setNewPayNote('');

    const recalculated = calculatePromaxSettlement(project, pricingRates, {
      soldTbeamRate,
      soldFlatBeamRate,
      soldTblockRate,
      soldFlatBlockRate,
      promaxTbeamBuyRate,
      promaxFlatBuyRate,
      profitMarginPercentage,
      vatOnExtraTBeamsOnly,
      discountType,
      discountValue,
      payments: nextPayments,
    });

    const ok = await persistToFirestore(nextPayments, recalculated);
    if (ok) {
      toast({
        title: 'Payment Recorded',
        description: `Logged KES ${fmtKes(amt)}. Remaining Promax balance: KES ${fmtKes(recalculated.remainingBalanceOwed)}.`,
      });
    }
  };

  const handleDeletePayment = async (payId: string) => {
    const nextPayments = payments.filter((p) => p.id !== payId);
    setPayments(nextPayments);
    const recalculated = calculatePromaxSettlement(project, pricingRates, {
      soldTbeamRate,
      soldFlatBeamRate,
      soldTblockRate,
      soldFlatBlockRate,
      promaxTbeamBuyRate,
      promaxFlatBuyRate,
      profitMarginPercentage,
      vatOnExtraTBeamsOnly,
      discountType,
      discountValue,
      payments: nextPayments,
    });
    await persistToFirestore(nextPayments, recalculated);
  };

  const handleDownloadStatementPdf = () => {
    generatePromaxSettlementPdf({
      projectInfo: {
        projectName: project.name || 'Project',
        clientName: project.clientName || 'Client',
        projectLocation: project.projectLocation || project.location || 'N/A',
      },
      settlement,
    });
  };

  const handleCopyWhatsAppStatement = () => {
    const lines = [
      `PROMAX SETTLEMENT — ${project.name || 'Project'} (${project.clientName || 'Client'})`,
      `Client Sale Total: KES ${fmtKes(settlement.netClientSale)}`,
      '',
      ...(settlement.tbeamActualM > 0
        ? [
            `T-Beam Spread (${settlement.tbeamActualM.toFixed(2)}m x KES ${(soldTbeamRate - promaxTbeamBuyRate).toFixed(0)}): KES ${fmtKes(settlement.tbeamSpread)}`,
            `Extra T-Beams (${settlement.tbeamExtraM.toFixed(2)}m x KES ${soldTbeamRate} less 16% VAT): KES ${fmtKes(settlement.tbeamExtraNet)}`,
          ]
        : []),
      ...(settlement.flatActualM > 0
        ? [
            `Flat Beam Spread (${settlement.flatActualM.toFixed(2)}m x KES ${(soldFlatBeamRate - promaxFlatBuyRate).toFixed(0)}): KES ${fmtKes(settlement.flatSpread)}`,
            `Extra Flat Beams (${settlement.flatExtraM.toFixed(2)}m x KES ${soldFlatBeamRate}${settlement.flatExtraVat > 0 ? ' less 16% VAT' : ''}): KES ${fmtKes(settlement.flatExtraNet)}`,
          ]
        : []),
      `Block Commission (${settlement.totalBlocks.toLocaleString()} pcs x KES 5): KES ${fmtKes(settlement.blockCommission)}`,
      ...(settlement.discountAmount > 0
        ? [`Bargain Discount: - KES ${fmtKes(settlement.discountAmount)}`]
        : []),
      `Total Net Due: KES ${fmtKes(settlement.totalNetDue)}`,
      `Paid So Far: KES ${fmtKes(settlement.totalPaidByPromax)}`,
      `REMAINING BALANCE DUE: KES ${fmtKes(settlement.remainingBalanceOwed)}`,
    ].join('\n');

    navigator.clipboard.writeText(lines);
    setCopiedWa(true);
    toast({ title: 'Statement Copied', description: 'Ready to paste into WhatsApp for Promax.' });
    setTimeout(() => setCopiedWa(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* SECTION 1: CUSTOMER BARGAIN / NEGOTIATED RATES & RE-DOWNLOAD */}
      <Card className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-none">
        <CardHeader className="bg-slate-50 p-4 border-b border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Coins size={16} className="text-[#095388]" />
              Customer Bargain Rates &amp; Promax Factory Buy Rates
            </CardTitle>
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-[#EEF5FA] text-[#095388]">
              {settlement.isHybrid
                ? 'Hybrid (T-Beams + Flat)'
                : settlement.beamType === 'tbeam'
                  ? 'T-Beam System'
                  : 'Flat Beam System'}
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-4 text-xs">
          {/* Sold Rates Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-700">
                Sold T-Beam (KES/m)
              </Label>
              <Input
                type="number"
                value={soldTbeamRate}
                onChange={(e) => setSoldTbeamRate(parseFloat(e.target.value) || 0)}
                className="h-9 font-mono font-bold bg-white border-slate-300"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-700">
                Sold Flat Beam (KES/m)
              </Label>
              <Input
                type="number"
                value={soldFlatBeamRate}
                onChange={(e) => setSoldFlatBeamRate(parseFloat(e.target.value) || 0)}
                className="h-9 font-mono font-bold bg-white border-slate-300"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-700">
                150mm T-Block (KES)
              </Label>
              <Input
                type="number"
                value={soldTblockRate}
                onChange={(e) => setSoldTblockRate(parseFloat(e.target.value) || 0)}
                className="h-9 font-mono font-bold bg-white border-slate-300"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-700">
                120mm Flat Block (KES)
              </Label>
              <Input
                type="number"
                value={soldFlatBlockRate}
                onChange={(e) => setSoldFlatBlockRate(parseFloat(e.target.value) || 0)}
                className="h-9 font-mono font-bold bg-white border-slate-300"
              />
            </div>
          </div>

          {/* Promax Buy Rates + Margin % + Bargain Discount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-emerald-800">
                Promax T-Beam Buy (KES/m)
              </Label>
              <Input
                type="number"
                value={promaxTbeamBuyRate}
                onChange={(e) => setPromaxTbeamBuyRate(parseFloat(e.target.value) || 0)}
                className="h-9 font-mono font-bold bg-emerald-50/50 border-emerald-300 text-emerald-950"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-emerald-800">
                Promax Flat Buy (KES/m)
              </Label>
              <Input
                type="number"
                value={promaxFlatBuyRate}
                onChange={(e) => setPromaxFlatBuyRate(parseFloat(e.target.value) || 0)}
                className="h-9 font-mono font-bold bg-emerald-50/50 border-emerald-300 text-emerald-950"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-700">
                Extra Metres Margin (%)
              </Label>
              <div className="flex items-center gap-1">
                {MARGIN_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setProfitMarginPercentage(p)}
                    className={`px-2 h-9 rounded text-[11px] font-mono font-bold border ${
                      profitMarginPercentage === p
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {p}%
                  </button>
                ))}
                <Input
                  type="number"
                  value={profitMarginPercentage}
                  onChange={(e) =>
                    setProfitMarginPercentage(Math.max(0, parseFloat(e.target.value) || 0))
                  }
                  className="h-9 w-14 font-mono font-bold text-right px-1.5"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-slate-700">
                Extra Lump-Sum Discount
              </Label>
              <div className="flex gap-1.5">
                <Select
                  value={discountType}
                  onValueChange={(v: any) => setDiscountType(v)}
                >
                  <SelectTrigger className="h-9 text-xs bg-white w-24">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="amount">KES</SelectItem>
                    <SelectItem value="percent">%</SelectItem>
                  </SelectContent>
                </Select>
                {discountType !== 'none' && (
                  <Input
                    type="number"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                    className="h-9 font-mono font-bold flex-1"
                    placeholder="0"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={vatOnExtraTBeamsOnly}
                onChange={(e) => setVatOnExtraTBeamsOnly(e.target.checked)}
                className="rounded border-slate-300 text-[#095388]"
              />
              <span>Deduct 16% VAT strictly on Extra T-Beams only (0% VAT on Extra Flat Beams)</span>
            </label>

            <div className="text-right">
              <span className="text-[10px] uppercase tracking-wider font-bold text-slate-500 block">
                Revised Client Quote (Beams &amp; Blocks)
              </span>
              <span className="font-mono text-lg font-black text-[#095388]">
                KES {fmtKes(settlement.netClientSale)}
              </span>
              <span className="text-[11px] text-slate-500 font-mono ml-2">
                ({settlement.totalTonnage.toFixed(2)} t)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={handleSaveRatesOnly}
              className="h-9 text-xs font-bold border-slate-300"
            >
              {isSaving ? (
                <Loader2 size={14} className="mr-1.5 animate-spin" />
              ) : (
                <Save size={14} className="mr-1.5" />
              )}
              Save Revised Rates
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSaving}
              onClick={handleSaveAndDownloadQuote}
              className="h-9 text-xs font-bold bg-[#095388] hover:bg-[#073F68] text-white"
            >
              {isSaving ? (
                <Loader2 size={14} className="mr-1.5 animate-spin" />
              ) : (
                <Download size={14} className="mr-1.5" />
              )}
              Save &amp; Download Revised Quote PDF
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* SECTION 2: AUTOMATIC PROMAX PROFIT & SETTLEMENT BREAKDOWN */}
      <Card className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-none">
        <CardHeader className="bg-slate-900 text-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Wallet size={16} className="text-sky-400" />
              Automatic Promax Settlement &amp; Profit Margins
            </CardTitle>
            <span className="font-mono text-xs text-sky-300 font-semibold">
              Gross {settlement.grossMarginPct.toFixed(2)}% &middot; Net{' '}
              {settlement.netMarginPct.toFixed(2)}%
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-4 text-xs">
          {/* 3 Settlement KPI Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">
                Total Net Due from Promax
              </span>
              <span className="font-mono text-lg font-black text-slate-900 mt-0.5 block">
                KES {fmtKes(settlement.totalNetDue)}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <span className="text-[10px] uppercase font-bold text-emerald-700 block">
                Paid by Promax So Far
              </span>
              <span className="font-mono text-lg font-black text-emerald-800 mt-0.5 block">
                KES {fmtKes(settlement.totalPaidByPromax)}
              </span>
            </div>
            <div
              className={`p-3 rounded-lg border ${
                settlement.remainingBalanceOwed <= 0.01
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-[#095388] text-white border-[#095388]'
              }`}
            >
              <span className="text-[10px] uppercase font-bold text-white/80 block">
                Remaining Balance Owed
              </span>
              <span className="font-mono text-lg font-black text-white mt-0.5 block">
                KES {fmtKes(settlement.remainingBalanceOwed)}
              </span>
            </div>
          </div>

          {/* Line-by-Line Profit Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 text-slate-600 uppercase text-[10px]">
                <tr>
                  <th className="text-left px-3 py-2 font-bold">Profit Component</th>
                  <th className="text-right px-3 py-2 font-bold">Gross (KES)</th>
                  <th className="text-right px-3 py-2 font-bold">16% VAT</th>
                  <th className="text-right px-3 py-2 font-bold">Net Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settlement.tbeamActualM > 0 && (
                  <>
                    <tr>
                      <td className="px-3 py-2 font-medium text-slate-800">
                        T-Beam Spread ({settlement.tbeamActualM.toFixed(2)}m &times; KES{' '}
                        {(soldTbeamRate - promaxTbeamBuyRate).toFixed(0)})
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {fmtKes(settlement.tbeamSpread)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-400">0.00</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                        {fmtKes(settlement.tbeamSpread)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-medium text-slate-800">
                        Extra T-Beams ({settlement.tbeamExtraM.toFixed(2)}m &times; KES{' '}
                        {soldTbeamRate})
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {fmtKes(settlement.tbeamExtraGross)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-red-600">
                        - {fmtKes(settlement.tbeamExtraVat)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                        {fmtKes(settlement.tbeamExtraNet)}
                      </td>
                    </tr>
                  </>
                )}
                {settlement.flatActualM > 0 && (
                  <>
                    <tr>
                      <td className="px-3 py-2 font-medium text-slate-800">
                        Flat Beam Spread ({settlement.flatActualM.toFixed(2)}m &times; KES{' '}
                        {(soldFlatBeamRate - promaxFlatBuyRate).toFixed(0)})
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {fmtKes(settlement.flatSpread)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-400">0.00</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                        {fmtKes(settlement.flatSpread)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-medium text-slate-800">
                        Extra Flat Beams ({settlement.flatExtraM.toFixed(2)}m &times; KES{' '}
                        {soldFlatBeamRate})
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {fmtKes(settlement.flatExtraGross)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-red-600">
                        {settlement.flatExtraVat > 0
                          ? `- ${fmtKes(settlement.flatExtraVat)}`
                          : '0.00'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                        {fmtKes(settlement.flatExtraNet)}
                      </td>
                    </tr>
                  </>
                )}
                <tr>
                  <td className="px-3 py-2 font-medium text-slate-800">
                    Block Commission ({settlement.totalBlocks.toLocaleString()} pcs &times; KES 5)
                  </td>
                  <td className="px-3 py-2 text-right font-mono">
                    {fmtKes(settlement.blockCommission)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-400">0.00</td>
                  <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                    {fmtKes(settlement.blockCommission)}
                  </td>
                </tr>
                {settlement.discountAmount > 0 && (
                  <tr className="bg-red-50/40">
                    <td className="px-3 py-2 font-medium text-red-700">
                      Bargain Lump-Sum Discount
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-red-700">
                      - {fmtKes(settlement.discountAmount)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-400">0.00</td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-red-700">
                      - {fmtKes(settlement.discountAmount)}
                    </td>
                  </tr>
                )}
                <tr className="bg-[#EEF5FA] font-bold">
                  <td className="px-3 py-2.5 text-[#095388]">TOTAL DUE FROM PROMAX</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-900">
                    {fmtKes(settlement.totalGrossDue)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-red-600">
                    - {fmtKes(settlement.totalVat)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#095388]">
                    KES {fmtKes(settlement.totalNetDue)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Cash-flow Reconciliation strip */}
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span>
              Client Sale: <strong className="font-mono text-slate-900">KES {fmtKes(settlement.netClientSale)}</strong>
            </span>
            <span>
              Promax Factory Cost:{' '}
              <strong className="font-mono text-slate-900">
                KES {fmtKes(settlement.totalPromaxFactoryCost)}
              </strong>
            </span>
            <span>
              Gross Surplus:{' '}
              <strong className="font-mono text-emerald-700">
                KES {fmtKes(settlement.totalGrossDue)}
              </strong>
            </span>
          </div>

          {/* SECTION 3: RECORD PROMAX PAYMENTS */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
              Payments Received from Promax ({payments.length})
            </h4>

            {payments.length > 0 && (
              <div className="space-y-1.5">
                {payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200/80"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-emerald-900">
                        KES {fmtKes(Number(pay.amount) || 0)}
                      </span>
                      <span className="text-slate-600 ml-2">{pay.date}</span>
                      {pay.reference && (
                        <span className="ml-2 font-mono text-[11px] bg-white px-1.5 py-0.5 rounded border border-emerald-200 text-slate-700">
                          {pay.reference}
                        </span>
                      )}
                      {pay.note && (
                        <span className="ml-2 text-slate-500">— {pay.note}</span>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeletePayment(pay.id)}
                      className="h-7 w-7 p-0 text-red-500 hover:bg-red-50 shrink-0"
                    >
                      <Trash2 size={13} />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Add Payment Inline Row */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="sm:col-span-3 space-y-1">
                <Label className="text-[10px] font-bold text-slate-600">Amount (KES)</Label>
                <Input
                  type="number"
                  placeholder="e.g. 35000"
                  value={newPayAmount}
                  onChange={(e) => setNewPayAmount(e.target.value)}
                  className="h-8 text-xs font-mono bg-white"
                />
              </div>
              <div className="sm:col-span-3 space-y-1">
                <Label className="text-[10px] font-bold text-slate-600">Date</Label>
                <Input
                  type="date"
                  value={newPayDate}
                  onChange={(e) => setNewPayDate(e.target.value)}
                  className="h-8 text-xs bg-white"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <Label className="text-[10px] font-bold text-slate-600">Ref / M-Pesa</Label>
                <Input
                  placeholder="Optional"
                  value={newPayRef}
                  onChange={(e) => setNewPayRef(e.target.value)}
                  className="h-8 text-xs bg-white"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <Label className="text-[10px] font-bold text-slate-600">Note</Label>
                <Input
                  placeholder="Deposit / Bal"
                  value={newPayNote}
                  onChange={(e) => setNewPayNote(e.target.value)}
                  className="h-8 text-xs bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={isSaving}
                  onClick={handleAddPayment}
                  className="w-full h-8 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <Plus size={13} className="mr-1" /> Add
                </Button>
              </div>
            </div>

            {/* Export / WhatsApp Reminder Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyWhatsAppStatement}
                className="h-9 text-xs font-bold border-slate-300"
              >
                {copiedWa ? (
                  <Check size={14} className="mr-1.5 text-emerald-600" />
                ) : (
                  <Copy size={14} className="mr-1.5" />
                )}
                {copiedWa ? 'Copied for WhatsApp' : 'Copy WhatsApp Statement'}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleDownloadStatementPdf}
                className="h-9 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white"
              >
                <FileSpreadsheet size={14} className="mr-1.5" />
                Download Settlement PDF
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
