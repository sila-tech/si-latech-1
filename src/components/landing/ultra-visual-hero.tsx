'use client';

import React from 'react';
import Image from 'next/image';

export function UltraVisualHero() {
  return (
    <section className="relative w-full h-[calc(100vh-60px)] min-h-[580px] overflow-hidden bg-black mt-[60px]">
      {/* Full-Bleed Background Image with Directional Gradient */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/hero-tbeams/tbeam-hero-1.webp"
          alt="SI-LATECH Precast Suspended Floor Slab Installation"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center scale-105 animate-in fade-in zoom-in-95 duration-1000"
        />
        {/* Subtle dark directional gradient for contrast while preserving 80% visual impact */}
        <div className="absolute inset-0 bg-gradient-to-tr from-black/85 via-black/40 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80" />
      </div>

      {/* Top-Left Overlay: Strict 3 Elements Only */}
      <div className="relative z-10 h-full max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 flex flex-col justify-center">
        <div className="max-w-4xl space-y-5 sm:space-y-6 pt-12 sm:pt-0">
          
          {/* 1. Bold Uppercase Display Headline (40px–68px) */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-black uppercase tracking-tight text-white leading-[1.02]">
            SI-LATECH PRECAST &amp; CONCRETE SYSTEMS
          </h1>

          {/* 2. 1-Line Uppercase Italic Subtitle (16px–24px) */}
          <p className="text-base sm:text-xl md:text-2xl font-bold uppercase italic tracking-wide text-amber-400/95 leading-snug">
            ZERO TIMBER PROPPING. RAPID INSTALLATION. PRECISION STRUCTURAL INTEGRITY.
          </p>

          {/* 3. Single Transparent White-Bordered Pill CTA Button */}
          <div className="pt-2 sm:pt-4">
            <a
              href="#products"
              className="inline-flex items-center justify-center px-8 sm:px-10 py-3.5 sm:py-4 rounded-full border border-white bg-transparent text-white text-xs sm:text-sm font-black uppercase tracking-[0.2em] transition-all duration-300 hover:bg-white hover:text-black hover:scale-105 active:scale-95 shadow-2xl"
            >
              EXPLORE SYSTEMS
            </a>
          </div>

        </div>
      </div>
    </section>
  );
}
