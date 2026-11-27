'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

const PRODUCTS = [
  {
    spec: 'Spans up to 6.5m · Self-Supporting',
    title: 'Prestressed Inverted T-Beams',
    caption: 'Heavy-duty factory-cast structural ribs eliminating timber propping on wide spans.',
    image: '/visuals/real-tbeam-system.jpg',
    whatsappMessage: 'Hello SilaPrecast & EcoSlabs, I would like to inquire about Prestressed Inverted T-Beams.',
  },
  {
    spec: 'Spans up to 4.0m · Manual Placement',
    title: 'Flat Precast Concrete Beams',
    caption: 'Lightweight prestressed residential beams designed for crane-free handling.',
    image: '/visuals/real-flatbeam-spec.jpg',
    whatsappMessage: 'Hello SilaPrecast & EcoSlabs, I would like to inquire about Flat Precast Concrete Beams.',
  },
  {
    spec: 'Thermal & Acoustic Core · EcoSlab',
    title: 'Hollow Concrete Infill Blocks',
    caption: 'Precision-molded aggregate blocks spanning cleanly between precast beam ribs.',
    image: '/visuals/real-hollow-blocks.jpg',
    whatsappMessage: 'Hello SilaPrecast & EcoSlabs, I would like to inquire about Hollow Concrete Infill Blocks.',
  },
  {
    spec: 'Supply, Layout & Site Supervision',
    title: 'Turnkey Suspended Slab Systems',
    caption: 'Complete floor package including beam schedules, delivery, and engineer sign-off.',
    image: '/visuals/real-turnkey-slab.jpg',
    whatsappMessage: 'Hello SilaPrecast & EcoSlabs, I would like to inquire about a complete Turnkey Precast Slab System.',
  },
];

export function VisualProductGrid() {
  return (
    <section id="products" className="w-full bg-[#F6F5F2] py-20 sm:py-24 lg:py-28 scroll-mt-[76px]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
        {/* Editorial Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E4E2DC] pb-8">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#095388]">
              Precast Systems
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#141619]">
              Core Structural Components
            </h2>
          </div>

          <Link
            href="/products"
            className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#141619] hover:text-[#095388] transition-colors shrink-0"
          >
            <span>View Full Product Catalog</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </div>

        {/* 2x2 Architectural Editorial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
          {PRODUCTS.map((prod, idx) => {
            const waUrl = `https://wa.me/254185218251?text=${encodeURIComponent(prod.whatsappMessage)}`;

            return (
              <article
                key={idx}
                className="bg-white border border-[#E4E2DC] rounded-[4px] overflow-hidden group flex flex-col"
              >
                {/* Clean Full-Bleed Photograph */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#ECEAE4]">
                  <Image
                    src={prod.image}
                    alt={prod.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                </div>

                {/* Crisp Editorial Caption Below */}
                <div className="p-6 sm:p-7 flex flex-col flex-1 justify-between space-y-5">
                  <div className="space-y-2">
                    <p className="font-code text-[11px] uppercase tracking-[0.1em] text-[#6E7480]">
                      {prod.spec}
                    </p>
                    <h3 className="text-xl font-semibold tracking-[-0.015em] text-[#141619]">
                      {prod.title}
                    </h3>
                    <p className="text-[13.5px] leading-relaxed text-[#4B5262]">
                      {prod.caption}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E4E2DC] flex items-center justify-between gap-4">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#095388] hover:text-[#073F68] transition-colors"
                    >
                      <span>Inquire via WhatsApp</span>
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </a>

                    <a
                      href="#calculator"
                      className="text-[13px] font-medium text-[#6E7480] hover:text-[#141619] transition-colors"
                    >
                      Estimate Cost &rarr;
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
