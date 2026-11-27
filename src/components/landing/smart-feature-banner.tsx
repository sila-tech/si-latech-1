'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const FIELD_INSTALLATIONS = [
  {
    src: '/visuals/flat-beam-site-1.jpg',
    title: 'Flat Beam Slab — No Trappers, Fewer Props',
    location: 'Residential Installation',
    position: 'object-center',
  },
  {
    src: '/visuals/tbeam-site-1.jpg',
    title: 'Prestressed T-Beam Deck — Zero Formwork',
    location: 'Multi-Bay Structure',
    position: 'object-center',
  },
  {
    src: '/visuals/flat-beam-site-2.jpg',
    title: 'Flat Beam & Ring Beam Integration',
    location: 'Reduced Steel · BS Standard',
    position: 'object-center',
  },
];

export function SmartFeatureBanner() {
  return (
    <section className="w-full bg-white py-20 sm:py-24 border-t border-[#E4E2DC]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#095388]">
              On Site Across Kenya
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#141619]">
              Recent Flat Beam &amp; T-Beam Installations
            </h2>
          </div>

          <Link
            href="/portfolio"
            className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#141619] hover:text-[#095388] transition-colors"
          >
            <span>Browse Project Portfolio</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </div>

        {/* 3-Column Authentic Site Gallery */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {FIELD_INSTALLATIONS.map((site, idx) => (
            <figure key={idx} className="space-y-3 group">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[4px] border border-[#E4E2DC] bg-[#ECEAE4]">
                <Image
                  src={site.src}
                  alt={`${site.title} — ${site.location}`}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className={`object-cover ${site.position} transition-transform duration-700 ease-out group-hover:scale-[1.03]`}
                />
              </div>
              <figcaption className="flex items-baseline justify-between gap-2">
                <span className="text-[14px] font-semibold text-[#141619]">
                  {site.title}
                </span>
                <span className="text-xs text-[#6E7480] shrink-0">
                  {site.location}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
