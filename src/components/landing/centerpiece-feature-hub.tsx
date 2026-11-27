'use client';

import React from 'react';
import Image from 'next/image';

const SPECIFICATIONS = [
  { label: 'Beam Systems Available', value: 'Prestressed T-Beams & Flat Precast Beams' },
  { label: 'Formwork & Propping', value: 'T-Beams: Zero Formwork · Flat Beams: No Trappers, Fewer Props' },
  { label: 'Cost & Steel Efficiency', value: 'Save up to 30% · Reduced Steel Bar Quantities' },
  { label: 'Design Standard', value: 'Conforms to BS Standard (BS 8110) · C35–C50' },
  { label: 'Comfort & Ceiling Finish', value: 'Sound & Vibration Proof · Level Ceiling Soffit' },
  { label: 'Installation & Labour', value: 'Fast & Easy to Install · Minimum Site Labour' },
];

export function CenterpieceFeatureHub() {
  return (
    <section className="w-full bg-[#F6F5F2] py-20 sm:py-24 lg:py-28 border-t border-[#E4E2DC]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left: Clean Architectural Site Photography */}
          <div className="lg:col-span-6">
            <div className="relative aspect-[16/11] lg:aspect-[5/4] w-full overflow-hidden rounded-[4px] border border-[#E4E2DC] bg-[#ECEAE4]">
              <Image
                src="/visuals/tbeam-site-2.jpg"
                alt="Prestressed inverted T-beams and hollow infill blocks aligned cleanly across residential floor bays"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover object-center"
              />
            </div>
          </div>

          {/* Right: Disciplined Specification Ledger */}
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#095388]">
                Technical Specifications
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#141619] leading-tight">
                Engineered for Residential &amp; Commercial Structures
              </h2>
              <p className="text-[14.5px] text-[#4B5262] leading-relaxed">
                Every T-Beam, Flat Beam, and hollow infill block is cast under strict yard quality control in Ruiru — or combined in hybrid layouts to optimize cost across every room.
              </p>
            </div>

            <dl className="divide-y divide-[#E4E2DC] border-y border-[#E4E2DC]">
              {SPECIFICATIONS.map((spec, idx) => (
                <div
                  key={idx}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-6"
                >
                  <dt className="text-[13px] font-medium text-[#6E7480] shrink-0">
                    {spec.label}
                  </dt>
                  <dd className="text-[13.5px] font-semibold text-[#141619] sm:text-right">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
