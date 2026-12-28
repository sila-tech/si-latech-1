
/**
 * @fileoverview Core calculation logic for the SI-LATECH Beam and Block Slab system.
 */

export type RoomShape = 'rectangular' | 'trapezium';

export interface TrapeziumData {
  startSpan: number; // e.g. 4.8m (wider parallel end)
  endSpan: number;   // e.g. 1.0m (narrower parallel end)
  runLength: number; // e.g. 3.9m (perpendicular distance along which beams are laid)
  slantEdge?: number; // e.g. 5.1m (slanted exterior or railing edge)
}

export interface BeamScheduleItem {
  beamNumber: number;
  position: number;      // e.g. 0.00, 0.55, 1.10...
  clearSpan: number;     // e.g. 4.80, 4.26...
  bearingLength: number; // clearSpan + 0.20m (100mm bearing each end)
  mfgLength: number;     // rounded up to nearest 0.10m for precast manufacturing
}

export interface BayBlockItem {
  bayNumber: number;
  betweenBeams: string;  // e.g. "Beam 1 & 2"
  bayWidth: number;      // e.g. 0.55m
  averageSpan: number;   // e.g. 4.53m
  blocks: number;        // e.g. 23
}

export interface Room {
  id: string;
  name: string;
  length: number;
  width: number;
  shape?: RoomShape;
  trapezium?: TrapeziumData;
  // Optional: links room to a block/apartment grouping for shared-wall deduction
  blockId?: string;
  apartmentId?: string;
  // Optional: per-room hybrid overrides (when omitted, inherits project settings)
  beamType?: 'flat' | 'tbeam';
  singleBeamOnly?: boolean;
}

/**
 * Represents one apartment/unit within a building block.
 * Rooms are listed in the order they are arranged side-by-side.
 */
export interface ApartmentGroup {
  id: string;
  name: string;        // e.g. "Apt 1"
  roomIds: string[];   // ordered list of room IDs inside this apartment
}

/**
 * Represents one physically separate building block.
 * Apartments within the same block share party walls; blocks do NOT share walls.
 */
export interface BuildingBlock {
  id: string;
  name: string;              // e.g. "Block A"
  apartments: ApartmentGroup[];
}

export interface CalculationDefaults {
  blockLength: number;
  blockWidth: number;
  beamSpacing: number;
  beamSectionW: number;
  beamSectionH: number;
  toppingThickness: number;
  brcRollLength: number;
  brcRollWidth: number;
  concreteMixRatioCement: number;
  concreteMixRatioSand: number;
  concreteMixRatioBallast: number;
  wastagePercentage: number;
  wheelbarrowVolume: number;
  wheelbarrowsPerTonne: number;
  dryVolumeFactor: number;
  cementBulkDensity: number;
  sandBulkDensity: number;
  aggregateBulkDensity: number;
  cementBagWeight: number;
  profitBeamsPerRoom: number;
  blockCommissionRate: number;
  lintelHeight: number;
  lintelWidth: number;
  timber3x2Spacing: number;
  timber6x1PerimeterMultiplier: number;
  propSpacing: number;
  num_longitudinal: number;
  dia_longitudinal: number;
  dia_stirrup: number;
  stirrup_spacing: number;
  cover: number;
  hook_length: number;
  steel_wastage_pct: number;
  standard_bar_length: number;
  beamType?: 'flat' | 'tbeam';
  beamFlatRate?: number;
  beamTbeamRate?: number;
  blockFlatRate?: number;
  blockTbeamRate?: number;
  isPartnerMode?: boolean;
  partnerProfitPercentage?: number;
  partnerCompanyId?: string;
  singleBeamsOnly?: boolean;
  forceSingleBeams?: boolean;
  noDoubleOnBalconies?: boolean;
  profitMode?: 'legacy' | 'percentage';
  profitMarginPercentage?: number;
  flatProfitMarginPercentage?: number;
  tbeamProfitMarginPercentage?: number;
}

export interface RoomCalculation {
  length: number;
  width: number;
  shorter: number;
  longer: number;
  actualBeamCount: number;
  profitBeams: number;
  invoiceBeamCount: number;
  beamSpaces: number;
  blocksPerBeamRow: number;
  totalBlocks: number;
  individualBeamLength: number;
  actualTotalBeamLength: number;
  invoiceTotalBeamLength: number;
  profitBeamLength: number;
  beamProfitValue: number;
  actualMetresProfit: number;
  grossExtraMetresValue: number;
  extraMetresVat: number;
  netExtraMetresProfit: number;
  blockCommission: number;
  totalRoomProfit: number;
  isPartnerMode?: boolean;
  partnerBaseBeamLength?: number;
  partnerProfitMetres?: number;
  partnerProfitValue?: number;
  siLatechProfitBeamLength?: number;
  siLatechProfitValue?: number;
  profitMode?: 'legacy' | 'percentage';
  profitMarginPercentage?: number;
  layout: {
    gapAtEnd: number;
    needsExtraBeam: boolean;
    needsHalfBlock: boolean;
    beamSpacing: number;
    beamWidth: number;
    unitSpan: number;
    beamCount: number;
    blocksPerRow: number;
    startWithBlock?: boolean;
  };
  // Validation and Physical Layout fields
  physicalBeamCount: number;
  excessBeamCount: number;
  excessBlockCount: number;
  physicalEndGap: number;
  remainingVoidSpaceMm: number;
  structuralWarning?: string;
  // Trapezium / Non-rectangular support
  shape?: RoomShape;
  trapezium?: TrapeziumData;
  beamSchedule?: BeamScheduleItem[];
  bayBreakdown?: BayBlockItem[];
  area?: number;
  beamType?: 'flat' | 'tbeam';
  beamMultiplier?: number;
}

export interface ConcreteCalculation {
  area: number;
  wetVolume: number; 
  dryVolume: number;
  cementBags: number;
  sandTonnes: number;
  ballastTonnes: number;
  sandWheelbarrows: number; 
  ballastWheelbarrows: number;
}

export interface BrcCalculation {
  areaPerRoll: number;
  rollsNeeded: number;
  metresOfBRC: number;
}

export interface LintelCalculation {
    totalLintelLength: number;
    crossSectionalArea: number;
    wetVolume: number;
    dryVolume: number;
    cementVolume: number;
    sandVolume: number;
    ballastVolume: number;
    cementMassWastage: number;
    sandMassWastage: number;
    ballastMassWastage: number;
    cementBags: number;
    sandTonnes: number;
    ballastTonnes: number;
}

export interface TimberAndPropsCalculation {
  pieces3x2: number;
  lengthEach3x2: number;
  total3x2m: number;
  total3x2ft: number;
  perimeter: number;
  total6x1m: number;
  total6x1ft: number;
}

export interface AggregatedRoomGroup {
  sizeKey: string;
  shorter: number;
  longer: number;
  roomCount: number;
  beamsPerRoom: number;
  beamLengthEach: number;
  totalBeams: number;
  totalBeamLength: number;
  blocksPerRoom: number;
  totalBlocks: number;
}

export interface LintelSteelBarCalculation {
    diameter: number;
    unitWeight: number;
    linearMetersRequired: number;
    linearMetersWithWastage: number;
    massRequired: number;
    massWithWastage: number;
    barsToOrder: number;
    orderedLength: number;
    orderedMass: number;
    leftoverLength: number;
}

