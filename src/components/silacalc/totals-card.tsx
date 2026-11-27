'use client';

import React, { useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  BrickWall,
  Ruler,
  Layers,
  ShoppingBag,
  Calculator,
  TrendingUp,
  FolderSync,
  Info,
  ShoppingCart,
  Coins,
  Hammer,
  Scale,
  Lock,
} from 'lucide-react';
import { Separator } from '../ui/separator';
import { useCalculator } from '@/context/calculator-context';
import { Switch } from '@/components/ui/switch';
import { OrderModal } from './order-modal';
import { useFirebase } from '@/firebase';
import { saveGeneratedQuote } from '@/lib/firestore';
import { useStaffSession } from '@/hooks/use-staff-session';

const MARGIN_PRESETS = [8, 10, 12, 15];

function formatKes(amount: number): string {
  return amount.toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function TotalsCard() {
  const {
    rooms,
    totals,
    settings,
    setSettings,
    costEstimationEnabled,
    setCostEstimationEnabled,
    pricingRates,
    setPricingRates,
    projectName,
    clientName,
    clientContact,
    projectLocation,
    contactPerson,
    saveProject,
  } = useCalculator();

  const { firestore } = useFirebase();
  const isStaff = useStaffSession();
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);

  const {
    totalArea,
    totalBlocks,
    totalActualBeamLength,
    totalInvoiceBeamLength,
    totalProfitBeamLength,
    totalBeamProfitValue,
    totalGrossExtraMetresValue,
    totalExtraMetresVat,
    totalNetExtraMetresProfit,
    totalBlockCommission,
    totalProjectProfit,
    totalCementBags,
    totalSandTonnes,
    totalBallastTonnes,
    brc,
    timber,
    totalLintelLength,
    lintelSteel,
    hybridBreakdown,
  } = totals;

  const rawLintelLength = (totals as any).rawLintelLength || totalLintelLength;
  const sharedWallDeduction = (totals as any).sharedWallDeduction || 0;

  const isHybrid = Boolean(totals.isHybrid && hybridBreakdown);
  const effectiveSingleType: 'flat' | 'tbeam' =
    totals.beamType === 'tbeam' ? 'tbeam' : 'flat';

  // Precast costs (supports both Hybrid 4-row and single-system 2-row)
  const tbeamRate = pricingRates.beamTbeamRate ?? 1200;
  const tblockRate = pricingRates.blockTbeamRate ?? 100;
  const flatBeamRate = pricingRates.beamFlatRate ?? 520;
  const flatBlockRate = pricingRates.blockFlatRate ?? 85;

  const tbeamBeamsCost = isHybrid ? hybridBreakdown.tbeam.invoiceBeamLength * tbeamRate : 0;
  const tbeamBlocksCost = isHybrid ? hybridBreakdown.tbeam.billedBlocks * tblockRate : 0;
  const flatBeamsCost = isHybrid ? hybridBreakdown.flat.invoiceBeamLength * flatBeamRate : 0;
  const flatBlocksCost = isHybrid ? hybridBreakdown.flat.billedBlocks * flatBlockRate : 0;

  const beamRate = effectiveSingleType === 'tbeam' ? tbeamRate : flatBeamRate;
  const blockRate = effectiveSingleType === 'tbeam' ? tblockRate : flatBlockRate;

  const beamsCost = isHybrid
    ? tbeamBeamsCost + flatBeamsCost
    : totalInvoiceBeamLength * beamRate;
  const blocksCost = isHybrid
    ? tbeamBlocksCost + flatBlocksCost
    : totalBlocks * blockRate;
  const precastSubtotal = beamsCost + blocksCost;

  const cementCost = totalCementBags * pricingRates.cementRate;
  const sandCost = totalSandTonnes * pricingRates.sandRate;
  const ballastCost = totalBallastTonnes * pricingRates.ballastRate;
  const brcCost = (brc?.rollsNeeded || 0) * pricingRates.brcRate;
  const propsCost = (timber?.totalProps || 0) * pricingRates.propRate;

  const grandTotal =
    precastSubtotal + cementCost + sandCost + ballastCost + brcCost + propsCost;

  // Tonnage (invoiced beams @ 18 kg/m + billed blocks @ 12 kg/pc)
  const beamsTonnage = totals.beamsTonnage ?? (totalInvoiceBeamLength * 18) / 1000;
  const blocksTonnage = totals.blocksTonnage ?? (totalBlocks * 12) / 1000;
  const totalTonnage = totals.totalTonnage ?? beamsTonnage + blocksTonnage;

  // Staff-only profit figures
  const grossBeamProfit = totalGrossExtraMetresValue ?? totalBeamProfitValue ?? 0;
  const vatOnExtraMetres = totalExtraMetresVat ?? grossBeamProfit * 0.16;
  const netBeamProfit = totalNetExtraMetresProfit ?? grossBeamProfit - vatOnExtraMetres;
  const blockComm = totalBlockCommission ?? 0;
  const grossTotalProfit = totalProjectProfit ?? grossBeamProfit + blockComm;
  const netTakeHomeProfit = netBeamProfit + blockComm;
  const currentMarginPct = settings.profitMarginPercentage ?? 15;

  const headerBadgeText = isHybrid
    ? 'Hybrid (T-Beam + Flat)'
    : effectiveSingleType === 'tbeam'
      ? 'T-Beam System'
      : 'Flat Beam';

  const handleMarginChange = (nextMargin: number) => {
    const safeVal = Number.isFinite(nextMargin) ? Math.max(0, Math.min(60, nextMargin)) : 0;
    setSettings((prev) => ({
      ...prev,
      profitMarginPercentage: safeVal,
    }));
  };

  const handleWhatsAppShare = () => {
    if (!firestore) return;

    const invoiceNumber = `SILA-WA-${String(Date.now()).slice(-6)}`;
    const displayProjectName =
      projectName?.trim() || `WhatsApp Quote (${totalArea.toFixed(2)} m²)`;
    const displayClientName = clientName?.trim() || 'WhatsApp Lead';

    saveGeneratedQuote(firestore, {
      invoiceNumber,
      clientName: displayClientName,
      projectName: displayProjectName,
      projectLocation: projectLocation || '',
      clientContact: clientContact || '',
      contactPerson: contactPerson || '',
      grandTotal: costEstimationEnabled ? grandTotal : precastSubtotal,
      totals,
      rooms,
      items: {
        blocks: totalBlocks,
        beamsLength: totalInvoiceBeamLength,
      },
    })
      .then(() => {
        saveProject({
          name: displayProjectName,
          clientName: displayClientName,
          clientContact: clientContact || '',
          projectLocation: projectLocation || '',
          contactPerson: contactPerson || '',
        });
      })
      .catch((err) => {
        console.error('Failed to auto-save project on WhatsApp share:', err);
      });
  };

  const whatsAppPrecastLines = isHybrid
    ? [
        `System: Hybrid (T-Beams + Flat Beams)`,
        `T-Beams: ${hybridBreakdown.tbeam.invoiceBeamLength.toFixed(2)} m | 150mm Blocks: ${hybridBreakdown.tbeam.billedBlocks.toLocaleString()} pcs`,
        `Flat Beams: ${hybridBreakdown.flat.invoiceBeamLength.toFixed(2)} m | 120mm Blocks: ${hybridBreakdown.flat.billedBlocks.toLocaleString()} pcs`,
      ].join('\n')
    : [
        `System: ${effectiveSingleType === 'tbeam' ? 'T-Beam' : 'Flat Beam'}`,
        `Beam Length: ${totalInvoiceBeamLength.toFixed(2)} m`,
        `Blocks Needed: ${totalBlocks.toLocaleString()} pcs`,
      ].join('\n');

  return (
    <>
      <Card className="sticky top-24 border border-[#E4E2DC] bg-white shadow-none overflow-hidden flex flex-col rounded-[6px]">
        <CardHeader className="bg-[#141619] text-white p-5 border-b border-white/10">
          <div className="flex justify-between items-center gap-2 mb-1.5">
            <CardTitle className="font-headline text-base font-semibold flex items-center gap-2 text-white">
              <Calculator size={16} className="text-white/80" strokeWidth={1.75} />
              Project Totals
            </CardTitle>
            <span className="font-code text-[10px] font-medium uppercase tracking-wider px-2.5 py-0.5 rounded-[3px] bg-white/10 text-white shrink-0">
              {headerBadgeText}
            </span>
          </div>
          <CardDescription className="text-[#9CA3AF] text-xs">
            Live bill of quantities based on your room dimensions
          </CardDescription>
        </CardHeader>

        <CardContent className="p-5 space-y-5">
          {/* Cost Estimation Toggle Switch */}
          <div className="flex items-center justify-between p-3.5 bg-[#FAF9F7] border border-[#E4E2DC] rounded-[4px]">
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-[#141619]">Show Cost Estimation</span>
              <span className="text-[11px] text-[#6E7480]">Kenyan average market supply rates</span>
            </div>
            <Switch
              checked={costEstimationEnabled}
              onCheckedChange={setCostEstimationEnabled}
            />
          </div>

          {/* Total Estimated Tonnage Banner (Always visible) */}
          <div className="p-3.5 bg-[#FAF9F7] border border-[#E4E2DC] rounded-[4px] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Scale size={16} className="text-[#095388] shrink-0" strokeWidth={1.75} />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E7480]">
                  Total Estimated Tonnage
                </p>
                <p className="text-[11px] text-[#4B5262] font-code mt-0.5">
                  Beams {beamsTonnage.toFixed(2)} t &middot; Blocks {blocksTonnage.toFixed(2)} t
                </p>
              </div>
            </div>
            <strong className="font-code text-base font-semibold text-[#141619] shrink-0">
              {totalTonnage.toFixed(2)} t
            </strong>
          </div>

          {/* Live Material Quantities & Custom Rates */}
          <div className="space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E7480] flex items-center gap-1.5 font-headline">
              Required Quantities Breakdown
            </h4>

            <div className="grid grid-cols-1 gap-2.5">
              {/* Slab Area */}
              <div className="flex justify-between items-center p-3 bg-white border border-[#E4E2DC] rounded-[4px] text-sm">
                <span className="text-[#4B5262] flex items-center gap-2 font-medium text-xs">
                  <Layers size={15} className="text-[#095388]" /> Total Slab Area
                </span>
                <strong className="font-code text-[#141619] font-semibold text-xs">
                  {totalArea.toFixed(2)} m²
                </strong>
              </div>

              {/* Precast Beams & Blocks: Hybrid 4-Row vs Single-System 2-Row */}
              {isHybrid ? (
                <>
                  {/* T-Beams */}
                  <div className="flex flex-col p-3 bg-white border border-[#095388]/30 rounded-[4px] text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-[#141619] flex items-center gap-2 font-medium">
                        <Ruler size={15} className="text-[#095388]" />
                        T-Beams (Invoiced)
                      </span>
                      <strong className="font-code text-[#141619] font-semibold">
                        {hybridBreakdown.tbeam.invoiceBeamLength.toFixed(2)} m
                      </strong>
                    </div>
                    {costEstimationEnabled && (
                      <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-[#E4E2DC]">
                        <div className="flex items-center gap-1">
                          <span className="text-[#6E7480]">Rate: KSh</span>
                          <input
                            type="number"
                            value={tbeamRate}
                            onChange={(e) =>
                              setPricingRates((prev) => ({
                                ...prev,
                                beamTbeamRate: parseFloat(e.target.value) || 0,
                              }))
                            }
                            className="w-16 px-1.5 py-0.5 border border-[#D8D5CD] rounded-[3px] bg-[#FAF9F7] text-[#141619] font-code font-semibold focus:outline-none focus:border-[#095388]"
                          />
                          <span className="text-[#6E7480]">/m</span>
                        </div>
                        <span className="font-code font-semibold text-[#095388]">
                          KSh {formatKes(tbeamBeamsCost)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* T-Beam Blocks (150mm) */}
                  <div className="flex flex-col p-3 bg-white border border-[#095388]/30 rounded-[4px] text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-[#141619] flex items-center gap-2 font-medium">
                        <BrickWall size={15} className="text-[#095388]" />
                        T-Beam Blocks (150mm)
                      </span>
                      <strong className="font-code text-[#141619] font-semibold">
                        {hybridBreakdown.tbeam.billedBlocks.toLocaleString()} pcs
                      </strong>
                    </div>
                    {costEstimationEnabled && (
                      <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-[#E4E2DC]">
                        <div className="flex items-center gap-1">
                          <span className="text-[#6E7480]">Rate: KSh</span>
                          <input
                            type="number"
                            value={tblockRate}
                            onChange={(e) =>
                              setPricingRates((prev) => ({
                                ...prev,
                                blockTbeamRate: parseFloat(e.target.value) || 0,
                              }))
                            }
                            className="w-16 px-1.5 py-0.5 border border-[#D8D5CD] rounded-[3px] bg-[#FAF9F7] text-[#141619] font-code font-semibold focus:outline-none focus:border-[#095388]"
                          />
                          <span className="text-[#6E7480]">/pc</span>
                        </div>
                        <span className="font-code font-semibold text-[#095388]">
                          KSh {formatKes(tbeamBlocksCost)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Flat Beams */}
                  <div className="flex flex-col p-3 bg-white border border-[#E4E2DC] rounded-[4px] text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-[#4B5262] flex items-center gap-2 font-medium">
                        <Ruler size={15} className="text-[#4B5262]" />
                        Flat Beams (Invoiced)
                      </span>
                      <strong className="font-code text-[#141619] font-semibold">
                        {hybridBreakdown.flat.invoiceBeamLength.toFixed(2)} m
                      </strong>
                    </div>
                    {costEstimationEnabled && (
                      <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-[#E4E2DC]">
                        <div className="flex items-center gap-1">
                          <span className="text-[#6E7480]">Rate: KSh</span>
                          <input
                            type="number"
                            value={flatBeamRate}
                            onChange={(e) =>
                              setPricingRates((prev) => ({
                                ...prev,
                                beamFlatRate: parseFloat(e.target.value) || 0,
                              }))
                            }
                            className="w-16 px-1.5 py-0.5 border border-[#D8D5CD] rounded-[3px] bg-[#FAF9F7] text-[#141619] font-code font-semibold focus:outline-none focus:border-[#095388]"
                          />
                          <span className="text-[#6E7480]">/m</span>
                        </div>
                        <span className="font-code font-semibold text-[#141619]">
                          KSh {formatKes(flatBeamsCost)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Flat Beam Blocks (120mm) */}
                  <div className="flex flex-col p-3 bg-white border border-[#E4E2DC] rounded-[4px] text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-[#4B5262] flex items-center gap-2 font-medium">
                        <BrickWall size={15} className="text-[#4B5262]" />
                        Flat Beam Blocks (120mm)
                      </span>
                      <strong className="font-code text-[#141619] font-semibold">
                        {hybridBreakdown.flat.billedBlocks.toLocaleString()} pcs
                      </strong>
                    </div>
                    {costEstimationEnabled && (
                      <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-[#E4E2DC]">
                        <div className="flex items-center gap-1">
                          <span className="text-[#6E7480]">Rate: KSh</span>
                          <input
                            type="number"
                            value={flatBlockRate}
                            onChange={(e) =>
                              setPricingRates((prev) => ({
                                ...prev,
                                blockFlatRate: parseFloat(e.target.value) || 0,
                              }))
                            }
                            className="w-16 px-1.5 py-0.5 border border-[#D8D5CD] rounded-[3px] bg-[#FAF9F7] text-[#141619] font-code font-semibold focus:outline-none focus:border-[#095388]"
                          />
                          <span className="text-[#6E7480]">/pc</span>
                        </div>
                        <span className="font-code font-semibold text-[#141619]">
                          KSh {formatKes(flatBlocksCost)}
                        </span>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Concrete Beams (Single System) */}
                  <div className="flex flex-col p-3 bg-white border border-[#E4E2DC] rounded-[4px] text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-[#4B5262] flex items-center gap-2 font-medium">
                        <Ruler size={15} className="text-[#095388]" />
                        {effectiveSingleType === 'tbeam'
                          ? 'Concrete T-Beams (Invoice)'
                          : 'Concrete Flat Beams (Invoice)'}
                      </span>
                      <strong className="font-code text-[#141619] font-semibold">
                        {totalInvoiceBeamLength.toFixed(2)} m
                      </strong>
                    </div>
                    {costEstimationEnabled && (
                      <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-[#E4E2DC]">
                        <div className="flex items-center gap-1">
                          <span className="text-[#6E7480]">Rate: KSh</span>
                          <input
                            type="number"
                            value={beamRate}
                            onChange={(e) =>
                              setPricingRates((prev) => ({
                                ...prev,
                                [effectiveSingleType === 'tbeam'
                                  ? 'beamTbeamRate'
                                  : 'beamFlatRate']: parseFloat(e.target.value) || 0,
                              }))
                            }
                            className="w-16 px-1.5 py-0.5 border border-[#D8D5CD] rounded-[3px] bg-[#FAF9F7] text-[#141619] font-code font-semibold focus:outline-none focus:border-[#095388]"
                          />
                          <span className="text-[#6E7480]">/m</span>
                        </div>
                        <span className="font-code font-semibold text-[#095388]">
                          KSh {formatKes(beamsCost)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Concrete Blocks (Single System) */}
                  <div className="flex flex-col p-3 bg-white border border-[#E4E2DC] rounded-[4px] text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-[#4B5262] flex items-center gap-2 font-medium">
                        <BrickWall size={15} className="text-[#095388]" />
                        {effectiveSingleType === 'tbeam'
                          ? 'T-Beam Blocks 150mm (Invoice)'
                          : 'Flat Beam Blocks 120mm (Invoice)'}
                      </span>
                      <strong className="font-code text-[#141619] font-semibold">
                        {totalBlocks.toLocaleString()} pcs
                      </strong>
                    </div>
                    {costEstimationEnabled && (
                      <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-[#E4E2DC]">
                        <div className="flex items-center gap-1">
                          <span className="text-[#6E7480]">Rate: KSh</span>
                          <input
                            type="number"
                            value={blockRate}
                            onChange={(e) =>
                              setPricingRates((prev) => ({
                                ...prev,
                                [effectiveSingleType === 'tbeam'
                                  ? 'blockTbeamRate'
                                  : 'blockFlatRate']: parseFloat(e.target.value) || 0,
                              }))
                            }
                            className="w-16 px-1.5 py-0.5 border border-[#D8D5CD] rounded-[3px] bg-[#FAF9F7] text-[#141619] font-code font-semibold focus:outline-none focus:border-[#095388]"
                          />
                          <span className="text-[#6E7480]">/pc</span>
                        </div>
                        <span className="font-code font-semibold text-[#095388]">
                          KSh {formatKes(blocksCost)}
                        </span>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Precast Beams & Blocks Subtotal (always clear when cost estimation is enabled) */}
              {costEstimationEnabled && (
                <div className="flex justify-between items-center px-3 py-2.5 bg-[#EEF5FA] border border-[#095388]/25 rounded-[4px] text-xs">
                  <span className="font-semibold text-[#095388]">Beams &amp; Blocks Subtotal</span>
                  <strong className="font-code font-semibold text-[#095388]">
                    KSh {formatKes(precastSubtotal)}
                  </strong>
                </div>
              )}

              {/* Cement */}
              <div className="flex flex-col p-3 bg-white border border-[#E4E2DC] rounded-[4px] text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-[#4B5262] flex items-center gap-2 font-medium">
                    <Coins size={15} className="text-[#6E7480]" /> Cement (50kg Bags)
                  </span>
                  <strong className="font-code text-[#141619] font-semibold">
                    {totalCementBags} bags
                  </strong>
                </div>
                {costEstimationEnabled && (
                  <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-[#E4E2DC]">
                    <div className="flex items-center gap-1">
                      <span className="text-[#6E7480]">Rate: KSh</span>
                      <input
                        type="number"
                        value={pricingRates.cementRate}
                        onChange={(e) =>
                          setPricingRates((prev) => ({
                            ...prev,
                            cementRate: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className="w-16 px-1.5 py-0.5 border border-[#D8D5CD] rounded-[3px] bg-[#FAF9F7] text-[#141619] font-code font-semibold focus:outline-none focus:border-[#095388]"
                      />
                      <span className="text-[#6E7480]">/bag</span>
                    </div>
                    <span className="font-code font-semibold text-[#141619]">
                      KSh {cementCost.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>

              {/* Sand & Ballast */}
              <div className="flex flex-col p-3 bg-white border border-[#E4E2DC] rounded-[4px] text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-[#4B5262] flex items-center gap-2 font-medium">
                    <FolderSync size={15} className="text-[#6E7480]" /> Sand &amp; Ballast
                  </span>
                  <strong className="font-code text-[#141619] font-semibold">
                    {totalSandTonnes.toFixed(1)}t / {totalBallastTonnes.toFixed(1)}t
                  </strong>
                </div>
                {costEstimationEnabled && (
                  <div className="flex flex-col gap-2 text-xs mt-2 pt-2 border-t border-[#E4E2DC]">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-1">
                        <span className="text-[#6E7480]">Sand: KSh</span>
                        <input
                          type="number"
                          value={pricingRates.sandRate}
                          onChange={(e) =>
                            setPricingRates((prev) => ({
                              ...prev,
                              sandRate: parseFloat(e.target.value) || 0,
                            }))
                          }
                          className="w-16 px-1.5 py-0.5 border border-[#D8D5CD] rounded-[3px] bg-[#FAF9F7] text-[#141619] font-code font-semibold focus:outline-none focus:border-[#095388]"
                        />
                        <span className="text-[#6E7480]">/t</span>
                      </div>
                      <span className="font-code font-medium text-[#4B5262]">
                        KSh {sandCost.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-1">
                        <span className="text-[#6E7480]">Ballast: KSh</span>
                        <input
                          type="number"
                          value={pricingRates.ballastRate}
                          onChange={(e) =>
                            setPricingRates((prev) => ({
                              ...prev,
                              ballastRate: parseFloat(e.target.value) || 0,
                            }))
                          }
                          className="w-16 px-1.5 py-0.5 border border-[#D8D5CD] rounded-[3px] bg-[#FAF9F7] text-[#141619] font-code font-semibold focus:outline-none focus:border-[#095388]"
                        />
                        <span className="text-[#6E7480]">/t</span>
                      </div>
                      <span className="font-code font-medium text-[#4B5262]">
                        KSh {ballastCost.toLocaleString()}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* BRC Mesh */}
              <div className="flex flex-col p-3 bg-white border border-[#E4E2DC] rounded-[4px] text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-[#4B5262] flex items-center gap-2 font-medium">
                    <ShoppingBag size={15} className="text-[#6E7480]" /> BRC Mesh rolls
                  </span>
                  <strong className="font-code text-[#141619] font-semibold">
                    {brc?.rollsNeeded || 0} rolls
                  </strong>
                </div>
                {costEstimationEnabled && (
                  <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-[#E4E2DC]">
                    <div className="flex items-center gap-1">
                      <span className="text-[#6E7480]">Rate: KSh</span>
                      <input
                        type="number"
                        value={pricingRates.brcRate}
                        onChange={(e) =>
                          setPricingRates((prev) => ({
                            ...prev,
                            brcRate: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className="w-20 px-1.5 py-0.5 border border-[#D8D5CD] rounded-[3px] bg-[#FAF9F7] text-[#141619] font-code font-semibold focus:outline-none focus:border-[#095388]"
                      />
                      <span className="text-[#6E7480]">/roll</span>
                    </div>
                    <span className="font-code font-semibold text-[#141619]">
                      KSh {brcCost.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>

              {/* Timber Props */}
              <div className="flex flex-col p-3 bg-white border border-[#E4E2DC] rounded-[4px] text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-[#4B5262] flex items-center gap-2 font-medium">
                    <TrendingUp size={15} className="text-[#6E7480]" /> Support Props Required
                  </span>
                  <strong className="font-code text-[#141619] font-semibold">
                    {!isHybrid && effectiveSingleType === 'tbeam' ? (
                      <span className="text-[#095388]">0 pcs (Self-supporting)</span>
                    ) : (
                      `${timber?.totalProps || 0} pcs`
                    )}
                  </strong>
                </div>
                {costEstimationEnabled && (
                  <div className="flex justify-between items-center text-xs mt-2 pt-2 border-t border-[#E4E2DC]">
                    <div className="flex items-center gap-1">
                      <span className="text-[#6E7480]">Rate: KSh</span>
                      <input
                        type="number"
                        value={pricingRates.propRate}
                        onChange={(e) =>
                          setPricingRates((prev) => ({
                            ...prev,
                            propRate: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className="w-16 px-1.5 py-0.5 border border-[#D8D5CD] rounded-[3px] bg-[#FAF9F7] text-[#141619] font-code font-semibold focus:outline-none focus:border-[#095388]"
                      />
                      <span className="text-[#6E7480]">/pc</span>
                    </div>
                    <span className="font-code font-semibold text-[#141619]">
                      KSh {propsCost.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>

              {/* Lintel Steel (Longitudinal) */}
              <div className="flex flex-col p-3 bg-white border border-[#E4E2DC] rounded-[4px] text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-[#4B5262] flex items-center gap-2 font-medium">
                    <Hammer size={15} className="text-[#6E7480]" /> Longitudinal Steel (D
                    {lintelSteel?.longitudinal?.diameter || 12})
                  </span>
                  <strong className="font-code text-[#141619] font-semibold">
                    {lintelSteel?.longitudinal?.barsToOrder || 0} pcs
                  </strong>
                </div>
                <div className="flex justify-between items-center text-[10px] text-[#6E7480] mt-1.5 pt-1.5 border-t border-[#E4E2DC]">
                  <span>Standard 12m length bars</span>
                  <span>{lintelSteel?.longitudinal?.linearMetersRequired?.toFixed(1) || 0}m required</span>
                </div>
              </div>

              {/* Lintel Steel (Stirrups) */}
              <div className="flex flex-col p-3 bg-white border border-[#E4E2DC] rounded-[4px] text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-[#4B5262] flex items-center gap-2 font-medium">
                    <Hammer size={15} className="text-[#6E7480]" /> Stirrup Steel (D
                    {lintelSteel?.stirrups?.diameter || 8})
                  </span>
                  <strong className="font-code text-[#141619] font-semibold">
                    {lintelSteel?.stirrups?.barsToOrder || 0} pcs
                  </strong>
                </div>
                <div className="flex justify-between items-center text-[10px] text-[#6E7480] mt-1.5 pt-1.5 border-t border-[#E4E2DC]">
                  <span>Standard 12m length bars</span>
                  <span>{lintelSteel?.stirrups?.linearMetersRequired?.toFixed(1) || 0}m required</span>
                </div>
              </div>
            </div>
          </div>

          {/* Shared Wall Deduction Lintel Summary */}
          {sharedWallDeduction > 0 && (
            <>
              <Separator className="bg-[#E4E2DC]" />
              <div className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E7480]">
                  Lintel Steel (Adjusted)
                </h4>
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="bg-[#FAF9F7] border border-[#E4E2DC] rounded-[4px] p-2">
                    <p className="text-[9px] text-[#6E7480] font-semibold uppercase">Raw</p>
                    <p className="font-code text-xs font-semibold text-[#141619]">
                      {rawLintelLength.toFixed(1)}m
                    </p>
                  </div>
                  <div className="bg-[#FAF9F7] border border-[#E4E2DC] rounded-[4px] p-2">
                    <p className="text-[9px] text-[#B91C1C] font-semibold uppercase">Deducted</p>
                    <p className="font-code text-xs font-semibold text-[#B91C1C]">
                      -{sharedWallDeduction.toFixed(1)}m
                    </p>
                  </div>
                  <div className="bg-[#EEF5FA] border border-[#095388]/25 rounded-[4px] p-2">
                    <p className="text-[9px] text-[#095388] font-semibold uppercase">Net</p>
                    <p className="font-code text-xs font-semibold text-[#095388]">
                      {totalLintelLength.toFixed(1)}m
                    </p>
                  </div>
                </div>
                <p className="text-[10px] text-[#6E7480] text-center">
                  Steel quantities calculated on net lintel length
                </p>
              </div>
            </>
          )}

          {/* Public Cost Estimation Grand Total (never exposes internal margin %) */}
          {costEstimationEnabled && (
            <>
              <Separator className="bg-[#E4E2DC]" />
              <div className="p-5 bg-[#095388] text-white rounded-[4px] text-center space-y-1.5">
                <span className="text-[10px] font-medium text-white/80 uppercase tracking-[0.16em] block">
                  Estimated Full Materials Total
                </span>
                <span className="font-code text-2xl font-semibold text-white block tracking-tight">
                  KSh {Math.round(grandTotal).toLocaleString()}
                </span>
                {totalArea > 0 && (
                  <div className="pt-2 mt-2 border-t border-white/15 flex items-center justify-center gap-3 text-xs">
                    <span className="font-code font-medium text-white bg-white/15 px-2.5 py-0.5 rounded-[3px]">
                      KSh {Math.round(grandTotal / totalArea).toLocaleString()} / m²
                    </span>
                    <span className="text-white/85 font-code">
                      Precast: KSh {Math.round(precastSubtotal).toLocaleString()}
                    </span>
                  </div>
                )}
                <span className="text-[10px] text-white/75 pt-1 block">
                  Subject to final drawing review &amp; site delivery distance
                </span>
              </div>
            </>
          )}

          {/* STAFF-ONLY INTERNAL MARGIN, RATE OVERRIDE & LIVE PROFIT PANEL */}
          {isStaff && (
            <>
              <Separator className="bg-[#E4E2DC]" />
              <div className="p-4 bg-[#FAF9F7] border border-[#095388]/35 rounded-[6px] space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Lock size={13} className="text-[#095388]" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#095388]">
                      Internal Profit &amp; Margin (Staff Only)
                    </span>
                  </div>
                  <span className="font-code text-[10px] font-semibold px-2 py-0.5 rounded-[3px] bg-[#095388] text-white">
                    {currentMarginPct}% Margin
                  </span>
                </div>

                {/* Margin % Quick Presets + Custom Input */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-[#4B5262] block">
                    Profit Margin (%)
                  </span>
                  <div className="flex items-center gap-1.5">
                    {MARGIN_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleMarginChange(preset)}
                        className={`px-2.5 py-1 text-xs font-code font-semibold rounded-[4px] border transition-colors ${
                          currentMarginPct === preset
                            ? 'bg-[#141619] text-white border-[#141619]'
                            : 'bg-white text-[#4B5262] border-[#D8D5CD] hover:border-[#141619]'
                        }`}
                      >
                        {preset}%
                      </button>
                    ))}
                    <div className="flex items-center ml-auto gap-1">
                      <input
                        type="number"
                        min={0}
                        max={60}
                        step={0.5}
                        value={currentMarginPct}
                        onChange={(e) => handleMarginChange(parseFloat(e.target.value) || 0)}
                        className="w-16 h-7 px-2 border border-[#D8D5CD] rounded-[4px] bg-white text-[#141619] font-code text-xs font-semibold text-right focus:outline-none focus:border-[#095388]"
                        aria-label="Custom profit margin percentage"
                      />
                      <span className="text-xs text-[#6E7480]">%</span>
                    </div>
                  </div>
                </div>

                {/* Quick Rate Overrides for Current Quote */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="flex flex-col gap-1 text-[10px] text-[#6E7480]">
                    <span>T-Beam Rate (KES/m)</span>
                    <input
                      type="number"
                      value={tbeamRate}
                      onChange={(e) =>
                        setPricingRates((prev) => ({
                          ...prev,
                          beamTbeamRate: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="h-7 px-2 border border-[#D8D5CD] rounded-[4px] bg-white text-[#141619] font-code text-xs font-semibold focus:outline-none focus:border-[#095388]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[10px] text-[#6E7480]">
                    <span>Flat Beam Rate (KES/m)</span>
                    <input
                      type="number"
                      value={flatBeamRate}
                      onChange={(e) =>
                        setPricingRates((prev) => ({
                          ...prev,
                          beamFlatRate: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="h-7 px-2 border border-[#D8D5CD] rounded-[4px] bg-white text-[#141619] font-code text-xs font-semibold focus:outline-none focus:border-[#095388]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[10px] text-[#6E7480]">
                    <span>T-Block 150mm (KES)</span>
                    <input
                      type="number"
                      value={tblockRate}
                      onChange={(e) =>
                        setPricingRates((prev) => ({
                          ...prev,
                          blockTbeamRate: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="h-7 px-2 border border-[#D8D5CD] rounded-[4px] bg-white text-[#141619] font-code text-xs font-semibold focus:outline-none focus:border-[#095388]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[10px] text-[#6E7480]">
                    <span>Flat Block 120mm (KES)</span>
                    <input
                      type="number"
                      value={flatBlockRate}
                      onChange={(e) =>
                        setPricingRates((prev) => ({
                          ...prev,
                          blockFlatRate: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="h-7 px-2 border border-[#D8D5CD] rounded-[4px] bg-white text-[#141619] font-code text-xs font-semibold focus:outline-none focus:border-[#095388]"
                    />
                  </label>
                </div>

                {/* Live Profit Breakdown */}
                <div className="bg-white border border-[#E4E2DC] rounded-[4px] p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#4B5262]">
                    <span>Beams &amp; Blocks Quote</span>
                    <strong className="font-code text-[#141619]">
                      KES {formatKes(precastSubtotal)}
                    </strong>
                  </div>
                  <div className="flex justify-between text-[#6E7480] text-[11px]">
                    <span>Actual → Invoiced Beams</span>
                    <span className="font-code">
                      {totalActualBeamLength.toFixed(2)}m → {totalInvoiceBeamLength.toFixed(2)}m (+
                      {totalProfitBeamLength.toFixed(2)}m)
                    </span>
                  </div>
                  <Separator className="bg-[#E4E2DC] my-1" />
                  <div className="flex justify-between text-[#4B5262]">
                    <span>Gross Beam Profit ({currentMarginPct}%)</span>
                    <span className="font-code font-medium text-[#141619]">
                      KES {formatKes(grossBeamProfit)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#6E7480] text-[11px]">
                    <span>Less 16% VAT on Extra Metres</span>
                    <span className="font-code text-[#B91C1C]">
                      - KES {formatKes(vatOnExtraMetres)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#4B5262]">
                    <span>Net Beam Profit</span>
                    <span className="font-code font-medium text-[#141619]">
                      KES {formatKes(netBeamProfit)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#4B5262]">
                    <span>Block Commission (KES 5/pc)</span>
                    <span className="font-code font-medium text-[#141619]">
                      KES {formatKes(blockComm)}
                    </span>
                  </div>
                  <Separator className="bg-[#E4E2DC] my-1" />
                  <div className="flex justify-between items-center pt-0.5">
                    <span className="font-semibold text-[#141619]">Total Gross Profit</span>
                    <strong className="font-code text-sm font-semibold text-[#141619]">
                      KES {formatKes(grossTotalProfit)}
                    </strong>
                  </div>
                  <div className="flex justify-between items-center bg-[#EEF5FA] -mx-3 -mb-3 px-3 py-2 mt-1.5 rounded-b-[4px] border-t border-[#095388]/20">
                    <span className="font-semibold text-[#095388]">Net Take-Home (After VAT)</span>
                    <strong className="font-code text-sm font-semibold text-[#095388]">
                      KES {formatKes(netTakeHomeProfit)}
                    </strong>
                  </div>
                </div>
              </div>
            </>
          )}

          <Separator className="bg-[#E4E2DC]" />

          {/* Order Materials Lead Button */}
          {totalArea > 0 && (
            <button
              onClick={() => setIsOrderModalOpen(true)}
              className="flex items-center justify-center gap-2 w-full py-3 bg-[#141619] hover:bg-[#095388] text-white text-xs font-medium rounded-[4px] transition-colors"
            >
              <ShoppingCart size={15} />
              Order Materials from SilaPrecast & EcoSlabs
            </button>
          )}

          <div className="flex gap-2.5 text-[11px] text-[#6E7480] items-start bg-[#FAF9F7] p-3 rounded-[4px] border border-[#E4E2DC]">
            <Info size={15} className="text-[#095388] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Technical specifications update in real-time. Toggle &quot;Show Cost Estimation&quot;
              to display market supply estimates alongside Beams &amp; Blocks.
            </p>
          </div>

          <Separator className="bg-[#E4E2DC]" />

          {/* WhatsApp Share */}
          {totalArea > 0 && (
            <a
              href={`https://wa.me/254185218251?text=${encodeURIComponent(
                `Hello SilaPrecast & EcoSlabs, here is my project summary:\n\n` +
                  `Total Slab Area: ${totalArea.toFixed(2)} m²\n` +
                  `${whatsAppPrecastLines}\n` +
                  `Estimated Tonnage: ${totalTonnage.toFixed(2)} tonnes\n` +
                  `Cement: ${totalCementBags} bags (50kg) | Sand: ${totalSandTonnes.toFixed(1)}t | Ballast: ${totalBallastTonnes.toFixed(1)}t\n` +
                  `BRC Mesh: ${brc?.rollsNeeded || 0} rolls | Props: ${timber?.totalProps || 0} pcs\n` +
                  (costEstimationEnabled
                    ? `Estimated Precast Cost: KSh ${formatKes(precastSubtotal)}\nEstimated Full Materials: KSh ${Math.round(grandTotal).toLocaleString()}\n`
                    : '') +
                  `\nPlease send me an official quote and pricing. Thank you.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleWhatsAppShare}
              className="flex items-center justify-center gap-2 w-full py-3 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-[4px] transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.894 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.433-9.89-9.889-9.89-5.452 0-9.887 4.434-9.889 9.889.001 2.269.654 4.505 1.88 6.385l.115.2-1.362 4.955 5.064-1.325.192.113zm9.57-5.171c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.371-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.296-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.626.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
              </svg>
              Share Quote via WhatsApp
            </a>
          )}
        </CardContent>
      </Card>

      {/* Lead capture modal */}
      <OrderModal open={isOrderModalOpen} onOpenChange={setIsOrderModalOpen} />
    </>
  );
}
