'use client';

import React from 'react';
import Image from 'next/image';
import { Zap, ShieldCheck, Layers, Truck } from 'lucide-react';

export function EcosystemBanner() {
  const ecosystemItems = [
    {
      icon: Zap,
      label: '70% FASTER SLAB CASTING',
    },
    {
      icon: ShieldCheck,
      label: '50-YEAR STRUCTURAL LIFESPAN',
    },
    {
      icon: Layers,
      label: '30% REDUCED CONCRETE VOLUME',
    },
    {
      icon: Truck,
      label: 'DIRECT JOB-SITE FACTORY SUPPLY',
    },
  ];

  return (
    <section id="ecosystem" className="relative w-full min-h-[90vh] flex flex-col justify-between overflow-hidden bg-black py-20 px-6 sm:px-12 scroll-mt-[60px]">
      {/* Full-Screen Architectural Background Image */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/hero-tbeams/tbeam-hero-2.webp"
          alt="SI-LATECH Precast Slab Ecosystem"
          fill
          sizes="100vw"
          className="object-cover object-center scale-102"
        />
        {/* Cinematic gradient overlay */}
        <div className="absolute inset-0 bg-black/55 backdrop-brightness-90" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-black/70" />
      </div>

      {/* Top-Center: Bold Uppercase Title + 1-Line Subtitle */}
      <div className="relative z-10 max-w-4xl mx-auto text-center space-y-3 pt-6">
        <h2 className="text-3xl sm:text-5xl md:text-6xl font-black uppercase tracking-tight text-white leading-tight">
          PRECISION PRECAST ECOSYSTEM
        </h2>
        <p className="text-sm sm:text-lg md:text-xl font-bold uppercase italic tracking-wider text-slate-300">
          REVOLUTIONARY SUSPENDED FLOOR SLABS FOR EAST AFRICAN ARCHITECTURE
        </p>
      </div>

      {/* Bottom: 4 Borderless Outline Icons Floating Across Screen Width */}
      <div className="relative z-10 max-w-7xl mx-auto w-full pt-16 pb-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-4 items-center justify-items-center">
          {ecosystemItems.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div 
                key={idx} 
                className="flex flex-col items-center text-center space-y-4 group transition-transform hover:-translate-y-1"
              >
                {/* Borderless circular outline icon */}
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border border-white/70 flex items-center justify-center text-white transition-all duration-300 group-hover:border-amber-400 group-hover:text-amber-400 group-hover:scale-110 shadow-lg bg-black/20 backdrop-blur-xs">
                  <Icon className="w-7 h-7 sm:w-8 sm:h-8 stroke-[1.5]" />
                </div>

                {/* 3-to-5 word label only (no card borders, zero description text) */}
                <span className="text-xs sm:text-sm font-black uppercase tracking-widest text-white max-w-[200px] leading-snug">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