export interface LintelSteelCalculation {
    longitudinal: LintelSteelBarCalculation;
    stirrups: LintelSteelBarCalculation & {
        count: number;
        lengthEach: number;
    };
    totals: {
        lm_with_waste: number;
        kg_with_waste: number;
        ordered_kg: number;
        total_bars_ordered: number;
        total_leftover_length: number;
    };
}

const m = (mm: number) => mm / 1000;

export const FLAT_BEAM_WEIGHT_KG_PER_M = 18;
export const FLAT_BLOCK_WEIGHT_KG_PER_PC = 12;
export const TBEAM_WEIGHT_KG_PER_M = 30;
export const TBEAM_BLOCK_WEIGHT_KG_PER_PC = 16;

export function getBeamUnitWeightKg(beamType?: string): number {
  return beamType === 'tbeam' ? TBEAM_WEIGHT_KG_PER_M : FLAT_BEAM_WEIGHT_KG_PER_M;
}

export function getBlockUnitWeightKg(beamType?: string): number {
  return beamType === 'tbeam' ? TBEAM_BLOCK_WEIGHT_KG_PER_PC : FLAT_BLOCK_WEIGHT_KG_PER_PC;
}

export const DEFAULTS: CalculationDefaults = {
  blockLength: m(400),
  blockWidth: m(220),
  beamSpacing: 0.40,
  beamSectionW: 0.15,  // beam is 150mm wide
  beamSectionH: m(40),
  toppingThickness: 0.05,
  brcRollLength: 48,
  brcRollWidth: 2.4,
  concreteMixRatioCement: 1,
  concreteMixRatioSand: 2,
  concreteMixRatioBallast: 4,
  wastagePercentage: 10,
  dryVolumeFactor: 1.54,
  cementBulkDensity: 1440, 
  sandBulkDensity: 1600, 
  aggregateBulkDensity: 1500, 
  cementBagWeight: 50, 
  wheelbarrowVolume: 0.065, 
  wheelbarrowsPerTonne: 6,
  profitBeamsPerRoom: 0,
  blockCommissionRate: 5, 
  lintelHeight: 0.40,
  lintelWidth: 0.20,
  timber3x2Spacing: 0.6,
  timber6x1PerimeterMultiplier: 6,
  propSpacing: 0.6,
  num_longitudinal: 4,
  dia_longitudinal: 12,
  dia_stirrup: 8,
  stirrup_spacing: 0.20,
  cover: 0.03,
  hook_length: 0.10,
  steel_wastage_pct: 5,
  standard_bar_length: 12.0,
  beamType: 'flat',
  beamFlatRate: 520,
  beamTbeamRate: 1200,
  blockFlatRate: 85,
  blockTbeamRate: 100,
  singleBeamsOnly: false,
  forceSingleBeams: false,
  noDoubleOnBalconies: true,
  profitMode: 'percentage',
  profitMarginPercentage: 15,
  flatProfitMarginPercentage: 15,
  tbeamProfitMarginPercentage: 15,
};

export const NEW_PROJECT_DEFAULTS: CalculationDefaults = {
  ...DEFAULTS,
  profitMode: 'percentage',
  profitMarginPercentage: 15,
  flatProfitMarginPercentage: 15,
  tbeamProfitMarginPercentage: 15,
};

const ceil = (v: number) => Math.ceil(v);
const METERS_TO_FEET = 3.28084;

export function calcBilledBlocks(baseBlocks: number): number {
    const roundedBase = Math.ceil(baseBlocks);
    if (roundedBase <= 0) return 0;
    if (roundedBase < 500) {
        return roundedBase + 5;
    }
    const extraAllowance = Math.floor(roundedBase / 500) * 7;
    return roundedBase + extraAllowance;
}

/**
 * Calculates precast beam cutting schedules and block counts for non-rectangular / trapezium slabs.
 * Follows SI-LATECH's 550mm c/c standard spacing along the run length.
 */
export function calcTrapeziumSchedule(
  trap: TrapeziumData,
  unitSpan: number = 0.55,
  blockWidth: number = 0.20,
  bearingEachEnd: number = 0.10
): {
  beams: BeamScheduleItem[];
  bays: BayBlockItem[];
  actualTotalBeamLength: number;
  totalBlocks: number;
  area: number;
  averageSpan: number;
  effectiveBeamCount: number;
} {
  const { startSpan, endSpan, runLength } = trap;
  const beams: BeamScheduleItem[] = [];
  const bays: BayBlockItem[] = [];

  if (runLength <= 0 || (startSpan <= 0 && endSpan <= 0)) {
    return {
      beams: [],
      bays: [],
      actualTotalBeamLength: 0,
      totalBlocks: 0,
      area: 0,
      averageSpan: 0,
      effectiveBeamCount: 0,
    };
  }

  // Beam positions along the run length:
  // Starts at x = 0 (wider parallel side) and steps at standard unitSpan (0.55m).
  // If the last regular beam position is close to the end wall (< 0.09m gap), it sits at the wall.
  // Otherwise, place regular beams and add the final closure beam at the end wall.
  const positions: number[] = [];
  let currX = 0;
  while (currX < runLength - 0.09) {
    positions.push(Math.round(currX * 1000) / 1000);
    currX += unitSpan;
  }
  positions.push(Math.round(runLength * 1000) / 1000);

  let totalActualBeamLength = 0;
  let totalBlocks = 0;

  for (let i = 0; i < positions.length; i++) {
    const x = positions[i];
    const spanFraction = runLength > 0 ? x / runLength : 0;
    const clearSpan = Math.max(0.5, startSpan - (startSpan - endSpan) * spanFraction);
    const bearingLength = clearSpan + (2 * bearingEachEnd);
    const mfgLength = Math.ceil(bearingLength * 10) / 10;

    beams.push({
      beamNumber: i + 1,
      position: x,
      clearSpan: Math.round(clearSpan * 100) / 100,
      bearingLength: Math.round(bearingLength * 100) / 100,
      mfgLength,
    });
    totalActualBeamLength += bearingLength;
  }

  for (let i = 0; i < beams.length - 1; i++) {
    const b1 = beams[i];
    const b2 = beams[i + 1];
    const bayWidth = Math.round((b2.position - b1.position) * 1000) / 1000;
    const avgSpan = (b1.clearSpan + b2.clearSpan) / 2;
    // Standard SI-LATECH block width: 0.20m along span = 5 blocks per linear metre
    const blocksInBay = blockWidth > 0 ? avgSpan / blockWidth : avgSpan * 5;
    totalBlocks += blocksInBay;

    bays.push({
      bayNumber: i + 1,
      betweenBeams: `Beam ${b1.beamNumber} & ${b2.beamNumber}`,
      bayWidth,
      averageSpan: Math.round(avgSpan * 100) / 100,
      blocks: Math.round(blocksInBay),
    });
  }

  const area = ((startSpan + endSpan) / 2) * runLength;
  const averageSpan = (startSpan + endSpan) / 2;

  return {
    beams,
    bays,
    actualTotalBeamLength: Math.round(totalActualBeamLength * 100) / 100,
    totalBlocks: Math.ceil(totalBlocks),
    area: Math.round(area * 100) / 100,
    averageSpan: Math.round(averageSpan * 100) / 100,
    effectiveBeamCount: beams.length,
  };
}

