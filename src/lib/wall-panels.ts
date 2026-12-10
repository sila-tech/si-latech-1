/**
 * @fileoverview Precast Concrete Wall Panels (4" x 2ft) calculation & pricing engine
 * for SilaPrecast & EcoSlabs.
 *
 * Site Calculation Rule (Simon Maina / SilaPrecast):
 * - Panel thickness: 4 inches (~100mm)
 * - Panel width:     2 ft (~0.6m / 600mm)
 * - Standard height: 2.7m (default) or 3.0m
 * - Rule: Sum ALL wall lengths (external + internal partitions), subtract doors
 *   (~3 ft / 0.9m each) and full-height open spaces/archways.
 *   DO NOT subtract windows — window offcuts are reused above doors!
 * - Panel count = ceil(netWallLength / 2ft)  [or ceil(netWallLengthM / 0.6m)]
 * - Linear metres = panelCount * panelHeightM
 * - Price = linearMetres * wallPanelRate (default KES 900/m, adjustable in Admin)
 *   - 2.7m panel @ KES 900/m = KES 2,430 per panel
 *   - 3.0m panel @ KES 900/m = KES 2,700 per panel
 */

export interface WallPanelRates {
  wallPanelRate?: number | string;
  wallPanelBuyRate?: number | string;
  wallPanelProfitMarginPercentage?: number | string;
  wallPanelWeightKgPerM?: number | string;
}

export const DEFAULT_WALL_PANEL_RATES = {
  wallPanelRate: 900,
  wallPanelBuyRate: 650,
  wallPanelProfitMarginPercentage: 0,
  wallPanelWeightKgPerM: 50, // ~135 kg per 2.7m panel (editable in Admin)
  standardHeightM: 2.7,
  panelWidthFt: 2,
  panelWidthM: 0.6,
  standardDoorWidthFt: 3,
  standardDoorWidthM: 0.9,
} as const;

export interface WallPanelCalculationInput {
  totalWallLengthFt?: number;
  totalWallLengthM?: number;
  doorCount?: number;
  openSpacesFt?: number;
  openSpacesM?: number;
  panelHeightM?: number; // 2.7 (default) or 3.0
  rates?: WallPanelRates | null;
}

export interface WallPanelCalculationResult {
  unitSystem: 'ft' | 'm';
  grossWallLengthFt: number;
  grossWallLengthM: number;
  doorCount: number;
  deductionFt: number;
  deductionM: number;
  netWallLengthFt: number;
  netWallLengthM: number;
  panelHeightM: number;
  panelCount: number;
  actualLinearMetres: number;
  invoicedLinearMetres: number;
  ratePerMetre: number;
  pricePerPanel: number;
  totalSupplyCost: number;
  estimatedWeightKg: number;
  estimatedTonnes: number;
  equivalentQuarryStones: number;
  wallAreaSqm: number;
  effectiveRatePerSqm: number;
}

