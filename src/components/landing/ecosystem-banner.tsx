'use client';

import React from 'react';

const HIGHLIGHTS = [
  {
    metric: 'Up to 40%',
    label: 'Lower Slab Cost',
    detail: 'Savings on concrete, steel, formwork, and site labor vs. solid slabs.',
  },
  {
    metric: 'Zero Timber',
    label: 'No Deck Shuttering',
    detail: 'Precast beams and infill blocks form an immediate structural working deck.',
  },
  {
    metric: '1–2 Days',
    label: 'Rapid Floor Laying',
    detail: 'Cut weeks off your construction programme with factory-ready elements.',
  },
  {
    metric: 'C35 – C50',
    label: 'Factory Cured Grade',
    detail: 'Consistent mix control and prestressing engineered to BS 8110.',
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
