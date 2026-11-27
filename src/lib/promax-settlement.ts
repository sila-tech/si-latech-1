import {
  DEFAULTS,
  calculateProjectTotals,
  type Room,
  type CalculationDefaults,
} from './calculator';

export interface PromaxPaymentRecord {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  reference?: string;
  note?: string;
}

export interface PromaxSettlementConfig {
  soldTbeamRate?: number;
  soldFlatBeamRate?: number;
  soldTblockRate?: number;
  soldFlatBlockRate?: number;
  promaxTbeamBuyRate?: number;
  promaxFlatBuyRate?: number;
  profitMarginPercentage?: number;
  vatOnExtraTBeamsOnly?: boolean;
  discountType?: 'none' | 'percent' | 'amount';
  discountValue?: number;
  payments?: PromaxPaymentRecord[];
}

export interface PromaxSettlementResult {
  isHybrid: boolean;
  beamType: 'flat' | 'tbeam' | 'hybrid';
  totalArea: number;
  totalTonnage: number;
  beamsTonnage: number;
  blocksTonnage: number;
  // Quantities
  tbeamActualM: number;
  tbeamInvoicedM: number;
  tbeamExtraM: number;
  tbeamBlocks: number;
  flatActualM: number;
  flatInvoicedM: number;
  flatExtraM: number;
  flatBlocks: number;
  totalBlocks: number;
  // Effective Rates
  soldTbeamRate: number;
  soldFlatBeamRate: number;
  soldTblockRate: number;
  soldFlatBlockRate: number;
  promaxTbeamBuyRate: number;
  promaxFlatBuyRate: number;
  profitMarginPercentage: number;
  vatOnExtraTBeamsOnly: boolean;
  // Client Revenue
  tbeamClientSale: number;
  tblockClientSale: number;
  flatClientSale: number;
  flatBlockClientSale: number;
  grossClientSale: number;
  discountAmount: number;
  netClientSale: number;
  // Promax Factory Cost
  promaxTbeamCost: number;
  promaxFlatCost: number;
  promaxBlocksCost: number;
  totalPromaxFactoryCost: number;
  // Profit Breakdown (16% VAT strictly on extra metres, 0% on unit price spreads & blocks)
  tbeamSpread: number;
  tbeamExtraGross: number;
  tbeamExtraVat: number;
  tbeamExtraNet: number;
  flatSpread: number;
  flatExtraGross: number;
  flatExtraVat: number;
  flatExtraNet: number;
  blockCommission: number;
  // Totals & Balances
  totalGrossDue: number;
  totalVat: number;
  totalNetDue: number;
  payments: PromaxPaymentRecord[];
  totalPaidByPromax: number;
  remainingBalanceOwed: number;
  grossMarginPct: number;
  netMarginPct: number;
  // Underlying full calculator totals (for Quote PDF & Promax Order PDF)
  calculatedTotals: any;
  effectiveSettings: CalculationDefaults;
}

