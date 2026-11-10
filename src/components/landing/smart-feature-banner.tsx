'use client';

import React from 'react';
import Image from 'next/image';

export function SmartFeatureBanner() {
  return (
    <section className="relative w-full min-h-[75vh] flex items-end overflow-hidden bg-black py-16 px-6 sm:px-12 lg:px-16">
      {/* Full-Width Visual Background Image */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/hero-tbeams/tbeam-hero-4.webp"
          alt="Architectural Precast Concrete Structural Slab Grid"
          fill
          sizes="100vw"
          className="object-cover object-center scale-102"
        />
        {/* Subtle dark gradient to anchor the statement */}
        <div className="absolute inset-0 bg-gradient-to-tr from-black/90 via-black/40 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/30" />
      </div>

      {/* Single Bold 2-Line Uppercase Statement Anchored to Bottom-Left Corner */}
      <div className="relative z-10 max-w-4xl space-y-2">
        <h2 className="text-3xl sm:text-5xl md:text-6xl font-black uppercase tracking-tight text-white leading-tight">
          THE FUTURE OF KENYAN CONSTRUCTION.
        </h2>
        <p className="text-xl sm:text-3xl md:text-4xl font-black uppercase tracking-tight text-amber-400 leading-tight">
          CAST WITH MILLIMETER PRECISION. DELIVERED NATIONWIDE.
        </p>
      </div>
    </section>
  );
}
