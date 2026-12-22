'use client';

import React, { useState } from 'react';
import type { RoomCalculation } from '@/lib/calculator';

interface RoomLayoutVisualizerProps {
  calc: RoomCalculation;
  roomName: string;
  showInternal?: boolean;
}

interface Pt {
  x: number;
  y: number;
}

/** Projects a 3D world coordinate (x, y, z) into 2D isometric coordinates. */
function isoProject(x: number, y: number, z: number, cosA = 0.866, sinA = 0.45): Pt {
  return {
    x: (x - y) * cosA,
    y: (x + y) * sinA - z,
  };
}

function ptsToStr(pts: Pt[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

interface IsoBoxProps {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z0: number;
  z1: number;
  topFill: string;
  leftFill: string;
  rightFill: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  showCoreLines?: boolean;
  coreAxis?: 'x' | 'y';
}

function IsoBox({
  x0,
  y0,
  x1,
  y1,
  z0,
  z1,
  topFill,
  leftFill,
  rightFill,
  stroke = '#0f172a',
  strokeWidth = 0.55,
  opacity = 1,
  showCoreLines = false,
  coreAxis = 'x',
}: IsoBoxProps) {
  const t00 = isoProject(x0, y0, z1);
  const t10 = isoProject(x1, y0, z1);
  const t11 = isoProject(x1, y1, z1);
  const t01 = isoProject(x0, y1, z1);

  const b10 = isoProject(x1, y0, z0);
  const b11 = isoProject(x1, y1, z0);
  const b01 = isoProject(x0, y1, z0);

  return (
    <g opacity={opacity}>
      {/* Left-front face (y = y1) */}
      <polygon
        points={ptsToStr([t01, t11, b11, b01])}
        fill={leftFill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      {/* Right-front face (x = x1) */}
      <polygon
        points={ptsToStr([t10, t11, b11, b10])}
        fill={rightFill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      {/* Top face (z = z1) */}
      <polygon
        points={ptsToStr([t00, t10, t11, t01])}
        fill={topFill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      {/* Subtle precast block core groove accent on top face */}
      {showCoreLines && (
        <line
          x1={
            coreAxis === 'x'
              ? isoProject((x0 + x1) / 2, y0 + (y1 - y0) * 0.18, z1).x
              : isoProject(x0 + (x1 - x0) * 0.18, (y0 + y1) / 2, z1).x
          }
          y1={
            coreAxis === 'x'
              ? isoProject((x0 + x1) / 2, y0 + (y1 - y0) * 0.18, z1).y
              : isoProject(x0 + (x1 - x0) * 0.18, (y0 + y1) / 2, z1).y
          }
          x2={
            coreAxis === 'x'
              ? isoProject((x0 + x1) / 2, y1 - (y1 - y0) * 0.18, z1).x
              : isoProject(x1 - (x1 - x0) * 0.18, (y0 + y1) / 2, z1).x
          }
          y2={
            coreAxis === 'x'
              ? isoProject((x0 + x1) / 2, y1 - (y1 - y0) * 0.18, z1).y
              : isoProject(x1 - (x1 - x0) * 0.18, (y0 + y1) / 2, z1).y
          }
          stroke="#92400e"
          strokeOpacity="0.28"
          strokeWidth="0.6"
        />
      )}
    </g>
  );
}

export function RoomLayoutVisualizer({ calc, roomName }: RoomLayoutVisualizerProps) {
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const { length, width, shorter, longer, layout } = calc;

  const isBalcony =
    roomName.toLowerCase().includes('balcony') ||
    roomName.toLowerCase().includes('verandah') ||
    roomName.toLowerCase().includes('velander') ||
    roomName.toLowerCase().includes('veranda') ||
    roomName.toLowerCase().includes('velanda');

  const beamsParallelToLength = isBalcony ? length >= width : length <= width;
  const clearBeamLength = isBalcony ? longer : shorter;
  const physicalBeamLength =
    calc.individualBeamLength || (clearBeamLength > 0 ? clearBeamLength + 0.2 : 0);

  // Double beams ONLY apply to T-Beams when beamMultiplier === 2 (or high beam count)
  const isDoubleTBeam =
    calc.beamType === 'tbeam' &&
    ((calc as any).beamMultiplier === 2 ||
      (layout.beamCount >= 4 &&
        layout.beamCount % 2 === 0 &&
        layout.beamCount * 0.55 > Math.max(length, width) * 1.35));

  const totalBeamPieces = layout.beamCount || calc.actualBeamCount || 0;
  const beamPositions = isDoubleTBeam
    ? Math.max(1, Math.round(totalBeamPieces / 2))
    : totalBeamPieces;

  const blocksPerRowInt = Math.max(
    1,
    Math.ceil(Number(layout.blocksPerRow) || clearBeamLength / 0.25)
  );

  // ── Trapezium / Tapering Slab Plan ──
  if (calc.trapezium && calc.beamSchedule) {
    const { startSpan, endSpan, runLength } = calc.trapezium;
    const maxDim = Math.max(startSpan, endSpan, runLength);
    const tScale = 200 / (maxDim || 1);
    const svgW = runLength * tScale;
    const svgH = startSpan * tScale;
    const startH = startSpan * tScale;
    const endH = endSpan * tScale;

    const p1 = `24,22`;
    const p2 = `${24 + svgW},22`;
    const p3 = `${24 + svgW},${22 + endH}`;
    const p4 = `24,${22 + startH}`;

    return (
      <div className="flex flex-col gap-3 p-4 bg-white rounded-2xl border border-slate-200 shadow-sm print-room-card print:border-slate-300 print:shadow-none print:break-inside-avoid">
        <div className="flex justify-between items-center gap-2 border-b border-slate-100 pb-2.5">
          <div>
            <h4 className="font-bold text-slate-900 text-sm tracking-tight">{roomName}</h4>
            <p className="text-xs text-slate-500">
              {startSpan.toFixed(2)}m &rarr; {endSpan.toFixed(2)}m &times; {runLength.toFixed(2)}m
            </p>
          </div>
          <span className="text-xs font-bold text-[#095388] bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-full">
            {calc.actualBeamCount} tapering beams
          </span>
        </div>

        <div
          className="relative bg-gradient-to-br from-slate-50 via-sky-50/30 to-slate-100/70 border border-slate-200/80 rounded-xl flex items-center justify-center p-4"
          style={{ height: '240px' }}
        >
          <svg viewBox={`0 0 ${svgW + 56} ${svgH + 46}`} className="max-w-full max-h-full">
            <polygon
              points={`${p1} ${p2} ${p3} ${p4}`}
              fill="#ffffff"
              stroke="#0f172a"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {calc.beamSchedule.map((b) => {
              const xPos = Math.min(24 + svgW - 3, Math.max(27, 24 + b.position * tScale));
              const bH = b.clearSpan * tScale;
              return (
                <g key={b.beamNumber}>
                  <line
                    x1={xPos}
                    y1={22}
                    x2={xPos}
                    y2={22 + bH}
                    stroke="#1e3a5f"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <text
                    x={xPos}
                    y={22 + bH + 10}
                    fontSize="7"
                    fontWeight="bold"
                    fill="#095388"
                    textAnchor="middle"
                  >
                    {b.mfgLength.toFixed(1)}m
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    );
  }

  // ── Shared beam & bay geometry in normalized room space (metres) ──
  const roomW = Math.max(0.8, width || 1);
  const roomL = Math.max(0.8, length || 1);
  const runM = beamsParallelToLength ? roomW : roomL;
  const spanM = beamsParallelToLength ? roomL : roomW;

  const singleBeamThickM = Math.max(0.11, Math.min(0.17, runM * 0.045));
  const pairGapM = isDoubleTBeam ? Math.max(0.03, singleBeamThickM * 0.25) : 0;
  const totalGroupThickM = isDoubleTBeam
    ? singleBeamThickM * 2 + pairGapM
    : singleBeamThickM;

  const beamGroupStartsM: number[] = [];
  if (beamPositions === 1) {
    beamGroupStartsM.push(Math.max(0.04, (runM - totalGroupThickM) / 2));
  } else if (beamPositions > 1) {
    const pad = Math.min(0.06, runM * 0.02);
    const usable = Math.max(0, runM - totalGroupThickM - pad * 2);
    for (let i = 0; i < beamPositions; i++) {
      beamGroupStartsM.push(pad + (i * usable) / (beamPositions - 1));
    }
  }

  const baysM: Array<{ start: number; end: number }> = [];
  if (beamGroupStartsM.length <= 1) {
    baysM.push({ start: 0.08, end: Math.max(0.16, runM - 0.08) });
  } else {
    for (let i = 0; i < beamGroupStartsM.length - 1; i++) {
      const start = beamGroupStartsM[i] + totalGroupThickM;
      const end = beamGroupStartsM[i + 1];
      if (end > start + 0.04) {
        baysM.push({ start, end });
      }
    }
  }

  // ── 3D Isometric Scene Calculation ──
  const maxWorld = Math.max(roomW, roomL);
  const normScale = 140 / maxWorld;
  const W = roomW * normScale;
  const L = roomL * normScale;
  const wallH = Math.max(11, Math.min(18, normScale * 0.28));
  const slabH = Math.max(11, Math.min(17, wallH * 0.92));

  // Build sortable 3D primitives (painter's algorithm: smaller x+y rendered first / further back)
  type DrawItem = { depth: number; key: string; el: React.ReactNode };
  const items: DrawItem[] = [];

  const wallPad = Math.max(1.5, Math.min(3.5, normScale * 0.05));
  const beamH = slabH;
  const blockH = slabH * 0.88;
  const beamTop = isDoubleTBeam ? '#1d4ed8' : '#095388';
  const beamLeft = isDoubleTBeam ? '#1e3a8a' : '#0c4a6e';
  const beamRight = isDoubleTBeam ? '#172554' : '#082f49';

  const blockTop = '#fde68a';
  const blockLeft = '#f59e0b';
  const blockRight = '#d97706';

  // Visual block cap so very large rooms stay super crisp and readable in 3D
  const renderBlocksPerRow = Math.min(blocksPerRowInt, 18);

  // Add beams
  beamGroupStartsM.forEach((gStartM, i) => {
    const subOffsets = isDoubleTBeam
      ? [gStartM, gStartM + singleBeamThickM + pairGapM]
      : [gStartM];

    subOffsets.forEach((bStartM, subIdx) => {
      const a0 = bStartM * normScale;
      const a1 = (bStartM + singleBeamThickM) * normScale;
      const s0 = wallPad;
      const s1 = (beamsParallelToLength ? L : W) - wallPad;
      const x0 = beamsParallelToLength ? a0 : s0;
      const x1 = beamsParallelToLength ? a1 : s1;
      const y0 = beamsParallelToLength ? s0 : a0;
      const y1 = beamsParallelToLength ? s1 : a1;
      items.push({
        depth: (x0 + x1) / 2 + (y0 + y1) / 2 + 0.2,
        key: `bm-${i}-${subIdx}`,
        el: (
          <IsoBox
            x0={x0}
            y0={y0}
            x1={x1}
            y1={y1}
            z0={0}
            z1={beamH}
            topFill={beamTop}
            leftFill={beamLeft}
            rightFill={beamRight}
            stroke="#0f172a"
            strokeWidth={0.5}
          />
        ),
      });
    });
  });

  // Add hollow blocks inside bays between adjacent beams
  baysM.forEach((bay, bi) => {
    const bayPad = Math.max(0.8, Math.min(2.2, (bay.end - bay.start) * normScale * 0.08));
    const b0 = bay.start * normScale + bayPad;
    const b1 = bay.end * normScale - bayPad;
    if (b1 <= b0 + 1.5) return;

    const usableSpan = (beamsParallelToLength ? L : W) - wallPad * 2;
    const cell = usableSpan / renderBlocksPerRow;
    const gap = Math.max(0.7, Math.min(1.8, cell * 0.14));

    for (let j = 0; j < renderBlocksPerRow; j++) {
      const s0 = wallPad + j * cell + gap / 2;
      const s1 = wallPad + (j + 1) * cell - gap / 2;
      if (s1 <= s0 + 0.6) continue;

      const x0 = beamsParallelToLength ? b0 : s0;
      const x1 = beamsParallelToLength ? b1 : s1;
      const y0 = beamsParallelToLength ? s0 : b0;
      const y1 = beamsParallelToLength ? s1 : b1;

      items.push({
        depth: (x0 + x1) / 2 + (y0 + y1) / 2,
        key: `bk-${bi}-${j}`,
        el: (
          <IsoBox
            x0={x0}
            y0={y0}
            x1={x1}
            y1={y1}
            z0={0}
            z1={blockH}
            topFill={blockTop}
            leftFill={blockLeft}
            rightFill={blockRight}
            stroke="#92400e"
            strokeWidth={0.4}
            showCoreLines={cell >= 8 && b1 - b0 >= 7}
            coreAxis={beamsParallelToLength ? 'x' : 'y'}
          />
        ),
      });
    }
  });

  // Sort back-to-front so nearer elements naturally occlude farther ones
  items.sort((a, b) => a.depth - b.depth);

  // Compute exact SVG bounding box for the isometric projection
  const corners = [
    isoProject(0, 0, 0),
    isoProject(W, 0, 0),
    isoProject(W, L, 0),
    isoProject(0, L, 0),
    isoProject(0, 0, wallH + 6),
    isoProject(W, 0, wallH + 6),
    isoProject(W, L, -18),
    isoProject(0, L, -18),
  ];
  const minX = Math.min(...corners.map((c) => c.x)) - 26;
  const maxX = Math.max(...corners.map((c) => c.x)) + 26;
  const minY = Math.min(...corners.map((c) => c.y)) - 14;
  const maxY = Math.max(...corners.map((c) => c.y)) + 16;

  // Dimension label positions (bottom-left edge = length L, bottom-right edge = width W)
  const midLengthPt = isoProject(W * 0.5, L + 10, -10);
  const midWidthPt = isoProject(W + 10, L * 0.5, -10);

  // ── 2D Plan Geometry (for optional toggle) ──
  const scale2d = 240 / Math.max(roomL, roomW);
  const svgW2d = Math.max(48, roomW * scale2d);
  const svgH2d = Math.max(48, roomL * scale2d);

  const beamSummary =
    totalBeamPieces > 0
      ? isDoubleTBeam
        ? `${totalBeamPieces} pcs (${beamPositions} double) · ${physicalBeamLength.toFixed(2)}m`
        : `${totalBeamPieces} pcs · ${physicalBeamLength.toFixed(2)}m`
      : `Wall-to-wall`;

  return (
    <div className="flex flex-col gap-3 p-4 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow print-room-card print:border-slate-300 print:shadow-none print:break-inside-avoid">
      {/* Modern Header */}
      <div className="flex flex-wrap justify-between items-start gap-2 border-b border-slate-100 pb-2.5">
        <div>
          <div className="flex items-center gap-2">
            <h4 className="font-bold text-slate-900 text-sm tracking-tight">{roomName}</h4>
            {isDoubleTBeam && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                Double T-Beam
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {roomW.toFixed(2)}m &times; {roomL.toFixed(2)}m &middot;{' '}
            <span className="font-semibold text-[#095388]">{beamSummary}</span> &middot;{' '}
            <span className="font-semibold text-amber-700">{blocksPerRowInt} blocks/row</span>
          </p>
        </div>

        {/* 3D / 2D Toggle */}
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 print:hidden">
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all ${
              viewMode === '3d'
                ? 'bg-[#095388] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            3D View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('2d')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all ${
              viewMode === '2d'
                ? 'bg-[#095388] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            2D Plan
          </button>
        </div>
      </div>

      {/* Viewport */}
      <div
        className="relative bg-gradient-to-br from-slate-50 via-sky-50/35 to-slate-100/80 border border-slate-200/80 rounded-xl overflow-hidden flex items-center justify-center p-2"
        style={{ height: '250px' }}
      >
        {/* Subtle blueprint dot grid */}
        <div
          className="absolute inset-0 opacity-35 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(#94a3b8 0.75px, transparent 0.75px)',
            backgroundSize: '14px 14px',
          }}
        />

        {viewMode === '3d' ? (
          <svg
            viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
            className="relative z-10 w-full h-full drop-shadow-sm"
            role="img"
            aria-label={`3D isometric layout for ${roomName}`}
          >
            <defs>
              <linearGradient id={`slabBase-${roomName.replace(/\W/g, '')}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#e2e8f0" />
              </linearGradient>
            </defs>

            {/* Ambient ground drop shadow */}
            <polygon
              points={ptsToStr([
                isoProject(3, 3, -15),
                isoProject(W + 3, 3, -15),
                isoProject(W + 3, L + 3, -15),
                isoProject(3, L + 3, -15),
              ])}
              fill="#0f172a"
              opacity="0.09"
            />

            {/* Support Ring-Beam / Slab Perimeter Base */}
            <IsoBox
              x0={0}
              y0={0}
              x1={W}
              y1={L}
              z0={-11}
              z1={0}
              topFill={`url(#slabBase-${roomName.replace(/\W/g, '')})`}
              leftFill="#cbd5e1"
              rightFill="#94a3b8"
              stroke="#475569"
              strokeWidth={0.8}
            />

            {/* Back-to-front sorted 3D Beams & Hollow Blocks */}
            {items.map((item) => (
              <React.Fragment key={item.key}>{item.el}</React.Fragment>
            ))}

            {/* Dimension Labels */}
            <g>
              <text
                x={midLengthPt.x}
                y={midLengthPt.y + 4}
                fontSize="8.5"
                fontWeight="700"
                fill="#0f172a"
                textAnchor="middle"
              >
                {roomW.toFixed(2)}m
              </text>
              <text
                x={midWidthPt.x}
                y={midWidthPt.y + 4}
                fontSize="8.5"
                fontWeight="700"
                fill="#0f172a"
                textAnchor="middle"
              >
                {roomL.toFixed(2)}m
              </text>
            </g>
          </svg>
        ) : (
          <svg
            viewBox={`0 0 ${svgW2d + 56} ${svgH2d + 48}`}
            className="relative z-10 max-w-full max-h-full"
          >
            <text
              x={28 + svgW2d / 2}
              y={14}
              fontSize="10"
              fontWeight="bold"
              fill="#0f172a"
              textAnchor="middle"
            >
              {roomW.toFixed(2)}m
            </text>
            <text
              x={14}
              y={24 + svgH2d / 2}
              fontSize="10"
              fontWeight="bold"
              fill="#0f172a"
              textAnchor="middle"
              transform={`rotate(-90, 14, ${24 + svgH2d / 2})`}
            >
              {roomL.toFixed(2)}m
            </text>

            <rect
              x="28"
              y="24"
              width={svgW2d}
              height={svgH2d}
              fill="#ffffff"
              stroke="#0f172a"
              strokeWidth="2.5"
              rx="2"
            />

            {/* Blocks strictly inside bays */}
            {baysM.map((bay, bi) => {
              const bayPad = Math.max(1.5, ((bay.end - bay.start) * scale2d) * 0.08);
              const bStart = bay.start * scale2d + bayPad;
              const bThick = Math.max(2, (bay.end - bay.start) * scale2d - bayPad * 2);
              const cell = (spanM * scale2d - 4) / blocksPerRowInt;
              return (
                <g key={`2d-bay-${bi}`}>
                  {Array.from({ length: blocksPerRowInt }).map((_, j) => {
                    const sPos = 2 + j * cell + 0.8;
                    const sLen = Math.max(1.5, cell - 1.6);
                    return beamsParallelToLength ? (
                      <rect
                        key={j}
                        x={28 + bStart}
                        y={24 + sPos}
                        width={bThick}
                        height={sLen}
                        fill="#fde68a"
                        stroke="#d97706"
                        strokeWidth="0.6"
                        rx="0.8"
                      />
                    ) : (
                      <rect
                        key={j}
                        x={28 + sPos}
                        y={24 + bStart}
                        width={sLen}
                        height={bThick}
                        fill="#fde68a"
                        stroke="#d97706"
                        strokeWidth="0.6"
                        rx="0.8"
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* Beams laid first */}
            {beamGroupStartsM.map((gStartM, i) => {
              const subOffsets = isDoubleTBeam
                ? [gStartM, gStartM + singleBeamThickM + pairGapM]
                : [gStartM];
              return subOffsets.map((bStartM, subIdx) =>
                beamsParallelToLength ? (
                  <rect
                    key={`2d-bm-${i}-${subIdx}`}
                    x={28 + bStartM * scale2d}
                    y="25"
                    width={Math.max(3, singleBeamThickM * scale2d)}
                    height={svgH2d - 2}
                    fill={beamTop}
                    rx="0.8"
                  />
                ) : (
                  <rect
                    key={`2d-bm-${i}-${subIdx}`}
                    x="29"
                    y={24 + bStartM * scale2d}
                    width={svgW2d - 2}
                    height={Math.max(3, singleBeamThickM * scale2d)}
                    fill={beamTop}
                    rx="0.8"
                  />
                )
              );
            })}
          </svg>
        )}

        {/* Compact floating legend */}
        <div className="absolute bottom-2 left-2.5 z-20 flex items-center gap-2.5 bg-white/90 backdrop-blur-sm border border-slate-200 rounded-full px-2.5 py-1 text-[10px] font-semibold text-slate-700 shadow-sm">
          <span className="inline-flex items-center gap-1">
            <span
              className="inline-block w-2.5 h-2 rounded-[2px]"
              style={{ backgroundColor: beamTop }}
            />
            {isDoubleTBeam ? 'T-Beams (Paired)' : 'Precast Beams'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block w-2.5 h-2 rounded-[2px] bg-amber-300 border border-amber-500" />
            Hollow Blocks
          </span>
        </div>
      </div>

      {/* Simple Technician Placement Guide */}
      <p className="text-[11px] font-medium text-slate-600 text-center">
        {totalBeamPieces > 0
          ? `Lay beams first: ${totalBeamPieces} pcs (${physicalBeamLength.toFixed(2)}m) along ${clearBeamLength.toFixed(2)}m span · place ${blocksPerRowInt} blocks/row between beams`
          : `Wall-to-wall along ${clearBeamLength.toFixed(2)}m side · ${blocksPerRowInt} blocks/row`}
      </p>
    </div>
  );
}
