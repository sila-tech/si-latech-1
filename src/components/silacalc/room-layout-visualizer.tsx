'use client';

import React from 'react';
import type { RoomCalculation } from '@/lib/calculator';

interface RoomLayoutVisualizerProps {
  calc: RoomCalculation;
  roomName: string;
  showInternal?: boolean;
}

export function RoomLayoutVisualizer({ calc, roomName }: RoomLayoutVisualizerProps) {
  const { length, width, shorter, longer, layout } = calc;

  // Scale factor for proportional SVG plan
  const scale = 260 / Math.max(length || 1, width || 1);
  const svgWidth = Math.max(40, width * scale);
  const svgHeight = Math.max(40, length * scale);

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

  // Double beams ONLY apply to T-Beams when beamMultiplier === 2 (or beamCount > span/0.45)
  const isDoubleTBeam =
    calc.beamType === 'tbeam' &&
    ((calc as any).beamMultiplier === 2 ||
      (layout.beamCount >= 4 && layout.beamCount % 2 === 0 && layout.beamCount * 0.55 > Math.max(length, width) * 1.35));

  const totalBeamPieces = layout.beamCount || calc.actualBeamCount || 0;
  const beamPositions = isDoubleTBeam
    ? Math.max(1, Math.round(totalBeamPieces / 2))
    : totalBeamPieces;

  // Clean integer blocks per row (never raw decimals like 7.3999999999999995)
  const blocksPerRowInt = Math.max(1, Math.ceil(Number(layout.blocksPerRow) || clearBeamLength / 0.25));

  // Simple Trapezium / Tapering Slab Plan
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
      <div className="flex flex-col gap-3 p-4 bg-white rounded-xl border border-slate-200 print-room-card print:border-slate-300 print:p-4 print:shadow-none print:break-inside-avoid print:page-break-inside-avoid">
        <div className="flex justify-between items-center gap-2 border-b border-slate-100 pb-2">
          <div>
            <h4 className="font-bold text-slate-900 text-sm">{roomName}</h4>
            <p className="text-xs text-slate-500">
              {startSpan.toFixed(2)}m &rarr; {endSpan.toFixed(2)}m &times; {runLength.toFixed(2)}m
            </p>
          </div>
          <span className="text-xs font-bold text-[#095388] bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-lg">
            {calc.actualBeamCount} tapering beams
          </span>
        </div>

        <div
          className="relative bg-slate-50/60 border border-slate-200 rounded-lg flex items-center justify-center p-4"
          style={{ height: '240px' }}
        >
          <svg viewBox={`0 0 ${svgW + 56} ${svgH + 46}`} className="max-w-full max-h-full">
            <polygon
              points={`${p1} ${p2} ${p3} ${p4}`}
              fill="#ffffff"
              stroke="#1e293b"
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
                    stroke="#334155"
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

  // Technicians ALWAYS start with BEAMS first, fitting strictly inside the room walls!
  // For N beam positions inside the room:
  //   - Beam positions are evenly distributed from the start wall edge to the far wall edge
  //   - Block rows sit strictly BETWEEN adjacent beams (N - 1 bays; or 1 bay if 0-1 beams)
  const runPx = beamsParallelToLength ? svgWidth : svgHeight;
  const beamSpanPx = beamsParallelToLength ? svgHeight : svgWidth;
  const singleBarPx = Math.max(3.5, Math.min(8, 0.15 * scale));
  const barThicknessPx = isDoubleTBeam ? singleBarPx * 2 + 1.2 : singleBarPx;

  const beamOffsets: number[] = [];
  if (beamPositions === 1) {
    beamOffsets.push(Math.max(2, (runPx - barThicknessPx) / 2));
  } else if (beamPositions > 1) {
    const usableRun = Math.max(0, runPx - barThicknessPx - 4);
    for (let i = 0; i < beamPositions; i++) {
      beamOffsets.push(2 + (i * usableRun) / (beamPositions - 1));
    }
  }

  // Bays strictly between adjacent beams (never outside the room walls!)
  const bayCenters: number[] = [];
  if (beamOffsets.length <= 1) {
    bayCenters.push(runPx / 2);
  } else {
    for (let i = 0; i < beamOffsets.length - 1; i++) {
      const bayStart = beamOffsets[i] + barThicknessPx;
      const bayEnd = beamOffsets[i + 1];
      if (bayEnd > bayStart + 2) {
        bayCenters.push((bayStart + bayEnd) / 2);
      }
    }
  }

  const blockCellAlongBeam = Math.max(4, (beamSpanPx - 6) / blocksPerRowInt);
  const blockSizeAlongBeam = Math.max(3, Math.min(11, blockCellAlongBeam - 2));
  const bayWidthPx =
    beamOffsets.length > 1
      ? Math.max(4, beamOffsets[1] - (beamOffsets[0] + barThicknessPx))
      : runPx - 8;
  const blockSizeAcrossBay = Math.max(3, Math.min(11, bayWidthPx - 3));

  const beamSummary =
    totalBeamPieces > 0
      ? isDoubleTBeam
        ? `${totalBeamPieces} pcs (${beamPositions} double) of ${physicalBeamLength.toFixed(2)}m · ${blocksPerRowInt} blocks/row`
        : `${totalBeamPieces} pcs of ${physicalBeamLength.toFixed(2)}m · ${blocksPerRowInt} blocks/row`
      : `Wall-to-wall · ${blocksPerRowInt} blocks/row`;

  return (
    <div className="flex flex-col gap-3 p-4 bg-white rounded-xl border border-slate-200 print-room-card print:border-slate-300 print:p-4 print:shadow-none print:break-inside-avoid print:page-break-inside-avoid">
      <div className="flex justify-between items-center gap-2 border-b border-slate-100 pb-2">
        <div>
          <h4 className="font-bold text-slate-900 text-sm">{roomName}</h4>
          <p className="text-xs text-slate-500">
            {width.toFixed(2)}m &times; {length.toFixed(2)}m
          </p>
        </div>
        <span className="text-xs font-bold text-[#095388] bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-lg whitespace-nowrap">
          {beamSummary}
        </span>
      </div>

      <div
        className="relative bg-slate-50/60 border border-slate-200 rounded-lg overflow-hidden flex items-center justify-center p-4"
        style={{ height: '240px' }}
      >
        <svg
          viewBox={`0 0 ${svgWidth + 56} ${svgHeight + 48}`}
          className="max-w-full max-h-full"
        >
          {/* Side Dimension Labels */}
          <text
            x={28 + svgWidth / 2}
            y={14}
            fontSize="10"
            fontWeight="bold"
            fill="#475569"
            textAnchor="middle"
          >
            {width.toFixed(2)}m
          </text>
          <text
            x={14}
            y={24 + svgHeight / 2}
            fontSize="10"
            fontWeight="bold"
            fill="#475569"
            textAnchor="middle"
            transform={`rotate(-90, 14, ${24 + svgHeight / 2})`}
          >
            {length.toFixed(2)}m
          </text>

          {/* Room Outline (Strict Inner Boundary) */}
          <rect
            x="28"
            y="24"
            width={svgWidth}
            height={svgHeight}
            fill="#ffffff"
            stroke="#1e293b"
            strokeWidth="2.5"
            rx="2"
          />

          {/* Block Rows strictly inside bays between adjacent beams */}
          {bayCenters.map((bayCenter, i) => (
            <g key={`bay-${i}`}>
              {Array.from({ length: blocksPerRowInt }).map((_, j) => {
                const alongCenter = 3 + (j + 0.5) * blockCellAlongBeam;
                const w = beamsParallelToLength ? blockSizeAcrossBay : blockSizeAlongBeam;
                const h = beamsParallelToLength ? blockSizeAlongBeam : blockSizeAcrossBay;
                const x = beamsParallelToLength ? 28 + bayCenter - w / 2 : 28 + alongCenter - w / 2;
                const y = beamsParallelToLength ? 24 + alongCenter - h / 2 : 24 + bayCenter - h / 2;
                return (
                  <rect
                    key={j}
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    fill="#f59e0b"
                    fillOpacity="0.18"
                    stroke="#d97706"
                    strokeWidth="0.8"
                    strokeDasharray="2 1.5"
                    rx="1"
                  />
                );
              })}
            </g>
          ))}

          {/* Beams laid FIRST, strictly inside the room walls (paired side-by-side for Double T-Beams) */}
          {beamOffsets.map((offset, i) =>
            isDoubleTBeam ? (
              <g key={`beam-pair-${i}`}>
                {beamsParallelToLength ? (
                  <>
                    <rect x={28 + offset} y="25" width={singleBarPx} height={svgHeight - 2} fill="#1e293b" rx="0.8" />
                    <rect x={28 + offset + singleBarPx + 1.2} y="25" width={singleBarPx} height={svgHeight - 2} fill="#1e293b" rx="0.8" />
                  </>
                ) : (
                  <>
                    <rect x="29" y={24 + offset} width={svgWidth - 2} height={singleBarPx} fill="#1e293b" rx="0.8" />
                    <rect x="29" y={24 + offset + singleBarPx + 1.2} width={svgWidth - 2} height={singleBarPx} fill="#1e293b" rx="0.8" />
                  </>
                )}
              </g>
            ) : beamsParallelToLength ? (
              <rect
                key={`beam-${i}`}
                x={28 + offset}
                y="25"
                width={singleBarPx}
                height={svgHeight - 2}
                fill="#334155"
                rx="0.8"
              />
            ) : (
              <rect
                key={`beam-${i}`}
                x="29"
                y={24 + offset}
                width={svgWidth - 2}
                height={singleBarPx}
                fill="#334155"
                rx="0.8"
              />
            )
          )}
        </svg>
      </div>

      <p className="text-[11px] font-medium text-slate-600 text-center">
        {totalBeamPieces > 0
          ? `Start with beams first: ${totalBeamPieces} pcs (${physicalBeamLength.toFixed(2)}m) along ${clearBeamLength.toFixed(2)}m side · ${blocksPerRowInt} blocks/row`
          : `Wall-to-wall along ${clearBeamLength.toFixed(2)}m side · ${blocksPerRowInt} blocks/row`}
      </p>
    </div>
  );
}