export function calcRoomBlocksAndBeams(
  lengthMeters: number,
  widthMeters: number,
  opts: Partial<CalculationDefaults> = {},
  beamPricePerMeter: number = 545,
  roomName: string = '',
  optimizeExcess: boolean = true,
  trapeziumData?: TrapeziumData
): RoomCalculation {
  const C = { ...DEFAULTS, ...opts };
  const defaultPrice = C.beamType === 'tbeam' ? (C.beamTbeamRate || 1200) : (C.beamFlatRate || 545);
  const beamPrice = (typeof beamPricePerMeter === 'number' && beamPricePerMeter > 0) ? beamPricePerMeter : defaultPrice;

  // --- TRAPEZIUM ROOM HANDLING ---
  const activeTrapezium = trapeziumData && trapeziumData.runLength > 0 && (trapeziumData.startSpan > 0 || trapeziumData.endSpan > 0)
    ? trapeziumData
    : undefined;

  if (activeTrapezium) {
    const clearGap = C.beamSpacing || 0.40;
    const beamWidth = C.beamSectionW || 0.15;
    const unitSpan = clearGap + beamWidth; // 0.55m

    const trapResult = calcTrapeziumSchedule(activeTrapezium, unitSpan, C.blockWidth || 0.20, 0.10);
    const effectiveBeamCount = trapResult.effectiveBeamCount;
    const actualTotalBeamLength = trapResult.actualTotalBeamLength;
    const actualTotalBlocks = trapResult.totalBlocks;
    const individualBeamLength = Math.round((trapResult.averageSpan + 0.20) * 100) / 100;
    const blocksPerBeamRow = Math.round(individualBeamLength * 4);
    const calcArea = trapResult.area;

    // Strict percentage margin calculation (separate per product: Flat Beam vs T-Beam)
    const marginPct =
      (C.beamType === 'tbeam'
        ? C.tbeamProfitMarginPercentage
        : C.flatProfitMarginPercentage) ??
      C.profitMarginPercentage ??
      15;
    let invoiceBeamCount = effectiveBeamCount;
    let invoiceTotalBeamLength = actualTotalBeamLength;

    if (C.isPartnerMode) {
      const partnerMarginPct = C.partnerProfitPercentage !== undefined ? C.partnerProfitPercentage : marginPct;
      const partnerProfitMetres = actualTotalBeamLength * (partnerMarginPct / 100);
      invoiceTotalBeamLength = actualTotalBeamLength + partnerProfitMetres;
      invoiceBeamCount = individualBeamLength > 0 ? Math.ceil(invoiceTotalBeamLength / individualBeamLength) : effectiveBeamCount;
    } else {
      const profitMetres = actualTotalBeamLength * (marginPct / 100);
      invoiceTotalBeamLength = actualTotalBeamLength + profitMetres;
      invoiceBeamCount = individualBeamLength > 0 ? Math.ceil(invoiceTotalBeamLength / individualBeamLength) : effectiveBeamCount;
    }
    const profitBeams = Math.max(0, invoiceBeamCount - effectiveBeamCount);

    const profitBeamLength = invoiceTotalBeamLength - actualTotalBeamLength;
    const beamProfitValue = profitBeamLength * beamPrice;
    const blockCommission = actualTotalBlocks * C.blockCommissionRate;
    const totalRoomProfit = beamProfitValue + blockCommission;

    return {
      length: lengthMeters || Math.max(activeTrapezium.startSpan, activeTrapezium.endSpan),
      width: widthMeters || activeTrapezium.runLength,
      shorter: Math.min(activeTrapezium.runLength, (activeTrapezium.startSpan + activeTrapezium.endSpan) / 2),
      longer: Math.max(activeTrapezium.runLength, (activeTrapezium.startSpan + activeTrapezium.endSpan) / 2),
      actualBeamCount: effectiveBeamCount,
      profitBeams,
      invoiceBeamCount,
      beamSpaces: Math.max(0, effectiveBeamCount - 1),
      blocksPerBeamRow,
      totalBlocks: actualTotalBlocks,
      individualBeamLength,
      actualTotalBeamLength,
      invoiceTotalBeamLength: Math.round(invoiceTotalBeamLength * 100) / 100,
      profitBeamLength: Math.round(profitBeamLength * 100) / 100,
      beamProfitValue,
      actualMetresProfit: profitBeamLength,
      grossExtraMetresValue: beamProfitValue,
      extraMetresVat: beamProfitValue * 0.16,
      netExtraMetresProfit: beamProfitValue * 0.84,
      blockCommission,
      totalRoomProfit,
      area: calcArea,
      shape: 'trapezium',
      trapezium: activeTrapezium,
      beamSchedule: trapResult.beams,
      bayBreakdown: trapResult.bays,
      layout: {
        gapAtEnd: 0,
        needsExtraBeam: false,
        needsHalfBlock: false,
        beamSpacing: clearGap,
        beamWidth,
        unitSpan,
        beamCount: effectiveBeamCount,
        blocksPerRow: blocksPerBeamRow,
        startWithBlock: false,
      },
      physicalBeamCount: effectiveBeamCount,
      excessBeamCount: 0,
      excessBlockCount: 0,
      physicalEndGap: 0,
      remainingVoidSpaceMm: 0,
      beamType: C.beamType === 'tbeam' ? 'tbeam' : 'flat',
      beamMultiplier: 1,
    };
  }

  const area = lengthMeters * widthMeters;
  const shorter = Math.min(lengthMeters, widthMeters);
  const longer = Math.max(lengthMeters, widthMeters);

  // --- 1. GEOMETRIC PHYSICAL CALCULATION ---
  const isBalcony = roomName.toLowerCase().includes('balcony') || 
                    roomName.toLowerCase().includes('verandah') || 
                    roomName.toLowerCase().includes('velander') || 
                    roomName.toLowerCase().includes('veranda') || 
                    roomName.toLowerCase().includes('velanda') ||
                    roomName.toLowerCase().includes('baraza');

  let beamMultiplier = 1;
  const spanLengthForBeams = isBalcony ? longer : shorter;
  const isAreaMode = roomName.toLowerCase().includes('project area');

  if (C.beamType === 'tbeam' && !isAreaMode) {
    if (C.singleBeamsOnly || C.forceSingleBeams || (isBalcony && C.noDoubleOnBalconies !== false)) {
      beamMultiplier = 1;
    } else if (spanLengthForBeams <= 4.2) {
      beamMultiplier = 1;
    } else if (spanLengthForBeams <= 5.2) {
      beamMultiplier = 2;
    } else {
      beamMultiplier = 3;
    }
  }

  const clearGap = C.beamSpacing;        // clear face-to-face gap (0.40m)
  const beamWidth = C.beamSectionW;      // beam width (0.15m)
  const unitSpan = clearGap + (beamWidth * beamMultiplier); // Dynamic standard spacing unit

  let actualBeamGroupCount = 0;
  let actualBeamCount = 0;
  let endGap = 0;

  // Owner's beam count rule: divide span by 0.55 — add an extra beam if the
  // decimal remainder is 0.09 or above. Below 0.09 the last beam fits close enough
  // to the wall and no extra beam is needed.
  const countBeams = (span: number): number => {
    const raw = span / unitSpan;
    const roundedRaw = Math.round(raw * 1e6) / 1e6;
    const decimal = roundedRaw - Math.floor(roundedRaw);
    return decimal >= 0.09 ? Math.ceil(roundedRaw) : Math.floor(roundedRaw);
  };

  if (longer > 0) {
    if (isBalcony) {
      // Balcony / Verandah: Beams run parallel to the longer side, laid across the shorter side
      actualBeamGroupCount = countBeams(shorter);

      const lastBeamEnd = (actualBeamGroupCount - 1) * unitSpan + (beamWidth * beamMultiplier);
      endGap = Math.max(0, shorter - lastBeamEnd);
    } else {
      // Standard rooms: Beams run parallel to the shorter side, laid across the longer side
      actualBeamGroupCount = countBeams(longer);

      const lastBeamEnd = (actualBeamGroupCount - 1) * unitSpan + (beamWidth * beamMultiplier);
      endGap = Math.max(0, longer - lastBeamEnd);
    }
  }

  actualBeamGroupCount = Math.max(0, actualBeamGroupCount);
  actualBeamCount = actualBeamGroupCount * beamMultiplier;

  // --- Layout Validation and Physical Checks ---
  const spanLength = isBalcony ? shorter : longer;
  const physicalBeamGroupCount = spanLength > 0 ? Math.max(0, Math.floor(((spanLength - (beamWidth * beamMultiplier)) / unitSpan) + 1e-9) + 1) : 0;
  const physicalBeamCount = physicalBeamGroupCount * beamMultiplier;

  const excessBeamGroupCount = optimizeExcess ? 0 : Math.max(0, actualBeamGroupCount - physicalBeamGroupCount);
  const excessBeamCount = excessBeamGroupCount * beamMultiplier;

  const clearBeamLength = isBalcony ? longer : shorter;
  const individualBeamLength = clearBeamLength > 0 ? clearBeamLength + 0.20 : 0;
  // Owner's block formula: (actual cast beam metres × 4).
  const blocksPerBeamRow = individualBeamLength > 0 ? (individualBeamLength * 4) : 0;
  const excessBlockCount = optimizeExcess ? 0 : excessBeamGroupCount * blocksPerBeamRow;

  const lastPhysicalBeamEnd = physicalBeamGroupCount > 0 ? (physicalBeamGroupCount - 1) * unitSpan + (beamWidth * beamMultiplier) : 0;
  const physicalEndGap = spanLength > 0 ? Math.max(0, spanLength - lastPhysicalBeamEnd) : 0;

  let remainingVoidSpaceMm = 0;
  let structuralWarning = "";

  if (physicalEndGap >= 0.40) {
    remainingVoidSpaceMm = Math.round((physicalEndGap - 0.40) * 1000);
  } else if (physicalEndGap >= 0.20) {
    remainingVoidSpaceMm = Math.round((physicalEndGap - 0.20) * 1000);
  } else {
    remainingVoidSpaceMm = Math.round(physicalEndGap * 1000);
  }

  if (excessBeamCount > 0) {
    const overflow = (actualBeamGroupCount - 1) * unitSpan + (beamWidth * beamMultiplier) - spanLength;
    structuralWarning = `This room has ${excessBeamCount} excess beam(s) and ${excessBlockCount} excess block(s) that extend beyond the room boundary by ${(overflow * 1000).toFixed(0)}mm.`;
  }

  // Determine whether to use optimized physical counts or standard counts for calculations
  const effectiveBeamGroupCount = optimizeExcess ? physicalBeamGroupCount : actualBeamGroupCount;
  const effectiveBeamCount = effectiveBeamGroupCount * beamMultiplier;

  // Blocks are laid between the walls (clear span)
  // Number of block rows is effectively the number of beam groups
  const actualTotalBlocks = effectiveBeamGroupCount * blocksPerBeamRow;
  const actualTotalBeamLength = effectiveBeamCount * individualBeamLength;

  // --- 2. CONDITIONAL BILLING ---
  let invoiceTotalBeamLength: number;
  let invoiceBeamCount: number;
  
  let partnerBaseBeamLength = 0;
  let partnerProfitMetres = 0;
  let partnerProfitValue = 0;
  let siLatechProfitBeamLength = 0;
  let siLatechProfitValue = 0;

  // Detect if this is a "Partner Mode", "Quick Quote" (Meter Square) or a manual "Room"
  // Separate profit margin per product (Flat Precast Beam vs Prestressed T-Beam)
  const marginPct =
    (C.beamType === 'tbeam'
      ? C.tbeamProfitMarginPercentage
      : C.flatProfitMarginPercentage) ??
    C.profitMarginPercentage ??
    15;

  if (C.isPartnerMode) {
    // PARTNER MODE:
    const partnerMarginPct = C.partnerProfitPercentage !== undefined ? C.partnerProfitPercentage : marginPct;
    partnerProfitMetres = actualTotalBeamLength * (partnerMarginPct / 100);
    partnerProfitValue = partnerProfitMetres * beamPrice;

    siLatechProfitBeamLength = actualTotalBeamLength * (marginPct / 100);
    siLatechProfitValue = siLatechProfitBeamLength * beamPrice;

    invoiceTotalBeamLength = actualTotalBeamLength + partnerProfitMetres;
    invoiceBeamCount = individualBeamLength > 0 ? Math.ceil(invoiceTotalBeamLength / individualBeamLength) : effectiveBeamCount;
  } else if (isAreaMode) {
    // METRE SQUARE MODE (CALIBRATED WITH DYNAMIC PROFIT MARGIN):
    // Base physical beam density: ~1.95 m/m² (1 / 0.55m pitch plus 0.20m wall bearings)
    // Plus the dynamic profit margin percentage:
    const baseBeamsPerSqm = 1.95;
    invoiceTotalBeamLength = area * baseBeamsPerSqm * (1 + marginPct / 100);
    invoiceBeamCount = shorter > 0 ? ceil(invoiceTotalBeamLength / shorter) : 0;
  } else {
    // STANDARD ROOM MODE (STRICT PERCENTAGE MARGIN):
    // Pure percentage on top of actual beam metres:
    const profitMetres = actualTotalBeamLength * (marginPct / 100);
    invoiceTotalBeamLength = actualTotalBeamLength + profitMetres;
    invoiceBeamCount = individualBeamLength > 0 ? Math.ceil(invoiceTotalBeamLength / individualBeamLength) : effectiveBeamCount;
  }

  // Blocks: in area mode use calibrated 7.5 blocks/m²; in room mode use physical rows * blocksPerRow
  const totalBlocks = isAreaMode ? Math.round(area * 7.5) : actualTotalBlocks;

  // --- 3. PROFIT CALCULATION (STRICT PERCENTAGE MARGIN) ---
  const isTBeam = C.beamType === 'tbeam';
  const profitBeamLength = invoiceTotalBeamLength - actualTotalBeamLength;
  const grossExtraMetresValue = profitBeamLength * beamPrice;
  const extraMetresVat = grossExtraMetresValue * 0.16;
  const netExtraMetresProfit = grossExtraMetresValue * 0.84;
  const actualMetresProfit = 0;
  const blockCommission = totalBlocks * (isTBeam ? 5 : (C.blockCommissionRate ?? 5));
  const beamProfitValue = C.isPartnerMode ? partnerProfitValue : grossExtraMetresValue;
  const totalRoomProfit = C.isPartnerMode ? partnerProfitValue : (beamProfitValue + blockCommission);
  
  const startWithBlock = optimizeExcess && physicalEndGap >= 0.40;

  return {
    length: lengthMeters,
    width: widthMeters,
    shorter,
    longer,
    individualBeamLength,
    actualBeamCount: effectiveBeamCount, // Report optimized count if optimized
    profitBeams: invoiceBeamCount - effectiveBeamCount,
    invoiceBeamCount,
    beamSpaces: effectiveBeamCount > 0 ? effectiveBeamCount - 1 : 0,
    blocksPerBeamRow,
    totalBlocks,
    actualTotalBeamLength,
    invoiceTotalBeamLength,
    profitBeamLength,
    beamProfitValue,
    actualMetresProfit,
    grossExtraMetresValue,
    extraMetresVat,
    netExtraMetresProfit,
    blockCommission,
    totalRoomProfit,
    isPartnerMode: C.isPartnerMode,
    partnerBaseBeamLength,
    partnerProfitMetres,
    partnerProfitValue,
    siLatechProfitBeamLength,
    siLatechProfitValue,
    profitMode: C.profitMode,
    profitMarginPercentage: marginPct,
    layout: {
      gapAtEnd: startWithBlock
        ? Math.max(0, spanLength - (0.40 + (effectiveBeamGroupCount - 1) * unitSpan + (beamWidth * beamMultiplier)))
        : (optimizeExcess ? physicalEndGap : endGap),
      needsExtraBeam: startWithBlock
        ? Math.max(0, spanLength - (0.40 + (effectiveBeamGroupCount - 1) * unitSpan + (beamWidth * beamMultiplier))) > clearGap
        : (optimizeExcess ? physicalEndGap : endGap) > clearGap,
      needsHalfBlock: startWithBlock
        ? Math.max(0, spanLength - (0.40 + (effectiveBeamGroupCount - 1) * unitSpan + (beamWidth * beamMultiplier))) > 0 && Math.max(0, spanLength - (0.40 + (effectiveBeamGroupCount - 1) * unitSpan + (beamWidth * beamMultiplier))) <= clearGap
        : (optimizeExcess ? physicalEndGap : endGap) > 0 && (optimizeExcess ? physicalEndGap : endGap) <= clearGap,
      beamSpacing: clearGap,
      beamWidth: beamWidth * beamMultiplier,
      unitSpan: unitSpan,
      beamCount: effectiveBeamCount,
      blocksPerRow: blocksPerBeamRow,
      startWithBlock: startWithBlock
    },
    physicalBeamCount,
    excessBeamCount,
    excessBlockCount,
    physicalEndGap,
    remainingVoidSpaceMm,
    structuralWarning,
    beamType: C.beamType === 'tbeam' ? 'tbeam' : 'flat',
    beamMultiplier
  };
}

