'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, ShieldCheck, Layers } from 'lucide-react';

type HeroSystem = 'tbeam' | 'flat';

const HERO_SYSTEMS: Record<
  HeroSystem,
  {
    label: string;
    badge: string;
    summary: string;
    image: string;
    imageAlt: string;
    caption: string;
  }
> = {
  tbeam: {
    label: 'Prestressed T-Beams',
    badge: 'Zero Formwork',
    summary: '100% self-supporting inverted T-beams — zero formwork, zero trappers, and zero deck props needed.',
    image: '/visuals/tbeam-site-1.jpg',
    imageAlt: 'SilaPrecast & EcoSlabs prestressed inverted T-beams and hollow infill blocks installed with zero formwork',
    caption: 'T-Beams · Zero Formwork',
  },
  flat: {
    label: 'Flat Precast Beams',
    badge: 'No Trappers · Fewer Props',
    summary: 'Uses light propping formwork only — eliminates trappers completely with far fewer props than traditional slabs.',
    image: '/visuals/flat-beam-site-1.jpg',
    imageAlt: 'SilaPrecast & EcoSlabs flat precast concrete beams and hollow blocks installed without trappers',
    caption: 'Flat Beams · No Trappers',
  },
};

const ECOSLAB_ADVANTAGES = [
  {
    title: 'Fewer props & eliminate use of Trappers',
    note: 'Light propping on Flat Beams · Zero formwork on T-Beams',
  },
  {
    title: 'Sound and Vibration Proof',
    note: 'Hollow-core acoustic & thermal mass across every floor',
  },
  {
    title: 'Fast and Easy to Install',
    note: 'Factory-cut elements ready to lay in 1–2 days',
  },
  {
    title: 'Minimum Labour on Site',
    note: 'Crane-free manual placement & no complex carpentry',
  },
  {
    title: 'Level Ceiling',
    note: 'Uniform flush soffit ready for direct plaster skimming',
  },
  {
    title: 'Reduced Steel Bar Quantities',
    note: 'Prestressing built in at the factory — cut site rebar drastically',
  },
  {
    title: 'Conforms to the BS Standard',
    note: 'Factory-cured C35–C50 engineered to BS 8110',
  },
];

