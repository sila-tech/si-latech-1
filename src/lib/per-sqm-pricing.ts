/**
 * @fileoverview Single-beam-only price-per-square-metre and profit floor engine
 * for SilaPrecast & EcoSlabs Admin dashboard & live rate simulator.
 *
 * Strictly uses single beams only (beamMultiplier = 1):
 *   - Actual physical cast beam density: 1.95 linear metres / m² (0.55m pitch + bearings)
 *   - Hollow infill block density:       7.5 blocks / m²
 *   - Topping concrete + ribs:           55mm wet (1:2:4 mix, 1.54 dry factor, 10% wastage)
 *   - BRC Mesh A98:                      1 roll covers 115.2 m² (48m × 2.4m)
 *   - Flat Beam prop hire:               1 prop per 1.5m of invoiced beam @ KES 100/prop
 *   - T-Beam prop hire:                  KES 0 (zero formwork / self-supporting)
 *   - Site installation labour estimate: KES 300 / m²
 *   - VAT rule:                          16% VAT strictly on extra invoiced beam metres only
 *   - Block commission:                  KES 5 / block
 */

export interface LivePricingInputs {
  beamTbeamRate?: number | string;
  beamFlatRate?: number | string;
  blockTbeamRate?: number | string;
  blockFlatRate?: number | string;
  promaxTbeamBuyRate?: number | string;
  promaxFlatBuyRate?: number | string;
  profitMarginPercentage?: number | string;
  flatProfitMarginPercentage?: number | string;
  tbeamProfitMarginPercentage?: number | string;
  cementRate?: number | string;
  sandRate?: number | string;
  ballastRate?: number | string;
  brcRate?: number | string;
  propRate?: number | string;
}

export interface SystemPerSqmBreakdown {
  system: 'tbeam' | 'flat';
  label: string;
  marginPct: number;
  sellBeamRate: number;
  buyBeamRate: number;
  sellBlockRate: number;
  netBlockCost: number;
  actualBeamsPerSqm: number;
  invoicedBeamsPerSqm: number;
  extraBeamsPerSqm: number;
  blocksPerSqm: number;
  // Precast supply tiers (Beams + Blocks only) per m²
  clientQuoteSupplyPerSqm: number;        // Full margin: invoiced beams @ sell + blocks @ sell
  noExtraMetresSupplyPerSqm: number;      // Actual beams @ sell + blocks @ sell
  noBeamProfitSupplyPerSqm: number;       // Actual beams @ Promax buy + blocks @ sell
  pureFactoryFloorSupplyPerSqm: number;   // Actual beams @ Promax buy + blocks @ (sell - 5)
  // Site completion add-ons per m²
  concretePerSqm: number;
  brcPerSqm: number;
  propsHirePerSqm: number;
  labourPerSqm: number;
  siteAddonsPerSqm: number;
  // Complete installed slab tiers per m²
  clientCompleteSlabPerSqm: number;
  noBeamProfitCompleteSlabPerSqm: number;
  pureFactoryCompleteSlabPerSqm: number;
  // Profit breakdown per m²
  unitSpreadPerSqm: number;
  extraMetresGrossPerSqm: number;
  extraMetresVatPerSqm: number;
  extraMetresNetPerSqm: number;
  blockCommissionPerSqm: number;
  totalGrossProfitPerSqm: number;
  totalNetProfitPerSqm: number;
  netMarginPct: number;
}

export interface PerSqmPricingSummary {
  marginPct: number;
  flatMarginPct: number;
  tbeamMarginPct: number;
  actualBeamsPerSqm: number;
  invoicedBeamsPerSqm: number;
  blocksPerSqm: number;
  concretePerSqm: number;
  brcPerSqm: number;
  tbeam: SystemPerSqmBreakdown;
  flat: SystemPerSqmBreakdown;
}

const ACTUAL_BEAMS_PER_SQM = 1.95;
const BLOCKS_PER_SQM = 7.5;
const BLOCK_COMMISSION = 5;
const VAT_RATE = 0.16;
const TOPPING_WET_VOL_PER_SQM = 0.055;
const DRY_VOLUME_FACTOR = 1.54;
const WASTAGE_FACTOR = 1.10;
const BRC_ROLL_AREA = 115.2;
const PROP_RENTAL_RATE = 100;
const LABOUR_PER_SQM = 300;