export function calcConcrete(
  roomCalc: RoomCalculation,
  opts: Partial<CalculationDefaults> = {}
): ConcreteCalculation {
  const C = { ...DEFAULTS, ...opts };
  const area = roomCalc.area ?? (roomCalc.length * roomCalc.width);

  const beamRibVolume = roomCalc.actualTotalBeamLength * C.beamSectionW * C.beamSectionH;
  const toppingVolume = area * C.toppingThickness;
  const V_wet = beamRibVolume + toppingVolume;

  const totalParts = C.concreteMixRatioCement + C.concreteMixRatioSand + C.concreteMixRatioBallast;
  const V_dry = V_wet * C.dryVolumeFactor;
  const wastage_factor = 1 + (C.wastagePercentage / 100);

  if (totalParts === 0) {
    return { area, wetVolume: V_wet, dryVolume: 0, cementBags: 0, sandTonnes: 0, ballastTonnes: 0, sandWheelbarrows: 0, ballastWheelbarrows: 0 };
  }

  const V_cement = (C.concreteMixRatioCement / totalParts) * V_dry;
  const V_sand = (C.concreteMixRatioSand / totalParts) * V_dry;
  const V_agg = (C.concreteMixRatioBallast / totalParts) * V_dry;
  
  const m_cement_w = V_cement * C.cementBulkDensity * wastage_factor;
  const m_sand_w = V_sand * C.sandBulkDensity * wastage_factor;
  const m_agg_w = V_agg * C.aggregateBulkDensity * wastage_factor;

  const bags = C.cementBagWeight > 0 ? ceil(m_cement_w / C.cementBagWeight) : 0;
  const sand_t = m_sand_w / 1000;
  const agg_t = m_agg_w / 1000;

  return { 
    area, wetVolume: V_wet, dryVolume: V_dry, cementBags: bags, sandTonnes: sand_t, ballastTonnes: agg_t,
    sandWheelbarrows: ceil(sand_t * C.wheelbarrowsPerTonne),
    ballastWheelbarrows: ceil(agg_t * C.wheelbarrowsPerTonne)
  };
}

