'use client';

import React from 'react';
import Image from 'next/image';
import { 
  Flame, 
  Ruler, 
  ShieldAlert, 
  TreePine, 
  FastForward, 
  Anchor 
} from 'lucide-react';

export function CenterpieceFeatureHub() {
  const leftCallouts = [
    { title: 'FACTORY STEAM-CURED C35', icon: Flame },
    { title: 'LASER-CALIBRATED SPANS', icon: Ruler },
    { title: 'FIRE & ACOUSTIC RATED', icon: ShieldAlert },
  ];

  const rightCallouts = [
    { title: 'ZERO TIMBER PROPPING', icon: TreePine },
    { title: 'CRANELESS RAPID ASSEMBLY', icon: FastForward },
    { title: 'SEISMIC REINFORCED CHANNELS', icon: Anchor },
  ];

  return (
    <section className="w-full bg-[#ededed] text-slate-900 py-24 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <div className="max-w-7xl mx-auto space-y-16">
        
        {/* Section Header */}
        <div className="text-center space-y-2">
          <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-slate-950">
            ENGINEERING SPECIFICATIONS
          </h2>
          <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-slate-500">
            INDUSTRIAL METRICS BACKED BY STRUCTURAL CERTIFICATION
          </p>
        </div>

        {/* 3-Column Grid: Left Callouts, Centerpiece, Right Callouts */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          
          {/* Left Column (3 Items) */}
          <div className="lg:col-span-4 flex flex-col justify-center space-y-8">
            {leftCallouts.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div key={idx} className="relative group">
                  {/* Thin horizontal hairline divider above */}
                  <div className="w-full h-px bg-slate-300" />
                  
                  <div className="py-6 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full border border-slate-900 flex items-center justify-center text-slate-950 shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:bg-slate-950 group-hover:text-white">
                      <Icon size={20} className="stroke-[1.8]" />
                    </div>
                    {/* 2-to-4 word bold title only (zero paragraph text) */}
                    <span className="text-sm sm:text-base font-black uppercase tracking-wider text-slate-950 leading-tight">
                      {item.title}
                    </span>
                  </div>

                  {/* Thin horizontal hairline divider below */}
                  <div className="w-full h-px bg-slate-300" />
                </div>
              );
            })}
          </div>

          {/* Center Column: Centerpiece Card Framed by Soft Concentric Aura Rings */}
          <div className="lg:col-span-4 flex items-center justify-center relative py-6">
            
            {/* Concentric Aura Rings */}
            <div className="absolute w-[360px] h-[360px] sm:w-[440px] sm:h-[440px] rounded-full border border-slate-300/80 pointer-events-none animate-pulse" />
            <div className="absolute w-[300px] h-[300px] sm:w-[370px] sm:h-[370px] rounded-full border border-slate-400/60 pointer-events-none" />
            <div className="absolute w-[240px] h-[240px] sm:w-[290px] sm:h-[290px] rounded-full border border-amber-500/30 pointer-events-none" />

            {/* Sleek Centerpiece Card */}
            <div className="relative z-10 w-[260px] h-[340px] sm:w-[290px] sm:h-[380px] rounded-3xl bg-slate-950 text-white p-6 shadow-2xl flex flex-col justify-between overflow-hidden border border-slate-800">
              <div className="space-y-2">
                <span className="text-[10px] font-black uppercase tracking-[0.25em] text-amber-500 block">
                  PRECISION CAST
                </span>
                <h4 className="text-xl font-black uppercase tracking-tight text-white leading-tight">
                  SI-LATECH C35 PRECAST
                </h4>
              </div>

              <div className="relative w-full h-[180px] rounded-2xl overflow-hidden my-auto border border-white/10">
                <Image
                  src="/hero-tbeams/tbeam-hero-3.webp"
                  alt="SI-LATECH Precast Beam Cross Section"
                  fill
                  className="object-cover"
                />
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  STANDARD BS 8110
                </span>
                <span className="text-[10px] font-black text-amber-400 tracking-wider">
                  CERTIFIED
                </span>
              </div>
            </div>

          </div>

          {/* Right Column (3 Items) */}
          <div className="lg:col-span-4 flex flex-col justify-center space-y-8">
            {rightCallouts.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div key={idx} className="relative group">
                  {/* Thin horizontal hairline divider above */}
                  <div className="w-full h-px bg-slate-300" />
                  
                  <div className="py-6 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full border border-slate-900 flex items-center justify-center text-slate-950 shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:bg-slate-950 group-hover:text-white">
                      <Icon size={20} className="stroke-[1.8]" />
                    </div>
                    {/* 2-to-4 word bold title only (zero paragraph text) */}
                    <span className="text-sm sm:text-base font-black uppercase tracking-wider text-slate-950 leading-tight">
                      {item.title}
                    </span>
                  </div>

                  {/* Thin horizontal hairline divider below */}
                  <div className="w-full h-px bg-slate-300" />
                </div>
              );
            })}
          </div>

        </div>

      </div>
    </section>
  );
}