function toNum(val: number | string | undefined, fallback: number): number {
  if (val === '' || val === null || val === undefined) return fallback;
  const parsed = Number(val);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function calculatePerSqmPricing(inputs?: LivePricingInputs | null): PerSqmPricingSummary {
  const fallbackMarginPct = toNum(inputs?.profitMarginPercentage, 15);
  const flatMarginPct = toNum(inputs?.flatProfitMarginPercentage, fallbackMarginPct);
  const tbeamMarginPct = toNum(inputs?.tbeamProfitMarginPercentage, fallbackMarginPct);
  const marginPct = flatMarginPct;
  const beamTbeamRate = toNum(inputs?.beamTbeamRate, 1200);
  const beamFlatRate = toNum(inputs?.beamFlatRate, 520);
  const blockTbeamRate = toNum(inputs?.blockTbeamRate, 100);
  const blockFlatRate = toNum(inputs?.blockFlatRate, 85);
  const promaxTbeamBuyRate = toNum(inputs?.promaxTbeamBuyRate, 900);
  const promaxFlatBuyRate = toNum(inputs?.promaxFlatBuyRate, 500);
  const cementRate = toNum(inputs?.cementRate, 800);
  const sandRate = toNum(inputs?.sandRate, 3000);
  const ballastRate = toNum(inputs?.ballastRate, 3200);
  const brcRate = toNum(inputs?.brcRate, 25000);

  const invoicedBeamsPerSqm = ACTUAL_BEAMS_PER_SQM * (1 + fallbackMarginPct / 100);

  // 55mm topping + rib concrete (1:2:4, 10% wastage)
  const dryVolPerSqm = TOPPING_WET_VOL_PER_SQM * DRY_VOLUME_FACTOR;
  const cementBagsPerSqm = (dryVolPerSqm * (1 / 7) * 1440 * WASTAGE_FACTOR) / 50;
  const sandTonnesPerSqm = (dryVolPerSqm * (2 / 7) * 1600 * WASTAGE_FACTOR) / 1000;
  const ballastTonnesPerSqm = (dryVolPerSqm * (4 / 7) * 1500 * WASTAGE_FACTOR) / 1000;
  const concretePerSqm =
    cementBagsPerSqm * cementRate +
    sandTonnesPerSqm * sandRate +
    ballastTonnesPerSqm * ballastRate;

  const brcPerSqm = brcRate / BRC_ROLL_AREA;

  const buildSystem = (
    system: 'tbeam' | 'flat',
    label: string,
    sellBeamRate: number,
    buyBeamRate: number,
    sellBlockRate: number,
    sysMarginPct: number
  ): SystemPerSqmBreakdown => {
    const sysInvoicedBeamsPerSqm = ACTUAL_BEAMS_PER_SQM * (1 + sysMarginPct / 100);
    const sysExtraBeamsPerSqm = sysInvoicedBeamsPerSqm - ACTUAL_BEAMS_PER_SQM;
    const netBlockCost = Math.max(0, sellBlockRate - BLOCK_COMMISSION);

    const clientQuoteSupplyPerSqm =
      sysInvoicedBeamsPerSqm * sellBeamRate + BLOCKS_PER_SQM * sellBlockRate;
    const noExtraMetresSupplyPerSqm =
      ACTUAL_BEAMS_PER_SQM * sellBeamRate + BLOCKS_PER_SQM * sellBlockRate;
    const noBeamProfitSupplyPerSqm =
      ACTUAL_BEAMS_PER_SQM * buyBeamRate + BLOCKS_PER_SQM * sellBlockRate;
    const pureFactoryFloorSupplyPerSqm =
      ACTUAL_BEAMS_PER_SQM * buyBeamRate + BLOCKS_PER_SQM * netBlockCost;

    const propsHirePerSqm =
      system === 'tbeam' ? 0 : (sysInvoicedBeamsPerSqm / 1.5) * PROP_RENTAL_RATE;
    const siteAddonsPerSqm = concretePerSqm + brcPerSqm + propsHirePerSqm + LABOUR_PER_SQM;

    const unitSpreadPerSqm = ACTUAL_BEAMS_PER_SQM * (sellBeamRate - buyBeamRate);
    const extraMetresGrossPerSqm = sysExtraBeamsPerSqm * sellBeamRate;
    const extraMetresVatPerSqm = extraMetresGrossPerSqm * VAT_RATE;
    const extraMetresNetPerSqm = extraMetresGrossPerSqm - extraMetresVatPerSqm;
    const blockCommissionPerSqm = BLOCKS_PER_SQM * BLOCK_COMMISSION;

    const totalGrossProfitPerSqm =
      unitSpreadPerSqm + extraMetresGrossPerSqm + blockCommissionPerSqm;
    const totalNetProfitPerSqm =
      unitSpreadPerSqm + extraMetresNetPerSqm + blockCommissionPerSqm;
    const netMarginPct =
      clientQuoteSupplyPerSqm > 0
        ? (totalNetProfitPerSqm / clientQuoteSupplyPerSqm) * 100
        : 0;

    return {
      system,
      label,
      marginPct: sysMarginPct,
      sellBeamRate,
      buyBeamRate,
      sellBlockRate,
      netBlockCost,
      actualBeamsPerSqm: ACTUAL_BEAMS_PER_SQM,
      invoicedBeamsPerSqm: sysInvoicedBeamsPerSqm,
      extraBeamsPerSqm: sysExtraBeamsPerSqm,
      blocksPerSqm: BLOCKS_PER_SQM,
      clientQuoteSupplyPerSqm,
      noExtraMetresSupplyPerSqm,
      noBeamProfitSupplyPerSqm,
      pureFactoryFloorSupplyPerSqm,
      concretePerSqm,
      brcPerSqm,
      propsHirePerSqm,
      labourPerSqm: LABOUR_PER_SQM,
      siteAddonsPerSqm,
      clientCompleteSlabPerSqm: clientQuoteSupplyPerSqm + siteAddonsPerSqm,
      noBeamProfitCompleteSlabPerSqm: noBeamProfitSupplyPerSqm + siteAddonsPerSqm,
      pureFactoryCompleteSlabPerSqm: pureFactoryFloorSupplyPerSqm + siteAddonsPerSqm,
      unitSpreadPerSqm,
      extraMetresGrossPerSqm,
      extraMetresVatPerSqm,
      extraMetresNetPerSqm,
      blockCommissionPerSqm,
      totalGrossProfitPerSqm,
      totalNetProfitPerSqm,
      netMarginPct,
    };
  };

  return {
    marginPct,
    flatMarginPct,
    tbeamMarginPct,
    actualBeamsPerSqm: ACTUAL_BEAMS_PER_SQM,
    invoicedBeamsPerSqm,
    blocksPerSqm: BLOCKS_PER_SQM,
    concretePerSqm,
    brcPerSqm,
    tbeam: buildSystem('tbeam', 'Prestressed T-Beam', beamTbeamRate, promaxTbeamBuyRate, blockTbeamRate, tbeamMarginPct),
    flat: buildSystem('flat', 'Flat Precast Beam', beamFlatRate, promaxFlatBuyRate, blockFlatRate, flatMarginPct),
  };
}

export type TargetPriceAdjustMode = 'beam_rate' | 'beam_and_block' | 'profit_margin';

export interface TargetPriceSolveResult {
  system: 'tbeam' | 'flat';
  mode: TargetPriceAdjustMode;
  targetPricePerSqm: number;
  achievedPricePerSqm: number;
  newBeamRate: number;
  newBlockRate: number;
  newMarginPct: number;
  patch: Partial<LivePricingInputs>;
  netProfitPerSqm: number;
  grossProfitPerSqm: number;
  factoryFloorPerSqm: number;
  isBelowFactoryFloor: boolean;
  /** True when profit_margin mode hit 0% and also had to reduce beam rate to reach target */
  hitZeroMarginFloor: boolean;
  /** Warning if changing shared profitMarginPercentage impacts the other beam system */
  sharedMarginNote?: string;
}

/**
 * Reverse-calculates new beam rate, block rate, or profit margin % so that
 * single-beam precast supply (Beams + Blocks) matches `targetPricePerSqm`.
 */
export function solveRatesForTargetPerSqm(
  system: 'tbeam' | 'flat',
  targetPricePerSqm: number,
  mode: TargetPriceAdjustMode,
  currentInputs?: LivePricingInputs | null
): TargetPriceSolveResult {
  const current = calculatePerSqmPricing(currentInputs);
  const sys = system === 'tbeam' ? current.tbeam : current.flat;

  const currentBeamRate = sys.sellBeamRate;
  const currentBlockRate = sys.sellBlockRate;
  const currentMarginPct = sys.marginPct;
  const currentInvoicedBeams = ACTUAL_BEAMS_PER_SQM * (1 + currentMarginPct / 100);

  let newBeamRate = currentBeamRate;
  let newBlockRate = currentBlockRate;
  let newMarginPct = currentMarginPct;
  let hitZeroMarginFloor = false;
  let sharedMarginNote: string | undefined;

  const safeTarget = Math.max(0, Number(targetPricePerSqm) || 0);

  if (mode === 'beam_rate') {
    const beamBudget = Math.max(0, safeTarget - BLOCKS_PER_SQM * currentBlockRate);
    newBeamRate = Math.max(1, Math.round(beamBudget / currentInvoicedBeams));
  } else if (mode === 'beam_and_block') {
    const currentSupply = sys.clientQuoteSupplyPerSqm;
    const scale = currentSupply > 0 ? safeTarget / currentSupply : 1;
    newBlockRate = Math.max(1, Math.round(currentBlockRate * scale));
    const beamBudget = Math.max(0, safeTarget - BLOCKS_PER_SQM * newBlockRate);
    newBeamRate = Math.max(1, Math.round(beamBudget / currentInvoicedBeams));
  } else {
    // mode === 'profit_margin'
    const beamBudget = Math.max(0, safeTarget - BLOCKS_PER_SQM * currentBlockRate);
    const baseCostAt0Pct = ACTUAL_BEAMS_PER_SQM * currentBeamRate;
    const rawMarginPct = baseCostAt0Pct > 0 ? (beamBudget / baseCostAt0Pct - 1) * 100 : 0;

    if (rawMarginPct < 0) {
      // Even at 0% extra beam metres, current beam rate exceeds target -> set 0% margin + adjust beam rate (zero VAT loss)
      hitZeroMarginFloor = true;
      newMarginPct = 0;
      newBeamRate = Math.max(1, Math.round(beamBudget / ACTUAL_BEAMS_PER_SQM));
    } else {
      newMarginPct = Math.round(rawMarginPct * 10) / 10;
    }
  }

  const patch: Partial<LivePricingInputs> =
    system === 'tbeam'
      ? {
          beamTbeamRate: newBeamRate,
          blockTbeamRate: newBlockRate,
          tbeamProfitMarginPercentage: newMarginPct,
        }
      : {
          beamFlatRate: newBeamRate,
          blockFlatRate: newBlockRate,
          flatProfitMarginPercentage: newMarginPct,
        };

  const simulated = calculatePerSqmPricing({
    ...currentInputs,
    ...patch,
  });
  const simSys = system === 'tbeam' ? simulated.tbeam : simulated.flat;

  return {
    system,
    mode,
    targetPricePerSqm: safeTarget,
    achievedPricePerSqm: simSys.clientQuoteSupplyPerSqm,
    newBeamRate,
    newBlockRate,
    newMarginPct,
    patch,
    netProfitPerSqm: simSys.totalNetProfitPerSqm,
    grossProfitPerSqm: simSys.totalGrossProfitPerSqm,
    factoryFloorPerSqm: simSys.pureFactoryFloorSupplyPerSqm,
    isBelowFactoryFloor: simSys.clientQuoteSupplyPerSqm < simSys.pureFactoryFloorSupplyPerSqm,
    hitZeroMarginFloor,
    sharedMarginNote,
  };
}
