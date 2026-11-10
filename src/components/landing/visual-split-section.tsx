'use client';

import React from 'react';
import Image from 'next/image';

export function VisualSplitSection() {
  return (
    <section id="comparison" className="w-full min-h-[70vh] grid grid-cols-1 md:grid-cols-2 scroll-mt-[60px] bg-black">
      
      {/* Panel 1: Conventional Slab (Before / Traditional) */}
      <div className="relative min-h-[50vh] md:min-h-[70vh] overflow-hidden group">
        <Image
          src="/hero-tbeams/tbeam-hero-2.webp"
          alt="Conventional Timber Shuttered Slab Construction"
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover object-center grayscale contrast-125 transition-transform duration-700 group-hover:scale-105"
        />
        {/* Dark Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/85 via-black/45 to-black/85" />

        {/* Top-Left Overlay (Mode label, Headline, 1 Short Sentence) */}
        <div className="absolute top-10 left-8 sm:top-14 sm:left-12 max-w-md space-y-2.5 z-10">
          <span className="text-[11px] font-black uppercase tracking-[0.25em] text-red-400 block">
            CONVENTIONAL IN-SITU
          </span>
          <h3 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white leading-tight">
            WEEKS OF TIMBER PROPPING
          </h3>
          <p className="text-xs sm:text-sm font-medium text-slate-300 leading-relaxed">
            Heavy timber wastage, sagging deflection risks, and 28-day curing delays.
          </p>
        </div>
      </div>

      {/* Panel 2: SI-LATECH Precast Slab (After / Advanced) */}
      <div className="relative min-h-[50vh] md:min-h-[70vh] overflow-hidden group border-t md:border-t-0 md:border-l border-white/10">
        <Image
          src="/hero-tbeams/tbeam-hero-1.webp"
          alt="SI-LATECH Modern Precast Ribbed Slab Installation"
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover object-center transition-transform duration-700 group-hover:scale-105"
        />
        {/* Vibrant Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/85 via-black/40 to-black/85" />

        {/* Top-Left Overlay (Mode label, Headline, 1 Short Sentence) */}
        <div className="absolute top-10 left-8 sm:top-14 sm:left-12 max-w-md space-y-2.5 z-10">
          <span className="text-[11px] font-black uppercase tracking-[0.25em] text-emerald-400 block">
            SI-LATECH PRECAST SYSTEM
          </span>
          <h3 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white leading-tight">
            SAME-DAY WALKABLE SLAB
          </h3>
          <p className="text-xs sm:text-sm font-medium text-amber-300/90 leading-relaxed">
            Zero timber shuttering, immediate working deck, and 40% overall cost savings.
          </p>
        </div>
      </div>

    </section>
  );
}