export function calcLintelConcrete(
    totalLintelLength: number,
    opts: Partial<CalculationDefaults> = {}
): LintelCalculation {
    const C = { ...DEFAULTS, ...opts };
    const wetVolume = totalLintelLength * C.lintelHeight * C.lintelWidth;
    const dryVolume = wetVolume * C.dryVolumeFactor;
    const totalParts = C.concreteMixRatioCement + C.concreteMixRatioSand + C.concreteMixRatioBallast;
    const wastageFactor = 1 + (C.wastagePercentage / 100);

    const cementVolume = totalParts > 0 ? (C.concreteMixRatioCement / totalParts) * dryVolume : 0;
    const sandVolume = totalParts > 0 ? (C.concreteMixRatioSand / totalParts) * dryVolume : 0;
    const ballastVolume = totalParts > 0 ? (C.concreteMixRatioBallast / totalParts) * dryVolume : 0;

    const cementMassWastage = cementVolume * C.cementBulkDensity * wastageFactor;
    const sandMassWastage = sandVolume * C.sandBulkDensity * wastageFactor;
    const ballastMassWastage = ballastVolume * C.aggregateBulkDensity * wastageFactor;

    return {
        totalLintelLength, crossSectionalArea: C.lintelHeight * C.lintelWidth, wetVolume, dryVolume,
        cementVolume, sandVolume, ballastVolume,
        cementMassWastage, sandMassWastage, ballastMassWastage,
        cementBags: C.cementBagWeight > 0 ? ceil(cementMassWastage / C.cementBagWeight) : 0,
        sandTonnes: sandMassWastage / 1000,
        ballastTonnes: ballastMassWastage / 1000
    };
}

export function calcBRC(totalArea: number, opts: Partial<CalculationDefaults> = {}): BrcCalculation {
  const C = { ...DEFAULTS, ...opts };
  const areaPerRoll = C.brcRollWidth * C.brcRollLength;
  const rollsNeeded = areaPerRoll > 0 ? ceil(totalArea / areaPerRoll) : 0;
  return { areaPerRoll, rollsNeeded, metresOfBRC: rollsNeeded * C.brcRollLength };
}

