/**
 * @fileoverview Precast Concrete Wall Panels (House Walling + Perimeter Fence)
 * calculation & pricing engine for SilaPrecast & EcoSlabs.
 *
 * TWO DISTINCT SYSTEMS (Simon Maina / SilaPrecast Specs):
 *
 * 1. HOUSE WALLING (Vertical Panels + C-Channels):
 *    - Panel size: 4" (100mm) thick x 2ft (0.6m) wide, standing VERTICALLY (2.7m or 3.0m high)
 *    - Rule: Sum all wall lengths minus doors (~3ft / 0.9m each) & full open spaces
 *      (keep windows included so window offcuts cover door lintels), divide by 2ft (0.6m)
 *    - Panel cost: panelCount * panelHeightM * wallPanelRate (default KES 900/m)
 *    - C-Channels (top tie channels holding panels together across the house):
 *      2.0m each @ KES 1,100/pc (default, editable in Admin)
 *      cChannelCount = ceil(grossWallLengthM / 2.0)
 *
 * 2. PERIMETER WALL / FENCE (Horizontal Panels + H-Columns):
 *    - Panel size: 3.0m long x 2ft (0.6m) high x 4" thick, stacked HORIZONTALLY
 *    - Bay / Section spacing: 3.0m between H-Columns
 *    - Panels per section: 4 horizontal panels (~2.4m / 8ft total wall height) = 12 linear m / section
 *    - Panel cost: totalPanels * 3.0m * wallPanelRate (default KES 900/m -> KES 2,700/panel)
 *    - H-Columns: KES 3,500/pc (default, editable in Admin)
 *    - Exact H-Column Rule (Simon Maina):
 *      - 2 H-Columns are placed at every 90-degree corner (each straight side calculated independently)
 *      - Counted right up to the gate opening (deduct gate width, default 3.0m / 10ft)
 *      - Per straight side i: sections_i = ceil(sideLenM / 3.0), hColumns_i = sections_i + 1
 *      - For a single straight wall of L m (0 corners): sections = ceil(L/3.0), hColumns = sections + 1
 *      - For a 4-sided rectangular plot (L x W) with a gate: 4 straight sides -> 2 H-columns at every
 *        90-degree corner and H-columns counted right up to the gate!
 */

export type WallPanelMode = 'house' | 'perimeter';

export interface WallPanelRates {
  wallPanelRate?: number | string;
  wallPanelBuyRate?: number | string;
  wallPanelProfitMarginPercentage?: number | string;
  wallPanelWeightKgPerM?: number | string;
  hColumnRate?: number | string;
  cChannelRate?: number | string;
}

export const DEFAULT_WALL_PANEL_RATES = {
  wallPanelRate: 900,
  wallPanelBuyRate: 650,
  wallPanelProfitMarginPercentage: 0,
  wallPanelWeightKgPerM: 130 / 3, // Exact 130 kg per 3.0m panel (~43.33 kg/m; 117 kg per 2.7m panel)
  hColumnRate: 3500, // Per H-Column for Perimeter Walls (3.0m spacing)
  hColumnWeightKg: 110, // Approx weight per precast H-column
  cChannelRate: 1100, // Per 2.0m C-Channel for House Walling tops
  cChannelLengthM: 2.0,
  cChannelWeightKg: 12,
  perimeterSectionLengthM: 3.0,
  perimeterPanelsPerSection: 4, // 4 horizontal panels per 3m section (~2.4m / 8ft high)
  standardHeightM: 2.7,
  panelWidthFt: 2,
  panelWidthM: 0.6,
  standardDoorWidthFt: 3,
  standardDoorWidthM: 0.9,
  defaultGateWidthM: 3.0, // ~10ft standard gate opening
} as const;

export interface WallPanelCalculationInput {
  wallMode?: WallPanelMode; // 'house' (default) or 'perimeter'
  // Linear wall inputs (either House Walling total run OR straight Perimeter wall length)
  totalWallLengthFt?: number;
  totalWallLengthM?: number;
  // Optional rectangular plot inputs for Perimeter Wall (e.g., 50x100ft or 100x100ft)
  plotLengthFt?: number;
  plotWidthFt?: number;
  plotLengthM?: number;
  plotWidthM?: number;
  sidesCount?: number; // For plots: default 4 (or 1..4 sides)
  cornerCount?: number; // Extra 90-degree corners if only linear length is given
  gateWidthM?: number; // Gate deduction for perimeter wall (default 3.0m for plots, 0 unless gate mentioned for straight runs)
  hasGate?: boolean;
  // House walling inputs
  doorCount?: number;
  openSpacesFt?: number;
  openSpacesM?: number;
  panelHeightM?: number; // House: 2.7 (default) or 3.0; Perimeter: 3.0m horizontal panel length
  rates?: WallPanelRates | null;
}

