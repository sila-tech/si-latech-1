'use client';

import React from 'react';
import Image from 'next/image';
import { Check } from 'lucide-react';

export function VisualSplitSection() {
  return (
    <section id="comparison" className="w-full bg-white py-20 sm:py-24 lg:py-28 border-t border-[#E4E2DC] scroll-mt-[76px]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
        {/* Section Header */}
        <div className="max-w-3xl space-y-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#095388]">
            Formwork &amp; System Guide
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#141619]">
            Flat Beams vs. T-Beams — Know the Exact Formwork Difference
          </h2>
          <p className="text-[14.5px] text-[#4B5262] leading-relaxed">
            Both systems save up to 30% on slab cost and installation compared to traditional solid concrete slabs, with reduced steel bar quantities and faster site turnaround.
          </p>
        </div>

        {/* 2-Column Editorial Photo Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
          {/* Panel 1: Flat Precast Beam System */}
          <div className="space-y-4">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[4px] border border-[#E4E2DC] bg-[#ECEAE4]">
              <Image
                src="/visuals/flat-beam-site-1.jpg"
                alt="Flat precast concrete beams and hollow infill blocks installed without trappers"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover object-center"
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <p className="font-code text-[11px] uppercase tracking-[0.12em] text-[#095388]">
                Flat Precast Beam System &middot; Spans up to 6.0m
              </p>
              <h3 className="text-xl font-semibold tracking-[-0.015em] text-[#141619]">
                Light Formwork — Zero Trappers &amp; Fewer Props
              </h3>
              <p className="text-[13.5px] text-[#4B5262] leading-relaxed">
                Flat beams use light temporary propping during casting, completely eliminating timber/plywood trappers and requiring far fewer props than traditional solid concrete slabbing.
              </p>
              <ul className="space-y-1.5 pt-1 text-[13px] text-[#141619]">
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                  <span>Eliminates trappers (plywood &amp; timber decking panels)</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                  <span>Significantly fewer support props compared to traditional slabs</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                  <span>Economical residential choice with a flat, level ceiling</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Panel 2: Prestressed Inverted T-Beam System */}
          <div className="space-y-4">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[4px] border border-[#E4E2DC] bg-[#ECEAE4]">
              <Image
                src="/visuals/tbeam-site-1.jpg"
                alt="Prestressed inverted T-beams and hollow infill blocks installed with zero formwork"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover object-center"
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <p className="font-code text-[11px] uppercase tracking-[0.12em] text-[#095388]">
                Prestressed T-Beam System &middot; Single ≤ 4.2m (Doubled Above)
              </p>
              <h3 className="text-xl font-semibold tracking-[-0.015em] text-[#141619]">
                Zero Formwork Required — Fully Self-Supporting
              </h3>
              <p className="text-[13.5px] text-[#4B5262] leading-relaxed">
                Our prestressed inverted T-beams lock hollow blocks directly onto their lower concrete ledges, requiring zero formwork, zero trappers, and zero deck props underneath.
              </p>
              <ul className="space-y-1.5 pt-1 text-[13px] text-[#141619]">
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                  <span>Zero formwork and zero deck propping required</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                  <span>Immediate unobstructed floor space below for faster finishing</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                  <span>Ideal for wide clear spans, balconies, and commercial loads</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Contrast Strip vs Traditional Solid Concrete Slabbing */}
        <div className="bg-[#FAF9F7] border border-[#E4E2DC] rounded-[4px] p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="font-code text-[11px] uppercase tracking-[0.14em] text-[#6E7480]">
              Compared to Traditional Solid Concrete Slabbing
            </p>
            <p className="text-[14px] text-[#141619] leading-relaxed">
              Traditional in-situ slabs demand full plywood trappers, dense eucalyptus propping, heavy site steel bar grids, high labour, and 28-day curing delays. Switching to <strong>SilaPrecast T-Beams or Flat Beams</strong> saves up to 30% while conforming to BS standards.
            </p>
          </div>
          <a
            href="#calculator"
            className="inline-flex items-center justify-center px-5 h-11 rounded-[4px] bg-[#095388] hover:bg-[#073F68] text-white text-xs font-semibold transition-colors shrink-0"
          >
            Calculate Your Savings &rarr;
          </a>
        </div>
      </div>
    </section>
  );
}
