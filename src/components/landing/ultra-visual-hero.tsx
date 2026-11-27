'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export function UltraVisualHero() {
  return (
    <section className="relative w-full mt-[76px] h-[calc(100vh-76px)] min-h-[560px] max-h-[840px] overflow-hidden bg-[#141619]">
      {/* Full-Bleed Architectural Photograph */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/visuals/hero-architectural-slab.jpg"
          alt="SI-LATECH precast concrete beam and block suspended floor slab installation"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        {/* Restrained directional scrim for clean text legibility while preserving full photographic clarity */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E1318]/80 via-[#0E1318]/40 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0E1318]/50 via-transparent to-transparent" />
      </div>

      {/* Editorial Left-Aligned Lockup */}
      <div className="relative z-10 h-full max-w-7xl mx-auto px-5 sm:px-8 flex flex-col justify-end pb-16 sm:pb-24 lg:justify-center lg:pb-0">
        <div className="max-w-2xl space-y-5">
          <p className="text-[11px] sm:text-xs font-medium uppercase tracking-[0.2em] text-white/80">
            Precast Concrete Systems &middot; Ruiru, Kenya
          </p>

          <h1 className="text-4xl sm:text-5xl lg:text-[58px] font-semibold tracking-[-0.025em] text-white leading-[1.06]">
            Engineered Precast Suspended Floor Slabs.
          </h1>

          <p className="text-[15px] sm:text-lg font-normal text-white/85 max-w-xl leading-relaxed">
            Factory-cast prestressed concrete beams and hollow infill blocks built for faster, cleaner, timber-free construction across Kenya.
          </p>

          <div className="pt-3 flex flex-wrap items-center gap-3.5">
            <a
              href="#calculator"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-[4px] bg-white text-[#141619] hover:bg-[#F6F5F2] text-[13.5px] font-semibold transition-colors duration-200"
            >
              <span>Calculate Your Slab</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </a>

            <Link
              href="/products"
              className="inline-flex items-center px-6 py-3.5 rounded-[4px] border border-white/75 text-white hover:bg-white hover:text-[#141619] text-[13.5px] font-medium transition-colors duration-200"
            >
              Explore Systems
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