export interface WallPanelCalculationResult {
  wallMode: WallPanelMode;
  unitSystem: 'ft' | 'm';
  grossWallLengthFt: number;
  grossWallLengthM: number;
  doorCount: number;
  gateWidthM: number;
  deductionFt: number;
  deductionM: number;
  netWallLengthFt: number;
  netWallLengthM: number;
  panelHeightM: number; // House vertical height (2.7 / 3.0) OR Perimeter panel length (3.0)
  sectionCount?: number; // Perimeter only (3.0m bays)
  panelsPerSection?: number; // Perimeter only (4 panels/section)
  panelCount: number;
  actualLinearMetres: number;
  invoicedLinearMetres: number;
  ratePerMetre: number;
  pricePerPanel: number;
  panelsSupplyCost: number;
  accessoryType: 'h_columns' | 'c_channels';
  accessoryLabel: string;
  accessoryCount: number;
  accessoryRate: number;
  accessoryTotalCost: number;
  totalSupplyCost: number; // Grand total: panelsSupplyCost + accessoryTotalCost
  estimatedWeightKg: number;
  estimatedTonnes: number;
  equivalentQuarryStones: number;
  wallAreaSqm: number;
  effectiveRatePerSqm: number;
  plotSummary?: string;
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
  const hColumnRate = toNum(rates?.hColumnRate, DEFAULT_WALL_PANEL_RATES.hColumnRate);
  const cChannelRate = toNum(rates?.cChannelRate, DEFAULT_WALL_PANEL_RATES.cChannelRate);

  return {
    ratePerMetre,
    buyRatePerMetre,
    marginPct,
    weightKgPerM,
    hColumnRate,
    cChannelRate,
    price27m: Math.round(2.7 * ratePerMetre),
    price30m: Math.round(3.0 * ratePerMetre),
  };
}

