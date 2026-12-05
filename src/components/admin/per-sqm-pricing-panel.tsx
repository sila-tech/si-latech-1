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
} from 'lucide-react';
import {
  calculatePerSqmPricing,
  type LivePricingInputs,
  type SystemPerSqmBreakdown,
} from '@/lib/per-sqm-pricing';

interface PerSqmPricingPanelProps {
  rates?: LivePricingInputs | null;
  compact?: boolean;
  onOpenRatesModal?: () => void;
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

export function PerSqmPricingPanel({
  rates,
  compact = false,
  onOpenRatesModal,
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
