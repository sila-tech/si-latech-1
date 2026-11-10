'use client';

import React from 'react';
import Image from 'next/image';
import { Layers, Box, Building2, Compass } from 'lucide-react';

const PRODUCTS = [
  {
    title: 'PRECAST RIBBED T-BEAMS',
    caption: 'Prestressed steel beams custom cast up to 6.5 meters.',
    icon: Layers,
    image: '/hero-tbeams/tbeam-hero-3.webp',
    whatsappMessage: 'Hello SI-LATECH, I want to inquire about Precast Ribbed T-Beams for my building project.',
  },
  {
    title: 'HOLLOW INFILL ECOSLAB BLOCKS',
    caption: 'Lightweight high-density aggregate blocks for thermal slab insulation.',
    icon: Box,
    image: '/hero-tbeams/tbeam-hero-4.webp',
    whatsappMessage: 'Hello SI-LATECH, I want to inquire about Hollow Infill EcoSlab Blocks.',
  },
  {
    title: 'PRECAST COLUMNS & BEAMS',
    caption: 'Factory steam-cured heavy structural columns ready for installation.',
    icon: Building2,
    image: '/beam-block-finished.jpg',
    whatsappMessage: 'Hello SI-LATECH, I want to inquire about Precast Structural Columns & Beams.',
  },
  {
    title: 'PRECAST BALCONIES & CANTILEVERS',
    caption: 'Custom trapezoid tapering cantilever slabs engineered with precision.',
    icon: Compass,
    image: '/beam-block-real.jpg',
    whatsappMessage: 'Hello SI-LATECH, I want to inquire about Precast Balconies & Cantilever Slabs.',
  },
];

export function VisualProductGrid() {
  return (
    <section id="products" className="w-full bg-[#0a0d14] py-20 px-4 sm:px-6 lg:px-8 scroll-mt-[60px]">
      <div className="max-w-7xl mx-auto space-y-12">
        
        {/* Section Heading */}
        <div className="text-center space-y-2">
          <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
            CORE STRUCTURAL PRODUCTS
          </h2>
          <p className="text-sm sm:text-base font-bold uppercase italic tracking-widest text-slate-400">
            ENGINEERED CONCRETE SYSTEMS DELIVERED ACROSS KENYA
          </p>
        </div>

        {/* 2x2 Visual Product Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {PRODUCTS.map((prod, idx) => {
            const Icon = prod.icon;
            const waUrl = `https://wa.me/254185218251?text=${encodeURIComponent(prod.whatsappMessage)}`;

            return (
              <div
                key={idx}
                className="relative h-[420px] rounded-2xl overflow-hidden group shadow-2xl transition-transform duration-500 hover:-translate-y-1.5"
              >
                {/* Full-Bleed Product Photo */}
                <Image
                  src={prod.image}
                  alt={prod.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-108"
                />

                {/* Smooth Bottom Dark Gradient */}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors duration-500" />

                {/* Only 4 Elements Anchored to the Bottom-Left */}
                <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 space-y-3 z-10">
                  
                  {/* 1. Circular Outline Icon */}
                  <div className="w-12 h-12 rounded-full border border-white/80 flex items-center justify-center text-white bg-black/30 backdrop-blur-xs transition-colors duration-300 group-hover:border-amber-400 group-hover:text-amber-400">
                    <Icon className="w-5 h-5 stroke-[1.8]" />
                  </div>

                  {/* 2. Bold Product Title */}
                  <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white leading-tight">
                    {prod.title}
                  </h3>

                  {/* 3. Single 1-Line Caption (Max 10 Words) */}
                  <p className="text-xs sm:text-sm font-medium text-slate-300 line-clamp-1">
                    {prod.caption}
                  </p>

                  {/* 4. Pill Action Button */}
                  <div className="pt-1">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center px-6 py-2.5 rounded-full border border-white bg-transparent text-white text-xs font-black uppercase tracking-widest transition-all duration-300 hover:bg-white hover:text-black hover:scale-105 active:scale-95 shadow-md"
                    >
                      Inquire Now
                    </a>
                  </div>

                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
