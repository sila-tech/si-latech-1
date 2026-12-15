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

  const numberOfSpaces = layout.beamCount === 0 ? 1 : layout.beamCount;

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
  const spanLength = isBalcony ? shorter : longer;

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
              const xPos = 24 + b.position * tScale;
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

  const beamSummary =
    layout.beamCount > 0
      ? `${layout.beamCount} pcs of ${physicalBeamLength.toFixed(2)}m · ${layout.blocksPerRow} blocks/row`
      : `Wall-to-wall · ${layout.blocksPerRow} blocks/row`;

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

          {/* Room Outline */}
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

          {/* Subtle Block Row Indicators */}
          {Array.from({ length: numberOfSpaces }).map((_, i) => {
            const rowCenterPos =
              layout.beamCount === 0
                ? (spanLength / 2) * scale
                : layout.startWithBlock
                ? (0.2 + i * layout.unitSpan) * scale
                : (i * layout.unitSpan + layout.beamWidth + layout.beamSpacing / 2) * scale;

            return (
              <g key={`row-${i}`}>
                {Array.from({ length: layout.blocksPerRow }).map((_, j) => {
                  const blockPos =
                    (j * (clearBeamLength / Math.max(1, layout.blocksPerRow)) +
                      clearBeamLength / Math.max(1, layout.blocksPerRow) / 2) *
                    scale;
                  return (
                    <rect
                      key={j}
                      x={beamsParallelToLength ? 28 + rowCenterPos - 6 : 28 + blockPos - 6}
                      y={beamsParallelToLength ? 24 + blockPos - 6 : 24 + rowCenterPos - 6}
                      width="12"
                      height="12"
                      fill="#f59e0b"
                      fillOpacity="0.16"
                      stroke="#d97706"
                      strokeWidth="0.9"
                      strokeDasharray="2 2"
                      rx="1.5"
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Beams laid in true span direction */}
          {Array.from({ length: layout.beamCount }).map((_, i) => {
            const pos =
              (layout.startWithBlock ? 0.4 + i * layout.unitSpan : i * layout.unitSpan) * scale;
            const bWidth = Math.max(4, layout.beamWidth * scale);
            return beamsParallelToLength ? (
              <rect
                key={i}
                x={28 + pos}
                y="24"
                width={bWidth}
                height={svgHeight}
                fill="#334155"
                rx="1"
              />
            ) : (
              <rect
                key={i}
                x="28"
                y={24 + pos}
                width={svgWidth}
                height={bWidth}
                fill="#334155"
                rx="1"
              />
            );
          })}
        </svg>
      </div>

      <p className="text-[11px] font-medium text-slate-600 text-center">
        {layout.beamCount > 0
          ? `Lay ${layout.beamCount} beams (${physicalBeamLength.toFixed(2)}m) along the ${clearBeamLength.toFixed(2)}m side · ${layout.blocksPerRow} blocks per row`
          : `Span wall-to-wall along the ${clearBeamLength.toFixed(2)}m side · ${layout.blocksPerRow} blocks per row`}
      </p>
    </div>
  );
}