export function calcTimberAndProps(room: Room, opts: Partial<CalculationDefaults> = {}): TimberAndPropsCalculation {
  const C = { ...DEFAULTS, ...opts };
  const roomPerimeter = room.trapezium
    ? (room.trapezium.startSpan + room.trapezium.endSpan + room.trapezium.runLength + (room.trapezium.slantEdge || Math.sqrt(Math.pow(room.trapezium.runLength, 2) + Math.pow(Math.abs(room.trapezium.startSpan - room.trapezium.endSpan), 2))))
    : 2 * (room.length + room.width);

  // Precast T-Beams are fully self-supporting: NO formwork, timber shuttering, or props needed!
  if (C.beamType === 'tbeam') {
    return {
      pieces3x2: 0,
      lengthEach3x2: 0,
      total3x2m: 0,
      total3x2ft: 0,
      perimeter: Math.round(roomPerimeter * 100) / 100,
      total6x1m: 0,
      total6x1ft: 0,
    };
  }
  const shorter = Math.min(room.length, room.width);
  const longer = Math.max(room.length, room.width);
  const pieces3x2 = C.timber3x2Spacing > 0 ? ceil(shorter / C.timber3x2Spacing) + 1 : 0;
  const total3x2m = pieces3x2 * longer;
  const total6x1m = roomPerimeter * C.timber6x1PerimeterMultiplier;
  return { pieces3x2, lengthEach3x2: longer, total3x2m, total3x2ft: total3x2m * METERS_TO_FEET, perimeter: Math.round(roomPerimeter * 100) / 100, total6x1m, total6x1ft: total6x1m * METERS_TO_FEET };
}

const calcUnitWeight = (diameter: number) => 0.006165 * Math.pow(diameter, 2);

export function calcLintelSteel(totalLintelLength: number, opts: Partial<CalculationDefaults> = {}): LintelSteelCalculation {
  const C = { ...DEFAULTS, ...opts };
  const wastageFactor = 1 + C.steel_wastage_pct / 100;
  
  const w_long = calcUnitWeight(C.dia_longitudinal);
  const lm_long_w = totalLintelLength * C.num_longitudinal * wastageFactor;
  const n_bars_long = C.standard_bar_length > 0 ? ceil(lm_long_w / C.standard_bar_length) : 0;

  const w_stirrup = calcUnitWeight(C.dia_stirrup);
  const stirrups_count = C.stirrup_spacing > 0 ? ceil(totalLintelLength / C.stirrup_spacing) : 0;
  const stirrup_perim = 2 * ((C.lintelWidth - 2 * C.cover) + (C.lintelHeight - 2 * C.cover));
  const lm_stirrup_w = stirrups_count * (stirrup_perim + 2 * C.hook_length) * wastageFactor;
  const n_bars_stirrup = C.standard_bar_length > 0 ? ceil(lm_stirrup_w / C.standard_bar_length) : 0;

  return {
      longitudinal: { diameter: C.dia_longitudinal, unitWeight: w_long, linearMetersRequired: totalLintelLength * C.num_longitudinal, linearMetersWithWastage: lm_long_w, massRequired: totalLintelLength * C.num_longitudinal * w_long, massWithWastage: lm_long_w * w_long, barsToOrder: n_bars_long, orderedLength: n_bars_long * C.standard_bar_length, orderedMass: n_bars_long * C.standard_bar_length * w_long, leftoverLength: (n_bars_long * C.standard_bar_length) - lm_long_w },
      stirrups: { diameter: C.dia_stirrup, count: stirrups_count, lengthEach: stirrup_perim + 2 * C.hook_length, unitWeight: w_stirrup, linearMetersRequired: stirrups_count * (stirrup_perim + 2 * C.hook_length), linearMetersWithWastage: lm_stirrup_w, massRequired: stirrups_count * (stirrup_perim + 2 * C.hook_length) * w_stirrup, massWithWastage: lm_stirrup_w * w_stirrup, barsToOrder: n_bars_stirrup, orderedLength: n_bars_stirrup * C.standard_bar_length, orderedMass: n_bars_stirrup * C.standard_bar_length * w_stirrup, leftoverLength: (n_bars_stirrup * C.standard_bar_length) - lm_stirrup_w },
      totals: { lm_with_waste: lm_long_w + lm_stirrup_w, kg_with_waste: (lm_long_w * w_long) + (lm_stirrup_w * w_stirrup), ordered_kg: (n_bars_long * C.standard_bar_length * w_long) + (n_bars_stirrup * C.standard_bar_length * w_stirrup), total_bars_ordered: n_bars_long + n_bars_stirrup, total_leftover_length: (n_bars_long * C.standard_bar_length - lm_long_w) + (n_bars_stirrup * C.standard_bar_length - lm_stirrup_w) }
  };
}

export function getAggregatedRoomBreakdown(rooms: Room[], settings: CalculationDefaults, optimizeExcess: boolean = true): AggregatedRoomGroup[] {
  const roomGroups = new Map<string, { rooms: Room[], calcs: RoomCalculation }>();
  const beamPrice = settings.beamType === 'tbeam' ? (settings.beamTbeamRate || 1200) : (settings.beamFlatRate || 545);
  rooms.forEach(room => {
      const calcs = calcRoomBlocksAndBeams(room.length, room.width, settings, beamPrice, room.name, optimizeExcess, room.trapezium);
      const sizeKey = room.trapezium
        ? `trap_${room.trapezium.startSpan}x${room.trapezium.endSpan}_run${room.trapezium.runLength}`
        : `${calcs.shorter.toFixed(2)}x${calcs.longer.toFixed(2)}`;
      if (!roomGroups.has(sizeKey)) roomGroups.set(sizeKey, { rooms: [], calcs });
      roomGroups.get(sizeKey)!.rooms.push(room);
  });
  return Array.from(roomGroups.entries()).map(([sizeKey, group]) => ({
      sizeKey, shorter: group.calcs.shorter, longer: group.calcs.longer, roomCount: group.rooms.length,
      beamsPerRoom: group.calcs.actualBeamCount, beamLengthEach: group.calcs.individualBeamLength, totalBeams: group.calcs.actualBeamCount * group.rooms.length, totalBeamLength: group.calcs.actualBeamCount * group.rooms.length * group.calcs.individualBeamLength,
      blocksPerRoom: group.calcs.totalBlocks, totalBlocks: group.calcs.totalBlocks * group.rooms.length
  })).sort((a, b) => (b.shorter * b.longer) - (a.shorter * a.longer));
}

/**
 * Calculates the total shared-wall lintel length to deduct across all blocks.
 *
 * Rules:
 *  - Internal walls (between adjacent rooms within one apartment): always deducted.
 *  - Party walls (between adjacent apartments within the same block): deducted.
 *  - Walls between different blocks: NOT deducted (physically separate buildings).
 *
 * @returns Total metres of lintel to subtract from the naive perimeter sum.
 */
export function calcSharedWallDeduction(
  rooms: Room[],
  buildingBlocks: BuildingBlock[]
): number {
  const roomMap = new Map<string, Room>(rooms.map(r => [r.id, r]));
  let totalDeduction = 0;

  for (const block of buildingBlocks) {
    for (let ai = 0; ai < block.apartments.length; ai++) {
      const apt = block.apartments[ai];

      // 1. Internal walls within this apartment
      for (let ri = 0; ri < apt.roomIds.length - 1; ri++) {
        const rA = roomMap.get(apt.roomIds[ri]);
        const rB = roomMap.get(apt.roomIds[ri + 1]);
        if (rA && rB) {
          // Shared wall = the smaller of the two widths (the wall running perpendicular to the row)
          totalDeduction += Math.min(rA.width, rB.width);
        }
      }

      // 2. Party wall between this apartment and the next one in the same block
      if (ai < block.apartments.length - 1) {
        const nextApt = block.apartments[ai + 1];
        const lastRoomOfApt = roomMap.get(apt.roomIds[apt.roomIds.length - 1]);
        const firstRoomOfNext = roomMap.get(nextApt.roomIds[0]);
        if (lastRoomOfApt && firstRoomOfNext) {
          totalDeduction += Math.min(lastRoomOfApt.width, firstRoomOfNext.width);
        }
      }
    }
  }

  return totalDeduction;
}

