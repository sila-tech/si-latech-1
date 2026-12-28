'use client';

import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Truck,
  Clock,
  ShieldCheck,
  Calculator,
  MessageCircle,
  Phone,
  ArrowRight,
} from 'lucide-react';

const WHATSAPP_URL =
  'https://wa.me/254185218251?text=Hi%20SilaPrecast%2C%20I%20would%20like%20a%20quote%20for%20my%20slab.';

const USP_ITEMS = [
  { icon: CheckCircle2, label: 'Save Up to 40% vs. Solid Slab' },
  { icon: Clock, label: '1–2 Day Site Installation' },
  { icon: ShieldCheck, label: 'BS 8110 Certified Precast' },
  { icon: Truck, label: 'Nationwide Delivery from Ruiru' },
];

const PRODUCT_CARDS = [
  {
    title: 'Prestressed T-Beams',
    badge: 'Zero Formwork · ≤ 4.2m Single (Doubled Above)',
    image: '/visuals/meta-1x1/tbeam-site-1.jpg',
    href: '#calculator',
    cta: 'Calculate Now',
  },
  {
    title: 'Flat Precast Beams',
    badge: 'Up to 6.0m Spans · Level Ceiling',
    image: '/visuals/meta-1x1/flat-beam-site-1.jpg',
    href: '#calculator',
    cta: 'Calculate Now',
  },
  {
    title: 'Hollow Pots & Infill Blocks',
    badge: '120mm & 150mm · In Stock',
    image: '/visuals/meta-1x1/flat-beam-site-2.jpg',
    href: '#calculator',
    cta: 'Calculate Now',
  },
  {
    title: 'Wall Panels (House & Fence)',
    badge: 'C-Channels & H-Columns · KES 900/m',
    image: '/visuals/meta-1x1/tbeam-cross-section.jpg',
    href: '#marketplace',
    cta: 'View Wall Panels',
  },
];

const PROJECT_TILES = [
  { title: 'T-Beam Deck', sub: 'Zero Formwork', image: '/visuals/tbeam-site-1.jpg' },
  { title: 'Flat Beam Slab', sub: 'Level Soffit', image: '/visuals/flat-beam-site-1.jpg' },
  { title: 'Full Span View', sub: 'Zero Formwork', image: '/visuals/tbeam-site-2.jpg' },
  { title: 'Hollow Blocks', sub: 'Sound & Heat Proof', image: '/visuals/flat-beam-site-2.jpg' },
];

export function TradeTrustStrip() {
  return (
    <div className="pt-[76px] w-full bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {USP_ITEMS.map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center justify-center sm:justify-start gap-2 text-xs font-semibold text-slate-700">
            <Icon className="h-4 w-4 text-emerald-600 shrink-0" strokeWidth={2} />
            <span className="truncate">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TradeHeroBanner() {
  return (
    <section className="relative w-full min-h-[370px] sm:min-h-[410px] flex items-center overflow-hidden bg-[#0F172A]">
      <img
        src="/visuals/tbeam-site-1.jpg"
        alt="SilaPrecast & EcoSlabs precast beam and block installation in Kenya"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(15, 23, 42, 0.90) 0%, rgba(15, 23, 42, 0.72) 52%, rgba(15, 23, 42, 0.25) 100%)',
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto w-full px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-xl space-y-4">
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-white leading-[1.12]">
            Kenya&apos;s Trusted Precast Slab &amp; Beam Specialists
          </h1>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            Prestressed T-Beams, Flat Beams, Hollow Pots / Hollow Blocks &amp; Precast Wall Panels — delivered nationwide from Ruiru.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href="#calculator"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-colors"
            >
              <Calculator className="h-4 w-4" />
              Calculate Your Slab
            </a>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/30 text-sm font-bold backdrop-blur-xs transition-colors"
            >
              <MessageCircle className="h-4 w-4 text-emerald-400" />
              WhatsApp a Technician
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function TradeProductCalculators() {
  return (
    <section className="w-full bg-white py-12 sm:py-16 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-1.5">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Take the Guesswork Out of Your Slab Order
          </h2>
          <p className="text-sm text-slate-600">
            Choose a precast system below to calculate quantities and download your quote in seconds.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PRODUCT_CARDS.map((card) => (
            <div
              key={card.title}
              className="group bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md hover:border-[#095388]/40 transition-all flex flex-col"
            >
              <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                <img
                  src={card.image}
                  alt={card.title}
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                  <Truck className="h-3 w-3" />
                  {card.badge}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
                <a
                  href={card.href}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-[#095388] hover:bg-[#073F68] text-white text-xs font-bold transition-colors"
                >
                  {card.cta}
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>

        <div className="text-center">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg border border-slate-300 hover:border-[#095388] text-xs font-bold text-slate-700 hover:text-[#095388] transition-colors"
          >
            View All Precast Systems &amp; Specs
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function TradeConsultationAndProjects() {
  return (
    <>
      {/* Clean Consultation Banner (FirstFence Style) */}
      <section className="w-full bg-slate-100 border-y border-slate-200 py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Not sure whether to use Flat Beams or T-Beams?
            </h2>
            <p className="text-sm text-slate-600">
              Send your house plan or measurements on WhatsApp and our technician will advise you free.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="tel:+254185218251"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-slate-900 text-sm font-bold hover:border-[#095388] transition-colors"
            >
              <Phone className="h-4 w-4 text-[#095388]" />
              0185 218 251
            </a>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp Now
            </a>
            <a
              href="#inspection"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#095388] hover:bg-[#073F68] text-white text-sm font-bold transition-colors"
            >
              Book Site Visit
            </a>
          </div>
        </div>
      </section>

      {/* Clean Visual Project Tiles (No Dense Copy) */}
      <section className="w-full bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Recent Kenyan Installations
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Real slabs delivered and installed across Nairobi, Kiambu, Thika, Nyeri, Meru, Nakuru &amp; beyond.
              </p>
            </div>
            <Link
              href="/portfolio"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#095388] hover:underline shrink-0"
            >
              View Portfolio <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {PROJECT_TILES.map((tile) => (
              <Link
                key={tile.title}
                href="/portfolio"
                className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-900"
              >
                <img
                  src={tile.image}
                  alt={tile.title}
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(15,23,42,0) 40%, rgba(15,23,42,0.85) 100%)',
                  }}
                />
                <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                  <p className="text-sm sm:text-base font-extrabold leading-tight">{tile.title}</p>
                  <p className="text-[11px] text-slate-200 font-medium">{tile.sub}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