export function calculateWallPanels(input: WallPanelCalculationInput): WallPanelCalculationResult {
  const resolved = resolveWallPanelRates(input.rates);
  const wallMode: WallPanelMode = input.wallMode === 'perimeter' ? 'perimeter' : 'house';

  // === MODE 1: PERIMETER WALL / FENCE (Horizontal 3.0m Panels x 4 per section + H-Columns @ KES 3,500) ===
  if (wallMode === 'perimeter') {
    const secLen = DEFAULT_WALL_PANEL_RATES.perimeterSectionLengthM; // 3.0m
    const panelsPerSec = DEFAULT_WALL_PANEL_RATES.perimeterPanelsPerSection; // 4 horizontal panels (~2.4m high)

    const hasPlotFt = Boolean(input.plotLengthFt && input.plotWidthFt && input.plotLengthFt > 0 && input.plotWidthFt > 0);
    const hasPlotM = Boolean(input.plotLengthM && input.plotWidthM && input.plotLengthM > 0 && input.plotWidthM > 0);
    const useFeet = hasPlotFt || Boolean(input.totalWallLengthFt && input.totalWallLengthFt > 0 && !input.totalWallLengthM && !hasPlotM);

    let sideLengthsM: number[] = [];
    let grossWallLengthM = 0;
    let gateWidthM = 0;
    let plotSummary: string | undefined;

    if (hasPlotFt || hasPlotM) {
      const lenM = hasPlotM
        ? Number(input.plotLengthM!)
        : Number((Number(input.plotLengthFt!) * 0.3048).toFixed(2));
      const widM = hasPlotM
        ? Number(input.plotWidthM!)
        : Number((Number(input.plotWidthFt!) * 0.3048).toFixed(2));
      const sidesCount = Math.min(4, Math.max(1, Math.round(Number(input.sidesCount || 4))));
      gateWidthM =
        input.gateWidthM !== undefined
          ? Math.max(0, Number(input.gateWidthM))
          : input.hasGate === false
          ? 0
          : DEFAULT_WALL_PANEL_RATES.defaultGateWidthM;

      // Build the sides of the plot (deduct gate on the shorter/front side)
      const frontBase = Math.min(lenM, widM);
      const depthBase = Math.max(lenM, widM);
      const allSides = [frontBase, depthBase, frontBase, depthBase].slice(0, sidesCount);
      grossWallLengthM = Number(allSides.reduce((s, x) => s + x, 0).toFixed(2));

      // Deduct gate from front side (side 0), counting H-columns right up to the gate
      if (gateWidthM > 0 && allSides.length > 0) {
        allSides[0] = Math.max(secLen, Number((allSides[0] - gateWidthM).toFixed(2)));
      }
      sideLengthsM = allSides;
      plotSummary = hasPlotFt
        ? `${input.plotLengthFt} x ${input.plotWidthFt} ft plot (${sidesCount} sides${gateWidthM > 0 ? `, less ${gateWidthM}m gate` : ''})`
        : `${lenM} x ${widM} m plot (${sidesCount} sides${gateWidthM > 0 ? `, less ${gateWidthM}m gate` : ''})`;
    } else {
      grossWallLengthM = useFeet
        ? Number((Number(input.totalWallLengthFt || 0) * 0.3048).toFixed(2))
        : Math.max(secLen, Number(input.totalWallLengthM || 0));
      gateWidthM =
        input.gateWidthM !== undefined
          ? Math.max(0, Number(input.gateWidthM))
          : input.hasGate
          ? DEFAULT_WALL_PANEL_RATES.defaultGateWidthM
          : 0;
      const netRunM = Math.max(secLen, Number((grossWallLengthM - gateWidthM).toFixed(2)));
      const corners = Math.max(0, Math.round(Number(input.cornerCount || 0)));
      if (corners > 0) {
        // Split evenly into (corners + 1) straight runs so each corner gets 2 H-columns
        const runs = corners + 1;
        const eachRun = Number((netRunM / runs).toFixed(2));
        sideLengthsM = Array.from({ length: runs }, () => eachRun);
      } else {
        sideLengthsM = [netRunM];
      }
    }

    // Calculate each straight side independently: sections_i = ceil(side_i / 3m), hColumns_i = sections_i + 1
    // This automatically puts 2 H-Columns at every 90-degree corner and counts right up to the gate!
    let sectionCount = 0;
    let hColumnCount = 0;
    for (const sideM of sideLengthsM) {
      const secs = Math.max(1, Math.ceil(sideM / secLen));
      sectionCount += secs;
      hColumnCount += secs + 1;
    }

    const netWallLengthM = Number(Math.max(secLen, grossWallLengthM - gateWidthM).toFixed(2));
    const netWallLengthFt = Number((netWallLengthM / 0.3048).toFixed(2));
    const grossWallLengthFt = Number((grossWallLengthM / 0.3048).toFixed(2));
    const deductionM = Number(gateWidthM.toFixed(2));
    const deductionFt = Number((gateWidthM / 0.3048).toFixed(2));

    const panelCount = sectionCount * panelsPerSec;
    const actualLinearMetres = Number((panelCount * secLen).toFixed(2));
    const invoicedLinearMetres = Number((actualLinearMetres * (1 + resolved.marginPct / 100)).toFixed(2));
    const panelsSupplyCost = Math.round(invoicedLinearMetres * resolved.ratePerMetre);
    const pricePerPanel = Math.round(secLen * resolved.ratePerMetre);
    const accessoryTotalCost = Math.round(hColumnCount * resolved.hColumnRate);
    const totalSupplyCost = panelsSupplyCost + accessoryTotalCost;

    const panelsWeightKg = Math.round(actualLinearMetres * resolved.weightKgPerM);
    const columnsWeightKg = Math.round(hColumnCount * DEFAULT_WALL_PANEL_RATES.hColumnWeightKg);
    const estimatedWeightKg = panelsWeightKg + columnsWeightKg;
    const estimatedTonnes = Number((estimatedWeightKg / 1000).toFixed(2));
    const wallHeightM = Number((panelsPerSec * DEFAULT_WALL_PANEL_RATES.panelWidthM).toFixed(2)); // 2.4m (8ft)
    const wallAreaSqm = Number((sectionCount * secLen * wallHeightM).toFixed(2));
    const effectiveRatePerSqm = wallAreaSqm > 0 ? Math.round(totalSupplyCost / wallAreaSqm) : 0;

    return {
      wallMode: 'perimeter',
      unitSystem: useFeet ? 'ft' : 'm',
      grossWallLengthFt,
      grossWallLengthM,
      doorCount: 0,
      gateWidthM,
      deductionFt,
      deductionM,
      netWallLengthFt,
      netWallLengthM,
      panelHeightM: secLen, // 3.0m horizontal panel length
      sectionCount,
      panelsPerSection: panelsPerSec,
      panelCount,
      actualLinearMetres,
      invoicedLinearMetres,
      ratePerMetre: resolved.ratePerMetre,
      pricePerPanel,
      panelsSupplyCost,
      accessoryType: 'h_columns',
      accessoryLabel: 'Precast H-Columns (3.0m spacing, 2 per corner)',
      accessoryCount: hColumnCount,
      accessoryRate: resolved.hColumnRate,
      accessoryTotalCost,
      totalSupplyCost,
      estimatedWeightKg,
      estimatedTonnes,
      equivalentQuarryStones: panelCount * 22,
      wallAreaSqm,
      effectiveRatePerSqm,
      plotSummary,
    };
  }

  // === MODE 2: HOUSE WALLING (Vertical 4" x 2ft Panels @ 2.7m/3.0m + 2.0m C-Channels @ KES 1,100) ===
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
    const extraOpenFt =
      Math.max(0, Number(input.openSpacesFt || 0)) +
      Math.max(0, Number(input.openSpacesM || 0)) / 0.3048;
    deductionFt = Number((doorCount * DEFAULT_WALL_PANEL_RATES.standardDoorWidthFt + extraOpenFt).toFixed(2));
    deductionM = Number((deductionFt * 0.3048).toFixed(2));
    netWallLengthFt = Math.max(
      DEFAULT_WALL_PANEL_RATES.panelWidthFt,
      Number((grossWallLengthFt - deductionFt).toFixed(2))
    );
    netWallLengthM = Number((netWallLengthFt * 0.3048).toFixed(2));
    panelCount = Math.max(1, Math.ceil(netWallLengthFt / DEFAULT_WALL_PANEL_RATES.panelWidthFt));
  } else {
    grossWallLengthM = Math.max(0.6, Number(input.totalWallLengthM || 0));
    grossWallLengthFt = Number((grossWallLengthM / 0.3048).toFixed(2));
    const extraOpenM =
      Math.max(0, Number(input.openSpacesM || 0)) +
      Math.max(0, Number(input.openSpacesFt || 0)) * 0.3048;
    deductionM = Number((doorCount * DEFAULT_WALL_PANEL_RATES.standardDoorWidthM + extraOpenM).toFixed(2));
    deductionFt = Number((deductionM / 0.3048).toFixed(2));
    netWallLengthM = Math.max(
      DEFAULT_WALL_PANEL_RATES.panelWidthM,
      Number((grossWallLengthM - deductionM).toFixed(2))
    );
    netWallLengthFt = Number((netWallLengthM / 0.3048).toFixed(2));
    panelCount = Math.max(1, Math.ceil(netWallLengthM / DEFAULT_WALL_PANEL_RATES.panelWidthM));
  }

  const actualLinearMetres = Number((panelCount * panelHeightM).toFixed(2));
  const invoicedLinearMetres = Number((actualLinearMetres * (1 + resolved.marginPct / 100)).toFixed(2));
  const panelsSupplyCost = Math.round(invoicedLinearMetres * resolved.ratePerMetre);
  const pricePerPanel = Math.round(panelHeightM * resolved.ratePerMetre);

  // C-Channels (2.0m each @ KES 1,100) hold the tops of the panels together across the house
  const cChannelCount = Math.max(1, Math.ceil(grossWallLengthM / DEFAULT_WALL_PANEL_RATES.cChannelLengthM));
  const accessoryTotalCost = Math.round(cChannelCount * resolved.cChannelRate);
  const totalSupplyCost = panelsSupplyCost + accessoryTotalCost;

  const panelsWeightKg = Math.round(actualLinearMetres * resolved.weightKgPerM);
  const channelsWeightKg = Math.round(cChannelCount * DEFAULT_WALL_PANEL_RATES.cChannelWeightKg);
  const estimatedWeightKg = panelsWeightKg + channelsWeightKg;
  const estimatedTonnes = Number((estimatedWeightKg / 1000).toFixed(2));
  const equivalentQuarryStones = panelCount * 22;
  const wallAreaSqm = Number((panelCount * DEFAULT_WALL_PANEL_RATES.panelWidthM * panelHeightM).toFixed(2));
  const effectiveRatePerSqm = wallAreaSqm > 0 ? Math.round(totalSupplyCost / wallAreaSqm) : 0;

  return {
    wallMode: 'house',
    unitSystem: useFeet ? 'ft' : 'm',
    grossWallLengthFt,
    grossWallLengthM,
    doorCount,
    gateWidthM: 0,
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
    panelsSupplyCost,
    accessoryType: 'c_channels',
    accessoryLabel: 'C-Channels 2.0m (Top Tie Channels)',
    accessoryCount: cChannelCount,
    accessoryRate: resolved.cChannelRate,
    accessoryTotalCost,
    totalSupplyCost,
    estimatedWeightKg,
    estimatedTonnes,
    equivalentQuarryStones,
    wallAreaSqm,
    effectiveRatePerSqm,
  };
}