export function calculateProjectTotals(
  rooms: Room[],
  settings: CalculationDefaults,
  lintelLength: number = 0,
  optimizeExcess: boolean = true,
  buildingBlocks: BuildingBlock[] = []
): any {
  const initialTotals = {
    totalArea: 0,
    totalBlocks: 0,
    totalActualBeamLength: 0,
    totalInvoiceBeamLength: 0,
    totalProfitBeamLength: 0,
    totalBeamProfitValue: 0,
    totalActualMetresProfit: 0,
    totalGrossExtraMetresValue: 0,
    totalExtraMetresVat: 0,
    totalNetExtraMetresProfit: 0,
    totalBlockCommission: 0,
    totalProjectProfit: 0,
    totalPartnerBaseBeamLength: 0,
    totalPartnerProfitMetres: 0,
    totalPartnerProfitValue: 0,
    totalSiLatechProfitBeamLength: 0,
    totalSiLatechProfitValue: 0,
    isPartnerMode: !!settings.isPartnerMode,
    partnerProfitPercentage: settings.partnerProfitPercentage ?? 15,
    profitMode: 'percentage',
    profitMarginPercentage: settings.profitMarginPercentage ?? 15,
    totalConcreteVolume: 0,
    totalCementBags: 0,
    totalSandTonnes: 0,
    totalBallastTonnes: 0,
    wastagePercentage: settings.wastagePercentage || 0,
    beamType: settings.beamType || 'flat',
    timber: {
      total3x2pieces: 0,
      total3x2m: 0,
      total3x2ft: 0,
      total6x1m: 0,
      total6x1ft: 0,
      totalProps: 0,
    }
  };

  const flatRate = settings.beamFlatRate || 520;
  const tbeamRate = settings.beamTbeamRate || 1200;
  const flatBlockRate = settings.blockFlatRate || 85;
  const tbeamBlockRate = settings.blockTbeamRate || 100;

  const perRoomCalculations = rooms.map((r) => {
    const roomBeamType: 'flat' | 'tbeam' = r.beamType || settings.beamType || 'flat';
    const roomSettings: CalculationDefaults = {
      ...DEFAULTS,
      ...settings,
      beamType: roomBeamType,
      singleBeamsOnly: !!(r.singleBeamOnly || settings.singleBeamsOnly || settings.forceSingleBeams),
      noDoubleOnBalconies: settings.noDoubleOnBalconies !== false,
    };
    const roomBeamPrice = roomBeamType === 'tbeam' ? tbeamRate : flatRate;
    const roomCalcs = calcRoomBlocksAndBeams(r.length, r.width, roomSettings, roomBeamPrice, r.name, optimizeExcess, r.trapezium);
    const concreteCalcs = calcConcrete(roomCalcs, roomSettings);
    const brcCalcs = calcBRC(concreteCalcs.area, roomSettings);
    const timberCalcs = calcTimberAndProps(r, roomSettings);
    return { room: r, roomBeamType, roomCalcs, concreteCalcs, brcCalcs, timberCalcs };
  });

  const rawLintelLength = lintelLength > 0 ? lintelLength : rooms.reduce((sum, room) => {
      const perim = room.trapezium
        ? (room.trapezium.startSpan + room.trapezium.endSpan + room.trapezium.runLength + (room.trapezium.slantEdge || Math.sqrt(Math.pow(room.trapezium.runLength, 2) + Math.pow(Math.abs(room.trapezium.startSpan - room.trapezium.endSpan), 2))))
        : 2 * (room.length + room.width);
      return sum + perim;
  }, 0);

  // Deduct shared/party walls when building blocks are defined
  const sharedWallDeduction = buildingBlocks.length > 0
    ? calcSharedWallDeduction(rooms, buildingBlocks)
    : 0;
  const totalLintelLength = Math.max(0, rawLintelLength - sharedWallDeduction);

  const tbeamBucket = {
    roomCount: 0,
    area: 0,
    actualBeamLength: 0,
    invoiceBeamLength: 0,
    baseBlocksRaw: 0,
    billedBlocks: 0,
    beamProfitGross: 0,
    beamProfitNet: 0,
    blockCommission: 0,
    beamsCost: 0,
    blocksCost: 0,
    tonnage: 0,
  };
  const flatBucket = {
    roomCount: 0,
    area: 0,
    actualBeamLength: 0,
    invoiceBeamLength: 0,
    baseBlocksRaw: 0,
    billedBlocks: 0,
    beamProfitGross: 0,
    beamProfitNet: 0,
    blockCommission: 0,
    beamsCost: 0,
    blocksCost: 0,
    tonnage: 0,
  };

  const aggregated = perRoomCalculations.reduce((acc, p) => {
    acc.totalArea += p.concreteCalcs.area;
    acc.totalBlocks += p.roomCalcs.totalBlocks;
    acc.totalActualBeamLength += p.roomCalcs.actualTotalBeamLength;
    acc.totalInvoiceBeamLength += p.roomCalcs.invoiceTotalBeamLength;
    acc.totalConcreteVolume += p.concreteCalcs.wetVolume;
    acc.totalCementBags += p.concreteCalcs.cementBags;
    acc.totalSandTonnes += p.concreteCalcs.sandTonnes;
    acc.totalBallastTonnes += p.concreteCalcs.ballastTonnes;
    
    acc.totalBeamProfitValue += p.roomCalcs.beamProfitValue;
    acc.totalActualMetresProfit += p.roomCalcs.actualMetresProfit;
    acc.totalGrossExtraMetresValue += p.roomCalcs.grossExtraMetresValue;
    acc.totalExtraMetresVat += p.roomCalcs.extraMetresVat;
    acc.totalNetExtraMetresProfit += p.roomCalcs.netExtraMetresProfit;
    acc.totalBlockCommission += p.roomCalcs.blockCommission;
    acc.totalProjectProfit += p.roomCalcs.totalRoomProfit;

    const bucket = p.roomBeamType === 'tbeam' ? tbeamBucket : flatBucket;
    bucket.roomCount += 1;
    bucket.area += p.concreteCalcs.area;
    bucket.actualBeamLength += p.roomCalcs.actualTotalBeamLength;
    bucket.invoiceBeamLength += p.roomCalcs.invoiceTotalBeamLength;
    bucket.baseBlocksRaw += p.roomCalcs.totalBlocks;
    bucket.beamProfitGross += p.roomCalcs.grossExtraMetresValue;
    bucket.beamProfitNet += p.roomCalcs.netExtraMetresProfit;

    if (p.roomCalcs.isPartnerMode) {
      acc.totalPartnerBaseBeamLength += (p.roomCalcs.partnerBaseBeamLength || 0);
      acc.totalPartnerProfitMetres += (p.roomCalcs.partnerProfitMetres || 0);
      acc.totalPartnerProfitValue += (p.roomCalcs.partnerProfitValue || 0);
      acc.totalSiLatechProfitBeamLength += (p.roomCalcs.siLatechProfitBeamLength || 0);
      acc.totalSiLatechProfitValue += (p.roomCalcs.siLatechProfitValue || 0);
    }

    acc.timber.total3x2pieces += p.timberCalcs.pieces3x2;
    acc.timber.total3x2m += p.timberCalcs.total3x2m;
    acc.timber.total3x2ft += p.timberCalcs.total3x2ft;
    acc.timber.total6x1m += p.timberCalcs.total6x1m;
    acc.timber.total6x1ft += p.timberCalcs.total6x1ft;
    
    return acc;
  }, initialTotals);

  const isHybrid = tbeamBucket.roomCount > 0 && flatBucket.roomCount > 0;

  tbeamBucket.billedBlocks = tbeamBucket.baseBlocksRaw > 0 ? calcBilledBlocks(tbeamBucket.baseBlocksRaw) : 0;
  flatBucket.billedBlocks = flatBucket.baseBlocksRaw > 0 ? calcBilledBlocks(flatBucket.baseBlocksRaw) : 0;
  tbeamBucket.blockCommission = tbeamBucket.billedBlocks * (settings.blockCommissionRate ?? 5);
  flatBucket.blockCommission = flatBucket.billedBlocks * (settings.blockCommissionRate ?? 5);
  tbeamBucket.beamsCost = tbeamBucket.invoiceBeamLength * tbeamRate;
  tbeamBucket.blocksCost = tbeamBucket.billedBlocks * tbeamBlockRate;
  flatBucket.beamsCost = flatBucket.invoiceBeamLength * flatRate;
  flatBucket.blocksCost = flatBucket.billedBlocks * flatBlockRate;
  tbeamBucket.tonnage =
    (tbeamBucket.invoiceBeamLength * TBEAM_WEIGHT_KG_PER_M +
      tbeamBucket.billedBlocks * TBEAM_BLOCK_WEIGHT_KG_PER_PC) /
    1000;
  flatBucket.tonnage =
    (flatBucket.invoiceBeamLength * FLAT_BEAM_WEIGHT_KG_PER_M +
      flatBucket.billedBlocks * FLAT_BLOCK_WEIGHT_KG_PER_PC) /
    1000;

  aggregated.totalProfitBeamLength = aggregated.totalInvoiceBeamLength - aggregated.totalActualBeamLength;

  // Support props only apply to flat-beam rooms (timber3x2m is already 0 for tbeam rooms)
  if (aggregated.timber.total3x2m <= 0) {
    aggregated.timber.totalProps = 0;
  } else if (settings.propSpacing > 0) {
    aggregated.timber.totalProps = Math.ceil(aggregated.timber.total3x2m / settings.propSpacing);
  }

  const brc = calcBRC(aggregated.totalArea, settings);
  const lintel = calcLintelConcrete(totalLintelLength, settings);
  const lintelSteel = calcLintelSteel(totalLintelLength, settings);
  aggregated.totalCementBags = Math.ceil(aggregated.totalCementBags);
  aggregated.totalBlocks = isHybrid
    ? (tbeamBucket.billedBlocks + flatBucket.billedBlocks)
    : calcBilledBlocks(aggregated.totalBlocks);

  // Align block commission and total project profit with billed blocks
  const blockCommRate = settings.blockCommissionRate ?? 5;
  aggregated.totalBlockCommission = aggregated.totalBlocks * blockCommRate;
  if (!settings.isPartnerMode) {
    aggregated.totalProjectProfit = aggregated.totalBeamProfitValue + aggregated.totalBlockCommission;
  }

  const effectiveBeamType = isHybrid
    ? 'hybrid'
    : tbeamBucket.roomCount > 0
      ? 'tbeam'
      : (settings.beamType || 'flat');
  const beamsTonnage = isHybrid
    ? (tbeamBucket.invoiceBeamLength * TBEAM_WEIGHT_KG_PER_M +
        flatBucket.invoiceBeamLength * FLAT_BEAM_WEIGHT_KG_PER_M) /
      1000
    : (aggregated.totalInvoiceBeamLength * getBeamUnitWeightKg(effectiveBeamType)) / 1000;
  const blocksTonnage = isHybrid
    ? (tbeamBucket.billedBlocks * TBEAM_BLOCK_WEIGHT_KG_PER_PC +
        flatBucket.billedBlocks * FLAT_BLOCK_WEIGHT_KG_PER_PC) /
      1000
    : (aggregated.totalBlocks * getBlockUnitWeightKg(effectiveBeamType)) / 1000;
  const totalTonnage = beamsTonnage + blocksTonnage;

  return {
    ...aggregated,
    beamType: effectiveBeamType,
    isHybrid,
    beamsTonnage,
    blocksTonnage,
    totalTonnage,
    hybridBreakdown: {
      isHybrid,
      tbeam: tbeamBucket,
      flat: flatBucket,
      beamsTonnage,
      blocksTonnage,
      totalTonnage,
      precastGrandTotal: tbeamBucket.beamsCost + tbeamBucket.blocksCost + flatBucket.beamsCost + flatBucket.blocksCost,
    },
    perRoomCalculations,
    brc,
    rawLintelLength,
    sharedWallDeduction,
    totalLintelLength,
    lintel,
    lintelSteel,
  };
}