export function calculatePromaxSettlement(
  project: any,
  pricingRates?: Record<string, number> | null,
  overrides?: Partial<PromaxSettlementConfig>
): PromaxSettlementResult {
  const savedSettlement: PromaxSettlementConfig = project?.promaxSettlement || {};
  const savedSettings: Partial<CalculationDefaults> = project?.settings || {};
  const savedTotals: any = project?.totals || project?.calculatedTotals || {};
  const rawRooms: Room[] = Array.isArray(project?.rooms) ? project.rooms : [];
  const rooms: Room[] = rawRooms.map((r: any) => {
    if (r?.beamType === 'tbeam' || r?.beamType === 'flat') return r;
    const nm = String(r?.name || '').toLowerCase();
    if (nm.includes('[flat') || nm.includes('flat beam')) {
      return { ...r, beamType: 'flat' as const };
    }
    if (nm.includes('[t-beam') || nm.includes('t-beam')) {
      return { ...r, beamType: 'tbeam' as const };
    }
    return r;
  });

  const defaultTbeamSell = pricingRates?.beamTbeamRate ?? 1200;
  const defaultFlatSell = pricingRates?.beamFlatRate ?? 520;
  const defaultTblockSell = pricingRates?.blockTbeamRate ?? 100;
  const defaultFlatBlockSell = pricingRates?.blockFlatRate ?? 85;
  const defaultTbeamBuy = pricingRates?.promaxTbeamBuyRate ?? 900;
  const defaultFlatBuy = pricingRates?.promaxFlatBuyRate ?? 500;

  // Resolve sold rates (explicit override > saved settlement > saved project settings > quote single rate > live default)
  const isSavedSingleTBeam =
    savedSettings.beamType === 'tbeam' || savedTotals.beamType === 'tbeam';

  const soldTbeamRate = Number(
    overrides?.soldTbeamRate ??
      savedSettlement.soldTbeamRate ??
      savedSettings.beamTbeamRate ??
      (isSavedSingleTBeam && savedTotals.beamPrice ? savedTotals.beamPrice : undefined) ??
      defaultTbeamSell
  );

  const soldFlatBeamRate = Number(
    overrides?.soldFlatBeamRate ??
      savedSettlement.soldFlatBeamRate ??
      savedSettings.beamFlatRate ??
      (!isSavedSingleTBeam && savedTotals.beamPrice ? savedTotals.beamPrice : undefined) ??
      defaultFlatSell
  );

  const soldTblockRate = Number(
    overrides?.soldTblockRate ??
      savedSettlement.soldTblockRate ??
      savedSettings.blockTbeamRate ??
      (isSavedSingleTBeam && savedTotals.blockPrice ? savedTotals.blockPrice : undefined) ??
      defaultTblockSell
  );

  const soldFlatBlockRate = Number(
    overrides?.soldFlatBlockRate ??
      savedSettlement.soldFlatBlockRate ??
      savedSettings.blockFlatRate ??
      (!isSavedSingleTBeam && savedTotals.blockPrice ? savedTotals.blockPrice : undefined) ??
      defaultFlatBlockSell
  );

  const promaxTbeamBuyRate = Number(
    overrides?.promaxTbeamBuyRate ?? savedSettlement.promaxTbeamBuyRate ?? defaultTbeamBuy
  );

  const promaxFlatBuyRate = Number(
    overrides?.promaxFlatBuyRate ?? savedSettlement.promaxFlatBuyRate ?? defaultFlatBuy
  );

  const profitMarginPercentage = Number(
    overrides?.profitMarginPercentage ??
      savedSettlement.profitMarginPercentage ??
      savedSettings.profitMarginPercentage ??
      pricingRates?.profitMarginPercentage ??
      15
  );

  const vatOnExtraTBeamsOnly = Boolean(
    overrides?.vatOnExtraTBeamsOnly ?? savedSettlement.vatOnExtraTBeamsOnly ?? false
  );

  const discountType =
    overrides?.discountType ??
    savedSettlement.discountType ??
    project?.discountType ??
    'none';
  const discountValue = Number(
    overrides?.discountValue ??
      savedSettlement.discountValue ??
      project?.discountValue ??
      0
  );

  const payments: PromaxPaymentRecord[] = Array.isArray(overrides?.payments)
    ? overrides!.payments!
    : Array.isArray(savedSettlement.payments)
      ? savedSettlement.payments
      : [];

  // Normalize settings (guard against legacy projects that stored beamSpacing: 0.55)
  const rawBeamSpacing = savedSettings.beamSpacing;
  const safeBeamSpacing =
    rawBeamSpacing && rawBeamSpacing >= 0.3 && rawBeamSpacing <= 0.45
      ? rawBeamSpacing
      : DEFAULTS.beamSpacing;

  const effectiveSettings: CalculationDefaults = {
    ...DEFAULTS,
    ...savedSettings,
    beamSpacing: safeBeamSpacing,
    beamType:
      savedSettings.beamType === 'tbeam' || savedTotals.beamType === 'tbeam'
        ? 'tbeam'
        : 'flat',
    beamTbeamRate: soldTbeamRate,
    beamFlatRate: soldFlatBeamRate,
    blockTbeamRate: soldTblockRate,
    blockFlatRate: soldFlatBlockRate,
    profitMarginPercentage,
    noDoubleOnBalconies: savedSettings.noDoubleOnBalconies !== false,
    singleBeamsOnly: Boolean(savedSettings.singleBeamsOnly || savedSettings.forceSingleBeams),
  };

  const calculatedTotals = calculateProjectTotals(
    rooms,
    effectiveSettings,
    Number(project?.lintelLength) || 0,
    true
  );

  const hb = calculatedTotals.hybridBreakdown;
  const isHybrid = Boolean(calculatedTotals.isHybrid && hb);

  const tbeamActualM = hb?.tbeam?.actualBeamLength || 0;
  const tbeamInvoicedM = hb?.tbeam?.invoiceBeamLength || 0;
  const tbeamExtraM = Math.max(0, tbeamInvoicedM - tbeamActualM);
  const tbeamBlocks = hb?.tbeam?.billedBlocks || 0;

  const flatActualM = hb?.flat?.actualBeamLength || 0;
  const flatInvoicedM = hb?.flat?.invoiceBeamLength || 0;
  const flatExtraM = Math.max(0, flatInvoicedM - flatActualM);
  const flatBlocks = hb?.flat?.billedBlocks || 0;

  const totalBlocks = calculatedTotals.totalBlocks || tbeamBlocks + flatBlocks;

  // Client revenue
  const tbeamClientSale = tbeamInvoicedM * soldTbeamRate;
  const tblockClientSale = tbeamBlocks * soldTblockRate;
  const flatClientSale = flatInvoicedM * soldFlatBeamRate;
  const flatBlockClientSale = flatBlocks * soldFlatBlockRate;
  const grossClientSale =
    tbeamClientSale + tblockClientSale + flatClientSale + flatBlockClientSale;

  let discountAmount = 0;
  if (discountType === 'percent' && discountValue > 0) {
    discountAmount = (grossClientSale * discountValue) / 100;
  } else if (discountType === 'amount' && discountValue > 0) {
    discountAmount = discountValue;
  }
  const netClientSale = Math.max(0, grossClientSale - discountAmount);

  // Promax factory cost (actual cast metres @ wholesale buy rate + blocks @ (sell - 5 commission))
  const blockCommRate = effectiveSettings.blockCommissionRate ?? 5;
  const promaxTbeamCost = tbeamActualM * promaxTbeamBuyRate;
  const promaxFlatCost = flatActualM * promaxFlatBuyRate;
  const promaxBlocksCost =
    tbeamBlocks * Math.max(0, soldTblockRate - blockCommRate) +
    flatBlocks * Math.max(0, soldFlatBlockRate - blockCommRate);
  const totalPromaxFactoryCost = promaxTbeamCost + promaxFlatCost + promaxBlocksCost;

  // Profit breakdown:
  // 1) Unit price spread on actual metres = 0% VAT deduction
  // 2) Extra invoiced metres = 16% VAT deduction (optionally T-Beams only)
  // 3) Block commission = KES 5 / billed block (0% VAT deduction)
  // Any lump-sum bargain discount reduces gross/net settlement dollar-for-dollar
  const tbeamSpread = tbeamActualM * (soldTbeamRate - promaxTbeamBuyRate);
  const tbeamExtraGross = tbeamExtraM * soldTbeamRate;
  const tbeamExtraVat = tbeamExtraGross * 0.16;
  const tbeamExtraNet = tbeamExtraGross - tbeamExtraVat;

  const flatSpread = flatActualM * (soldFlatBeamRate - promaxFlatBuyRate);
  const flatExtraGross = flatExtraM * soldFlatBeamRate;
  const flatExtraVat = vatOnExtraTBeamsOnly ? 0 : flatExtraGross * 0.16;
  const flatExtraNet = flatExtraGross - flatExtraVat;

  const blockCommission = totalBlocks * blockCommRate;

  const totalGrossDue =
    tbeamSpread + tbeamExtraGross + flatSpread + flatExtraGross + blockCommission - discountAmount;
  const totalVat = tbeamExtraVat + flatExtraVat;
  const totalNetDue = totalGrossDue - totalVat;

  const totalPaidByPromax = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const remainingBalanceOwed = totalNetDue - totalPaidByPromax;

  const grossMarginPct = netClientSale > 0 ? (totalGrossDue / netClientSale) * 100 : 0;
  const netMarginPct = netClientSale > 0 ? (totalNetDue / netClientSale) * 100 : 0;

  return {
    isHybrid,
    beamType: calculatedTotals.beamType || effectiveSettings.beamType || 'flat',
    totalArea: calculatedTotals.totalArea || 0,
    totalTonnage: calculatedTotals.totalTonnage || 0,
    beamsTonnage: calculatedTotals.beamsTonnage || 0,
    blocksTonnage: calculatedTotals.blocksTonnage || 0,
    tbeamActualM,
    tbeamInvoicedM,
    tbeamExtraM,
    tbeamBlocks,
    flatActualM,
    flatInvoicedM,
    flatExtraM,
    flatBlocks,
    totalBlocks,
    soldTbeamRate,
    soldFlatBeamRate,
    soldTblockRate,
    soldFlatBlockRate,
    promaxTbeamBuyRate,
    promaxFlatBuyRate,
    profitMarginPercentage,
    vatOnExtraTBeamsOnly,
    tbeamClientSale,
    tblockClientSale,
    flatClientSale,
    flatBlockClientSale,
    grossClientSale,
    discountAmount,
    netClientSale,
    promaxTbeamCost,
    promaxFlatCost,
    promaxBlocksCost,
    totalPromaxFactoryCost,
    tbeamSpread,
    tbeamExtraGross,
    tbeamExtraVat,
    tbeamExtraNet,
    flatSpread,
    flatExtraGross,
    flatExtraVat,
    flatExtraNet,
    blockCommission,
    totalGrossDue,
    totalVat,
    totalNetDue,
    payments,
    totalPaidByPromax,
    remainingBalanceOwed,
    grossMarginPct,
    netMarginPct,
    calculatedTotals,
    effectiveSettings,
  };
}