export function UltraVisualHero() {
  const [activeSystem, setActiveSystem] = useState<HeroSystem>('tbeam');
  const current = HERO_SYSTEMS[activeSystem];

  return (
    <section className="relative w-full mt-[76px] min-h-[calc(100vh-76px)] py-14 sm:py-16 lg:py-20 flex items-center overflow-hidden bg-[#0E141A]">
      {/* Full-Bleed Authentic Site Photography (T-Beam / Flat Beam Toggle) */}
      <div className="absolute inset-0 z-0">
        <Image
          key={current.image}
          src={current.image}
          alt={current.imageAlt}
          fill
          priority
          sizes="100vw"
          className="object-cover object-center transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#091017]/95 via-[#091017]/84 to-[#091017]/60" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#091017]/85 via-transparent to-[#091017]/35" />
      </div>

      {/* Main 2-Column Editorial Hero */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: EcoSlabs Headline, Dual Systems & CTAs */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[4px] bg-white/10 border border-white/20 backdrop-blur-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
              <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-white/95">
                SilaPrecast &amp; EcoSlabs &middot; T-Beams &amp; Flat Beams
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="text-4xl sm:text-5xl lg:text-[60px] font-bold tracking-[-0.025em] text-white leading-[1.05]">
                Build Faster.{' '}
                <span className="text-[#38BDF8]">Save More!</span>
              </h1>
              <p className="text-lg sm:text-xl font-semibold text-white/95">
                Save up to 30% on slab cost and installation.
              </p>
              <p className="text-[14.5px] sm:text-[15.5px] font-normal text-white/80 max-w-xl leading-relaxed">
                We manufacture and supply both <strong className="text-white font-semibold">Prestressed T-Beams</strong> and{' '}
                <strong className="text-white font-semibold">Flat Precast Beams</strong> with hollow infill blocks across Kenya — engineered for faster, cleaner, BS-compliant suspended slabs.
              </p>
            </div>

            {/* Interactive System Comparison Cards (Switches Hero Photo) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              {(['tbeam', 'flat'] as HeroSystem[]).map((key) => {
                const sys = HERO_SYSTEMS[key];
                const isSelected = activeSystem === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveSystem(key)}
                    className={`text-left p-4 rounded-[6px] border transition-all duration-200 backdrop-blur-sm ${
                      isSelected
                        ? 'bg-[#095388]/85 border-[#38BDF8] shadow-lg ring-1 ring-[#38BDF8]/40'
                        : 'bg-[#0E161E]/70 border-white/20 hover:bg-[#0E161E]/85 hover:border-white/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[13.5px] font-bold text-white flex items-center gap-1.5">
                        <Layers className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" />
                        {sys.label}
                      </span>
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-[0.06em] px-2 py-0.5 rounded-[3px] shrink-0 ${
                          isSelected
                            ? 'bg-white text-[#095388]'
                            : 'bg-white/15 text-white/90'
                        }`}
                      >
                        {sys.badge}
                      </span>
                    </div>
                    <p className="text-[12px] leading-relaxed text-white/85">
                      {sys.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Primary CTAs */}
            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <a
                href="#calculator"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-[4px] bg-white text-[#141619] hover:bg-[#F6F5F2] text-[13.5px] font-semibold transition-colors duration-200 shadow-sm"
              >
                <span>Calculate Your Slab</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </a>

              <Link
                href="/products"
                className="inline-flex items-center px-6 py-3.5 rounded-[4px] border border-white/75 text-white hover:bg-white hover:text-[#141619] text-[13.5px] font-medium transition-colors duration-200"
              >
                Compare T-Beams &amp; Flat Beams
              </Link>
            </div>
          </div>

          {/* Right Column: EcoSlabs 7-Point Advantage Ledger */}
          <div className="lg:col-span-5">
            <div className="bg-[#0B131B]/92 backdrop-blur-md border border-white/20 rounded-[6px] p-6 sm:p-7 space-y-5 shadow-2xl">
              <div className="flex items-baseline justify-between gap-4 border-b border-white/15 pb-4">
                <div>
                  <p className="font-code text-[11px] font-medium uppercase tracking-[0.16em] text-[#7DD3FC]">
                    EcoSlabs Advantage
                  </p>
                  <h2 className="text-lg sm:text-xl font-semibold text-white mt-0.5">
                    7 Reasons Builders Switch
                  </h2>
                </div>
                <span className="font-code text-xs font-semibold text-white bg-[#095388] border border-[#38BDF8]/50 px-2.5 py-1 rounded-[3px] shrink-0">
                  Save 30%
                </span>
              </div>

              <ol className="space-y-3">
                {ECOSLAB_ADVANTAGES.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#38BDF8]/15 text-[#38BDF8]">
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.25} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-white leading-snug">
                        {idx + 1}. {item.title}
                      </p>
                      <p className="text-[11.5px] text-white/65 leading-snug mt-0.5">
                        {item.note}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              {/* Active Photo Indicator */}
              <div className="pt-3.5 border-t border-white/15 flex items-center justify-between gap-3 text-[11px] text-white/75">
                <span className="font-code truncate">{current.caption}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveSystem('tbeam')}
                    className={`px-2 py-0.5 rounded-[3px] text-[10px] font-medium transition-colors ${
                      activeSystem === 'tbeam'
                        ? 'bg-white text-[#141619]'
                        : 'bg-white/10 text-white/80 hover:bg-white/20'
                    }`}
                  >
                    T-Beam
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSystem('flat')}
                    className={`px-2 py-0.5 rounded-[3px] text-[10px] font-medium transition-colors ${
                      activeSystem === 'flat'
                        ? 'bg-white text-[#141619]'
                        : 'bg-white/10 text-white/80 hover:bg-white/20'
                    }`}
                  >
                    Flat Beam
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
