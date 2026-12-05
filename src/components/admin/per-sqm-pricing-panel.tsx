'use client';

import React, { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Calculator,
  SlidersHorizontal,
  TrendingUp,
  ShieldCheck,
  Layers,
  Target,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
} from 'lucide-react';
import {
  calculatePerSqmPricing,
  solveRatesForTargetPerSqm,
  type LivePricingInputs,
  type SystemPerSqmBreakdown,
  type TargetPriceAdjustMode,
} from '@/lib/per-sqm-pricing';

interface PerSqmPricingPanelProps {
  rates?: LivePricingInputs | null;
  compact?: boolean;
  onOpenRatesModal?: () => void;
  onApplyRates?: (patch: Partial<LivePricingInputs>) => void;
}

const fmtKes = (val: number) =>
  `KES ${Math.round(val).toLocaleString('en-KE')}`;

const fmtKesExact = (val: number) =>
  `KES ${val.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function SystemBreakdownCard({
  data,
  marginPct,
  compact,
}: {
  data: SystemPerSqmBreakdown;
  marginPct: number;
  compact?: boolean;
}) {
  const isTbeam = data.system === 'tbeam';
  const accentBorder = isTbeam ? 'border-amber-200/90' : 'border-sky-200/90';
  const accentHeaderBg = isTbeam
    ? 'bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-200/80'
    : 'bg-gradient-to-r from-sky-50 to-blue-50 border-b border-sky-200/80';
  const accentBadge = isTbeam
    ? 'bg-amber-500 text-slate-950'
    : 'bg-[#095388] text-white';

  return (
    <div className={`rounded-xl border ${accentBorder} bg-white overflow-hidden shadow-2xs`}>
      {/* Header */}
      <div className={`px-3.5 py-2.5 flex items-center justify-between gap-2 ${accentHeaderBg}`}>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900 text-xs sm:text-sm">
              {data.label}
            </span>
            <Badge className={`text-[10px] font-bold px-1.5 py-0 border-0 ${accentBadge}`}>
              {isTbeam ? 'Zero Formwork' : 'No Trappers'}
            </Badge>
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5 font-mono">
            Sell: KES {data.sellBeamRate.toLocaleString()}/m · Buy: KES {data.buyBeamRate.toLocaleString()}/m · Block: KES {data.sellBlockRate.toLocaleString()}
          </p>
        </div>
        <div className="text-right shrink-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
            Client Supply / m²
          </span>
          <span className="font-mono text-base sm:text-lg font-black text-slate-950">
            {fmtKes(data.clientQuoteSupplyPerSqm)}
          </span>
        </div>
      </div>

      {/* 4 Pricing Tiers */}
      <div className="divide-y divide-slate-100 text-xs">
        <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-white">
          <div>
            <span className="font-semibold text-slate-800 block">
              1. Client Quote ({marginPct}% extra m + sell rate)
            </span>
            <span className="text-[10px] text-slate-500 font-mono">
              {data.invoicedBeamsPerSqm.toFixed(2)}m × {data.sellBeamRate.toLocaleString()} + {data.blocksPerSqm} × {data.sellBlockRate}
            </span>
          </div>
          <span className="font-mono font-bold text-slate-950 shrink-0">
            {fmtKes(data.clientQuoteSupplyPerSqm)} / m²
          </span>
        </div>

        <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-slate-50/40">
          <div>
            <span className="font-semibold text-slate-700 block">
              2. Without {marginPct}% Extra Metres
            </span>
            <span className="text-[10px] text-slate-500 font-mono">
              {data.actualBeamsPerSqm.toFixed(2)}m actual × {data.sellBeamRate.toLocaleString()} + {data.blocksPerSqm} × {data.sellBlockRate}
            </span>
          </div>
          <span className="font-mono font-bold text-slate-800 shrink-0">
            {fmtKes(data.noExtraMetresSupplyPerSqm)} / m²
          </span>
        </div>

        <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-amber-50/40">
          <div>
            <span className="font-bold text-amber-900 block">
              3. Without Beam Profits (Buy Rate)
            </span>
            <span className="text-[10px] text-amber-800/80 font-mono">
              {data.actualBeamsPerSqm.toFixed(2)}m × {data.buyBeamRate.toLocaleString()} buy + {data.blocksPerSqm} × {data.sellBlockRate}
            </span>
          </div>
          <span className="font-mono font-extrabold text-amber-900 shrink-0">
            {fmtKes(data.noBeamProfitSupplyPerSqm)} / m²
          </span>
        </div>

        <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-emerald-50/50">
          <div>
            <span className="font-bold text-emerald-900 block flex items-center gap-1">
              <ShieldCheck size={12} className="text-emerald-600" />
              4. Pure Factory Floor (Break-Even)
            </span>
            <span className="text-[10px] text-emerald-800/80 font-mono">
              {data.actualBeamsPerSqm.toFixed(2)}m × {data.buyBeamRate.toLocaleString()} + {data.blocksPerSqm} × {data.netBlockCost} net block
            </span>
          </div>
          <span className="font-mono font-black text-emerald-900 shrink-0">
            {fmtKes(data.pureFactoryFloorSupplyPerSqm)} / m²
          </span>
        </div>

        {/* Complete Installed Slab Row */}
        <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-slate-50">
          <div>
            <span className="font-semibold text-slate-700 block">
              Complete Slab (+ Concrete, BRC{isTbeam ? '' : ', Props'} &amp; Labour)
            </span>
            <span className="text-[10px] text-slate-500">
              Factory floor complete: <strong className="font-mono text-slate-700">{fmtKes(data.pureFactoryCompleteSlabPerSqm)}/m²</strong>
            </span>
          </div>
          <span className="font-mono font-bold text-[#095388] shrink-0">
            ~{fmtKes(data.clientCompleteSlabPerSqm)} / m²
          </span>
        </div>
      </div>

      {/* Profit Cushion Footer */}
      <div className="px-3.5 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="space-y-0.5">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
            Net Profit Cushion / m² ({data.netMarginPct.toFixed(1)}%)
          </span>
          {!compact && (
            <span className="text-[10px] text-slate-300 font-mono block">
              Spread {fmtKes(data.unitSpreadPerSqm)} + Extra(net) {fmtKes(data.extraMetresNetPerSqm)} + Blk {fmtKes(data.blockCommissionPerSqm)}
            </span>
          )}
        </div>
        <div className="text-right">
          <span className="font-mono font-black text-sm text-emerald-400 block">
            {fmtKesExact(data.totalNetProfitPerSqm)} / m²
          </span>
          <span className="text-[10px] text-slate-400 font-mono">
            Gross: {fmtKesExact(data.totalGrossProfitPerSqm)}
          </span>
        </div>
      </div>
    </div>
  );
}

function TargetPerSqmControl({
  rates,
  compact,
  onApplyRates,
}: {
  rates?: LivePricingInputs | null;
  compact?: boolean;
  onApplyRates?: (patch: Partial<LivePricingInputs>) => void;
}) {
  const [targetSystem, setTargetSystem] = useState<'tbeam' | 'flat'>('tbeam');
  const [targetPrice, setTargetPrice] = useState<string>('3000');
  const [adjustMode, setAdjustMode] = useState<TargetPriceAdjustMode>('beam_rate');
  const [appliedFlash, setAppliedFlash] = useState(false);

  const currentSummary = useMemo(() => calculatePerSqmPricing(rates), [rates]);
  const currentSys = targetSystem === 'tbeam' ? currentSummary.tbeam : currentSummary.flat;

  const numericTarget = Number(targetPrice);
  const hasValidTarget = targetPrice !== '' && Number.isFinite(numericTarget) && numericTarget > 0;

  const solved = useMemo(() => {
    if (!hasValidTarget) return null;
    return solveRatesForTargetPerSqm(targetSystem, numericTarget, adjustMode, rates);
  }, [hasValidTarget, targetSystem, numericTarget, adjustMode, rates]);

  const handleSystemSwitch = (nextSys: 'tbeam' | 'flat') => {
    setTargetSystem(nextSys);
    setTargetPrice(nextSys === 'tbeam' ? '3000' : '1750');
    setAppliedFlash(false);
  };

  const handleApply = () => {
    if (!solved || !onApplyRates) return;
    onApplyRates(solved.patch);
    setAppliedFlash(true);
    setTimeout(() => setAppliedFlash(false), 3000);
  };

  const quickPresets = targetSystem === 'tbeam'
    ? [2800, 3000, 3200, 3440]
    : [1650, 1750, 1800, 1950];

  const modeOptions: { id: TargetPriceAdjustMode; label: string; desc: string }[] = [
    { id: 'beam_rate', label: 'Beam Rate Only', desc: 'Keeps block & margin %' },
    { id: 'beam_and_block', label: 'Beams + Blocks', desc: 'Scales both prices' },
    { id: 'profit_margin', label: 'Profit Margin %', desc: 'Adjusts % markup' },
  ];

  return (
    <div className="rounded-xl border border-[#095388]/25 bg-gradient-to-br from-sky-50/70 via-white to-amber-50/40 p-3.5 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-bold text-slate-900 text-xs sm:text-[13px] flex items-center gap-1.5">
            <Target size={15} className="text-[#095388]" />
            Set Target Price Per m² → Auto-Adjust Rates or Margin
          </h4>
          <p className="text-[11px] text-slate-600 mt-0.5">
            Type the per-m² price you want to quote (single beams only) and pick whether to update Beam Rate, Beams + Blocks, or Profit Margin %.
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => handleSystemSwitch('tbeam')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
              targetSystem === 'tbeam'
                ? 'bg-amber-500 text-slate-950 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            T-Beam
          </button>
          <button
            type="button"
            onClick={() => handleSystemSwitch('flat')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
              targetSystem === 'flat'
                ? 'bg-[#095388] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Flat Beam
          </button>
        </div>
      </div>

      {/* Input + Mode Row */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
        <div className="sm:col-span-5 space-y-1.5">
          <label className="text-[11px] font-bold text-slate-700 block">
            Target Precast Supply Price (KES / m²)
          </label>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-2 rounded-lg">
              KES
            </span>
            <Input
              type="number"
              min="100"
              step="50"
              value={targetPrice}
              onChange={(e) => {
                setTargetPrice(e.target.value);
                setAppliedFlash(false);
              }}
              placeholder={targetSystem === 'tbeam' ? '3000' : '1750'}
              className="h-9 font-mono font-black text-sm bg-white text-slate-950 border-[#095388]/40"
            />
            <span className="text-xs font-bold text-slate-500 shrink-0">/ m²</span>
          </div>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {quickPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setTargetPrice(String(preset));
                  setAppliedFlash(false);
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors ${
                  Number(targetPrice) === preset
                    ? 'bg-[#095388] text-white border-[#095388]'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                }`}
              >
                {preset.toLocaleString()}
              </button>
            ))}
          </div>
        </div>

        <div className="sm:col-span-7 space-y-1.5">
          <label className="text-[11px] font-bold text-slate-700 block">
            What Should Adjust?
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {modeOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setAdjustMode(opt.id);
                  setAppliedFlash(false);
                }}
                className={`text-left p-2 rounded-lg border transition-all ${
                  adjustMode === opt.id
                    ? 'bg-[#095388] text-white border-[#095388] shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                }`}
              >
                <span className="text-[11px] font-bold block leading-tight">{opt.label}</span>
                <span
                  className={`text-[9.5px] block mt-0.5 leading-tight ${
                    adjustMode === opt.id ? 'text-sky-100' : 'text-slate-500'
                  }`}
                >
                  {opt.desc}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Calculated Result Preview */}
      {solved && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className={`rounded-md p-2 border ${solved.newBeamRate !== currentSys.sellBeamRate ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200/70'}`}>
              <span className="text-[10px] text-slate-500 font-semibold block">
                {targetSystem === 'tbeam' ? 'T-Beam Rate' : 'Flat Beam Rate'}
              </span>
              <span className="font-mono font-black text-slate-950 text-xs flex items-center gap-1 flex-wrap">
                {solved.newBeamRate !== currentSys.sellBeamRate && (
                  <>
                    <span className="line-through text-slate-400 font-normal">
                      {currentSys.sellBeamRate.toLocaleString()}
                    </span>
                    <ArrowRight size={10} className="text-amber-600" />
                  </>
                )}
                KES {solved.newBeamRate.toLocaleString()}/m
              </span>
            </div>

            <div className={`rounded-md p-2 border ${solved.newBlockRate !== currentSys.sellBlockRate ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200/70'}`}>
              <span className="text-[10px] text-slate-500 font-semibold block">
                Block Rate
              </span>
              <span className="font-mono font-black text-slate-950 text-xs flex items-center gap-1 flex-wrap">
                {solved.newBlockRate !== currentSys.sellBlockRate && (
                  <>
                    <span className="line-through text-slate-400 font-normal">
                      {currentSys.sellBlockRate.toLocaleString()}
                    </span>
                    <ArrowRight size={10} className="text-amber-600" />
                  </>
                )}
                KES {solved.newBlockRate.toLocaleString()}/pc
              </span>
            </div>

            <div className={`rounded-md p-2 border ${solved.newMarginPct !== currentSummary.marginPct ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200/70'}`}>
              <span className="text-[10px] text-slate-500 font-semibold block">
                Profit Margin %
              </span>
              <span className="font-mono font-black text-slate-950 text-xs flex items-center gap-1 flex-wrap">
                {solved.newMarginPct !== currentSummary.marginPct && (
                  <>
                    <span className="line-through text-slate-400 font-normal">
                      {currentSummary.marginPct}%
                    </span>
                    <ArrowRight size={10} className="text-amber-600" />
                  </>
                )}
                {solved.newMarginPct}%
              </span>
            </div>

            <div className={`rounded-md p-2 border ${solved.isBelowFactoryFloor ? 'bg-red-50 border-red-300' : 'bg-emerald-50 border-emerald-200'}`}>
              <span className={`text-[10px] font-semibold block ${solved.isBelowFactoryFloor ? 'text-red-700' : 'text-emerald-800'}`}>
                New Net Profit / m²
              </span>
              <span className={`font-mono font-black text-xs block ${solved.isBelowFactoryFloor ? 'text-red-700' : 'text-emerald-900'}`}>
                {fmtKesExact(solved.netProfitPerSqm)}
              </span>
            </div>
          </div>

          {solved.isBelowFactoryFloor && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-2.5 py-2 text-[11px] text-red-800 font-semibold">
              <AlertTriangle size={14} className="text-red-600 shrink-0 mt-0.5" />
              <span>
                Warning: {fmtKes(solved.achievedPricePerSqm)}/m² is below your Pure Factory Floor ({fmtKes(solved.factoryFloorPerSqm)}/m²). You would make a loss at this price.
              </span>
            </div>
          )}

          {solved.hitZeroMarginFloor && !solved.isBelowFactoryFloor && (
            <div className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-2 text-[11px] text-emerald-900">
              <Info size={14} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>
                At KES {currentSys.sellBeamRate.toLocaleString()}/m, even <strong>0%</strong> margin is {fmtKes(currentSys.noExtraMetresSupplyPerSqm)}/m². Setting <strong>0% margin</strong> + <strong>KES {solved.newBeamRate.toLocaleString()}/m</strong> hits {fmtKes(solved.achievedPricePerSqm)}/m² with <strong>zero VAT loss</strong> (highest net profit!).
              </span>
            </div>
          )}

          {solved.sharedMarginNote && (
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[10.5px] text-amber-900">
              <Info size={13} className="text-amber-600 shrink-0 mt-0.5" />
              <span>{solved.sharedMarginNote}</span>
            </div>
          )}

          {onApplyRates && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-600">
                Achieved supply rate: <strong className="font-mono text-slate-950">{fmtKes(solved.achievedPricePerSqm)} / m²</strong>
              </span>
              <Button
                type="button"
                size="sm"
                onClick={handleApply}
                className={`h-8 text-xs font-bold rounded-lg gap-1.5 ${
                  appliedFlash
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-[#095388] hover:bg-[#073F68] text-white'
                }`}
              >
                {appliedFlash ? (
                  <>
                    <CheckCircle2 size={14} />
                    {compact ? 'Applied to Fields Above — Click Save Below' : 'Applied — Ready to Save'}
                  </>
                ) : (
                  <>
                    <SlidersHorizontal size={13} />
                    {compact ? 'Apply to Rate Fields Above' : 'Apply & Review in Rate Editor'}
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function PerSqmPricingPanel({
  rates,
  compact = false,
  onOpenRatesModal,
  onApplyRates,
}: PerSqmPricingPanelProps) {
  const [simArea, setSimArea] = useState<string>('100');
  const summary = useMemo(() => calculatePerSqmPricing(rates), [rates]);

  const numericArea = Math.max(0, Number(simArea) || 0);

  if (compact) {
    return (
      <div className="space-y-3 bg-slate-50/90 border border-slate-200 rounded-xl p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <div>
            <h4 className="font-bold text-slate-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
              <Calculator size={14} className="text-[#095388]" /> Live Single-Beam Price / m² Preview
            </h4>
            <p className="text-[10.5px] text-slate-500 mt-0.5">
              Updates live as you edit rates above · Single beams only ({summary.actualBeamsPerSqm}m actual → {summary.invoicedBeamsPerSqm.toFixed(2)}m billed · {summary.blocksPerSqm} blocks/m²)
            </p>
          </div>
          <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
            Live Simulator
          </Badge>
        </div>

        {/* Reverse Target Price / m² Tool inside Modal */}
        <TargetPerSqmControl rates={rates} compact onApplyRates={onApplyRates} />

        <div className="grid grid-cols-1 gap-3">
          <SystemBreakdownCard data={summary.tbeam} marginPct={summary.marginPct} compact />
          <SystemBreakdownCard data={summary.flat} marginPct={summary.marginPct} compact />
        </div>
      </div>
    );
  }

  return (
    <Card className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calculator size={18} className="text-[#095388]" /> Single-Beam Price Per m² &amp; Profit Floor
            </h2>
            <Badge variant="outline" className="text-[10px] font-bold bg-slate-100 text-slate-700 border-slate-200">
              Single Beams Only · {summary.marginPct}% Markup
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Automatically synced to your live unit rates, Promax buy rates &amp; profit margin ({summary.actualBeamsPerSqm} m/m² cast · {summary.invoicedBeamsPerSqm.toFixed(2)} m/m² billed · {summary.blocksPerSqm} blocks/m²).
          </p>
        </div>
        {onOpenRatesModal && (
          <Button
            size="sm"
            onClick={onOpenRatesModal}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs h-9 px-3.5 rounded-xl gap-1.5 shadow-2xs shrink-0"
          >
            <SlidersHorizontal size={14} /> Adjust Rates &amp; Profit
          </Button>
        )}
      </div>

      {/* Reverse Target Price / m² Tool on Admin Overview */}
      <TargetPerSqmControl rates={rates} onApplyRates={onApplyRates} />

      {/* Side-by-side T-Beam & Flat Beam live tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <SystemBreakdownCard data={summary.tbeam} marginPct={summary.marginPct} />
        <SystemBreakdownCard data={summary.flat} marginPct={summary.marginPct} />
      </div>

      {/* Quick Slab Area Multiplier for fast WhatsApp bargaining */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp size={15} className="text-[#095388]" />
            <span className="text-xs font-bold text-slate-900">
              Quick Slab Bargaining Estimator (Single Beams Only)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="admin-sim-area" className="text-xs font-semibold text-slate-600">
              Slab Area:
            </label>
            <Input
              id="admin-sim-area"
              type="number"
              min="1"
              step="1"
              value={simArea}
              onChange={(e) => setSimArea(e.target.value)}
              className="w-24 h-8 text-xs font-mono font-bold bg-white text-slate-900"
            />
            <span className="text-xs font-bold text-slate-500">m²</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {[summary.tbeam, summary.flat].map((sys) => {
            const clientTotal = sys.clientQuoteSupplyPerSqm * numericArea;
            const noBeamProfitTotal = sys.noBeamProfitSupplyPerSqm * numericArea;
            const factoryFloorTotal = sys.pureFactoryFloorSupplyPerSqm * numericArea;
            const netProfitTotal = sys.totalNetProfitPerSqm * numericArea;
            return (
              <div
                key={sys.system}
                className="bg-white border border-slate-200/90 rounded-lg p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Layers size={13} className={sys.system === 'tbeam' ? 'text-amber-500' : 'text-[#095388]'} />
                    {sys.label} ({numericArea} m²)
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">
                    {(sys.actualBeamsPerSqm * numericArea).toFixed(1)}m cast · {Math.round(sys.blocksPerSqm * numericArea)} blks
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="bg-slate-50 rounded px-2.5 py-1.5">
                    <span className="text-[10px] text-slate-500 block">Client Supply Quote</span>
                    <span className="font-mono font-bold text-slate-950">{fmtKes(clientTotal)}</span>
                  </div>
                  <div className="bg-amber-50/70 rounded px-2.5 py-1.5">
                    <span className="text-[10px] text-amber-800 block">No Beam Profit Floor</span>
                    <span className="font-mono font-bold text-amber-950">{fmtKes(noBeamProfitTotal)}</span>
                  </div>
                  <div className="bg-emerald-50/70 rounded px-2.5 py-1.5">
                    <span className="text-[10px] text-emerald-800 block">Pure Factory Cost</span>
                    <span className="font-mono font-bold text-emerald-950">{fmtKes(factoryFloorTotal)}</span>
                  </div>
                  <div className="bg-slate-900 rounded px-2.5 py-1.5">
                    <span className="text-[10px] text-slate-400 block">Your Net Profit</span>
                    <span className="font-mono font-bold text-emerald-400">{fmtKes(netProfitTotal)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