function toNum(val: number | string | undefined, fallback: number): number {
  if (val === '' || val === null || val === undefined) return fallback;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function resolveWallPanelRates(rates?: WallPanelRates | null) {
  const ratePerMetre = toNum(rates?.wallPanelRate, DEFAULT_WALL_PANEL_RATES.wallPanelRate);
  const buyRatePerMetre = toNum(rates?.wallPanelBuyRate, DEFAULT_WALL_PANEL_RATES.wallPanelBuyRate);
  const marginPct = toNum(
    rates?.wallPanelProfitMarginPercentage,
    DEFAULT_WALL_PANEL_RATES.wallPanelProfitMarginPercentage
  );
  const weightKgPerM = toNum(
    rates?.wallPanelWeightKgPerM,
    DEFAULT_WALL_PANEL_RATES.wallPanelWeightKgPerM
  );
  return {
    ratePerMetre,
    buyRatePerMetre,
    marginPct,
    weightKgPerM,
    price27m: Math.round(2.7 * ratePerMetre),
    price30m: Math.round(3.0 * ratePerMetre),
  };
}

export function calculateWallPanels(input: WallPanelCalculationInput): WallPanelCalculationResult {
  const resolved = resolveWallPanelRates(input.rates);
  const panelHeightM =
    input.panelHeightM && input.panelHeightM >= 1 && input.panelHeightM <= 4.5
      ? Number(input.panelHeightM)
      : DEFAULT_WALL_PANEL_RATES.standardHeightM;
  const doorCount = Math.max(0, Math.round(Number(input.doorCount || 0)));

  const useFeet = Boolean(input.totalWallLengthFt && input.totalWallLengthFt > 0 && !input.totalWallLengthM);

  let grossWallLengthFt: number;
  let grossWallLengthM: number;
  let deductionFt: number;
  let deductionM: number;
  let netWallLengthFt: number;
  let netWallLengthM: number;
  let panelCount: number;

  if (useFeet) {
    grossWallLengthFt = Number(input.totalWallLengthFt!);
    grossWallLengthM = Number((grossWallLengthFt * 0.3048).toFixed(2));
    const extraOpenFt = Math.max(0, Number(input.openSpacesFt || 0)) + Math.max(0, Number(input.openSpacesM || 0)) / 0.3048;
    deductionFt = Number((doorCount * DEFAULT_WALL_PANEL_RATES.standardDoorWidthFt + extraOpenFt).toFixed(2));
    deductionM = Number((deductionFt * 0.3048).toFixed(2));
    netWallLengthFt = Math.max(DEFAULT_WALL_PANEL_RATES.panelWidthFt, Number((grossWallLengthFt - deductionFt).toFixed(2)));
    netWallLengthM = Number((netWallLengthFt * 0.3048).toFixed(2));
    panelCount = Math.max(1, Math.ceil(netWallLengthFt / DEFAULT_WALL_PANEL_RATES.panelWidthFt));
  } else {
    grossWallLengthM = Math.max(0.6, Number(input.totalWallLengthM || 0));
    grossWallLengthFt = Number((grossWallLengthM / 0.3048).toFixed(2));
    const extraOpenM = Math.max(0, Number(input.openSpacesM || 0)) + Math.max(0, Number(input.openSpacesFt || 0)) * 0.3048;
    deductionM = Number((doorCount * DEFAULT_WALL_PANEL_RATES.standardDoorWidthM + extraOpenM).toFixed(2));
    deductionFt = Number((deductionM / 0.3048).toFixed(2));
    netWallLengthM = Math.max(DEFAULT_WALL_PANEL_RATES.panelWidthM, Number((grossWallLengthM - deductionM).toFixed(2)));
    netWallLengthFt = Number((netWallLengthM / 0.3048).toFixed(2));
    panelCount = Math.max(1, Math.ceil(netWallLengthM / DEFAULT_WALL_PANEL_RATES.panelWidthM));
  }

  const actualLinearMetres = Number((panelCount * panelHeightM).toFixed(2));
  const invoicedLinearMetres = Number((actualLinearMetres * (1 + resolved.marginPct / 100)).toFixed(2));
  const totalSupplyCost = Math.round(invoicedLinearMetres * resolved.ratePerMetre);
  const pricePerPanel = Math.round(panelHeightM * resolved.ratePerMetre);
  const estimatedWeightKg = Math.round(actualLinearMetres * resolved.weightKgPerM);
  const estimatedTonnes = Number((estimatedWeightKg / 1000).toFixed(2));
  const equivalentQuarryStones = panelCount * 22;
  const wallAreaSqm = Number((panelCount * DEFAULT_WALL_PANEL_RATES.panelWidthM * panelHeightM).toFixed(2));
  const effectiveRatePerSqm = wallAreaSqm > 0 ? Math.round(totalSupplyCost / wallAreaSqm) : 0;

  return {
    unitSystem: useFeet ? 'ft' : 'm',
    grossWallLengthFt,
    grossWallLengthM,
    doorCount,
    deductionFt,
    deductionM,
    netWallLengthFt,
    netWallLengthM,
    panelHeightM,
    panelCount,
    actualLinearMetres,
    invoicedLinearMetres,
    ratePerMetre: resolved.ratePerMetre,
    pricePerPanel,
    totalSupplyCost,
    estimatedWeightKg,
    estimatedTonnes,
    equivalentQuarryStones,
    wallAreaSqm,
    effectiveRatePerSqm,
  };
}
