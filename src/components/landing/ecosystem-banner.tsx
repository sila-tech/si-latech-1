'use client';

import React from 'react';

const HIGHLIGHTS = [
  {
    metric: 'Up to 30%',
    label: 'Slab Cost Savings',
    detail: 'Save up to 30% on total slab cost, steel bar quantities, and site labour vs. traditional slabs.',
  },
  {
    metric: 'Zero Formwork',
    label: 'On T-Beam Systems',
    detail: 'Prestressed inverted T-beams are self-supporting — no formwork, no trappers, and no deck props.',
  },
  {
    metric: 'No Trappers',
    label: 'Fewer Props on Flat Beams',
    detail: 'Flat beams eliminate trappers completely and require far fewer props than traditional slabbing.',
  },
  {
    metric: 'BS Standard',
    label: 'Sound & Vibration Proof',
    detail: 'Level ceiling soffit, fast installation, and factory-cured C35–C50 engineered to BS 8110.',
  },
];

export function EcosystemBanner() {
  return (
    <section id="ecosystem" className="w-full bg-white border-b border-[#E4E2DC] scroll-mt-[76px]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-[#E4E2DC]">
          {HIGHLIGHTS.map((item, idx) => (
            <div
              key={idx}
              className="py-9 sm:py-11 lg:px-8 first:lg:pl-0 last:lg:pr-0 space-y-2"
            >
              <p className="font-code text-2xl sm:text-[26px] font-medium tracking-[-0.02em] text-[#095388]">
                {item.metric}
              </p>
              <h2 className="text-[14px] font-semibold text-[#141619]">
                {item.label}
              </h2>
              <p className="text-[13px] leading-relaxed text-[#6E7480]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