/**
 * Subdivides a total floor area (m²) into realistic structural bays/panels
 * where neither dimension exceeds maxSpan (default 4.0m).
 *
 * In precast beam and block floor systems:
 * 1. Precast Flat Beams have an effective safe span limit of <= 4.0m.
 * 2. T-Beams operate with a single beam multiplier (multiplier = 1) for spans <= 4.2m.
 * 3. Precast beams span between intermediate load-bearing walls or RC ring beams.
 *
 * By subdividing a lump-sum area into realistic structural bays of <= 4.0m,
 * the calculator produces physically sound bills of quantities, props, timber,
 * and reliable quotes for both Flat Beams and T-Beams.
 */
export function subdivideAreaToRooms(
  totalArea: number,
  maxSpan: number = 4.0,
  preferredSpan: number = 3.8
): Room[] {
  if (!totalArea || totalArea <= 0) return [];

  const safeMaxSpan = Math.min(4.0, Math.max(2.0, maxSpan));
  const maxBayArea = safeMaxSpan * safeMaxSpan; // e.g., 4.0 * 4.0 = 16 m²
  const numBays = Math.max(1, Math.ceil(totalArea / maxBayArea));
  const avgBayArea = totalArea / numBays;

  const rooms: Room[] = [];

  for (let i = 0; i < numBays; i++) {
    // Determine the beam span side (shorter side or chosen modular span)
    // Target a balanced span that stays strictly <= safeMaxSpan
    const targetSpan = Math.min(safeMaxSpan, Math.min(preferredSpan, Number(Math.sqrt(avgBayArea).toFixed(2))));
    const span1 = Math.max(2.0, Math.min(safeMaxSpan, targetSpan));
    const span2 = Math.min(safeMaxSpan, Number((avgBayArea / span1).toFixed(2)));
    
    // Recalculate first side to preserve accurate area while strictly respecting safeMaxSpan
    const adjustedSpan1 = Math.min(safeMaxSpan, Number((avgBayArea / Math.max(0.5, span2)).toFixed(2)));

    const length = Math.max(span2, adjustedSpan1);
    const width = Math.min(span2, adjustedSpan1);

    rooms.push({
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `bay-${i + 1}-${Date.now()}`,
      name: `Bay ${i + 1} (${length.toFixed(1)}m × ${width.toFixed(1)}m)`,
      length: Number(length.toFixed(2)),
      width: Number(width.toFixed(2)),
    });
  }

  return rooms;
}

