'use client';

import React from 'react';
import Image from 'next/image';

export function VisualSplitSection() {
  return (
    <section id="comparison" className="w-full bg-white py-20 sm:py-24 lg:py-28 border-t border-[#E4E2DC] scroll-mt-[76px]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
        {/* Section Header */}
        <div className="max-w-2xl space-y-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#095388]">
            Method Comparison
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#141619]">
            Conventional Shuttering vs. Precast Slabs
          </h2>
          <p className="text-[14.5px] text-[#4B5262] leading-relaxed">
            A direct look at the workspace, timeline, and structural efficiency underneath your slab.
          </p>
        </div>

        {/* 2-Column Editorial Photo Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
          {/* Panel 1: Traditional In-Situ Timber Slab */}
          <div className="space-y-4">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[4px] border border-[#E4E2DC] bg-[#ECEAE4]">
              <Image
                src="/visuals/compare-timber.jpg"
                alt="Conventional in-situ concrete slab with dense timber props and shuttering"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover object-center"
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <p className="font-code text-[11px] uppercase tracking-[0.12em] text-[#6E7480]">
                Traditional In-Situ Method
              </p>
              <h3 className="text-xl font-semibold tracking-[-0.015em] text-[#141619]">
                Timber Propping &amp; 28-Day Delays
              </h3>
              <p className="text-[13.5px] text-[#4B5262] leading-relaxed">
                Requires dense eucalyptus propping, costly plywood shuttering, heavy site steel fixing, and weeks of curing before internal finishing can begin.
              </p>
            </div>
          </div>

          {/* Panel 2: SilaPrecast Precast Beam & Block */}
          <div className="space-y-4">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[4px] border border-[#E4E2DC] bg-[#ECEAE4]">
              <Image
                src="/visuals/compare-precast.jpg"
                alt="Open unobstructed interior space beneath a SilaPrecast precast beam and block slab"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover object-center"
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <p className="font-code text-[11px] uppercase tracking-[0.12em] text-[#095388]">
                SilaPrecast Precast System
              </p>
              <h3 className="text-xl font-semibold tracking-[-0.015em] text-[#141619]">
                Clear Span &amp; Immediate Working Deck
              </h3>
              <p className="text-[13.5px] text-[#4B5262] leading-relaxed">
                Eliminates timber deck formwork, leaves floor space unobstructed below, reduces wet concrete volume by 30%, and accelerates plastering and MEP trades.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
