'use client';

import React from 'react';
import Link from 'next/link';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="w-full bg-[#141619] text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand Summary */}
          <div className="lg:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <div className="h-9 w-9 flex items-center justify-center shrink-0">
                <img
                  src="/logo-mark.png"
                  alt="SilaPrecast & EcoSlabs"
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="text-base font-semibold tracking-[-0.02em] text-white">
                SilaPrecast &amp; EcoSlabs
              </span>
            </Link>
            <p className="text-[13px] leading-relaxed text-[#9CA3AF] max-w-xs">
              Manufacturer of prestressed precast concrete beams and hollow infill blocks for suspended floor slabs across Kenya.
            </p>
          </div>

          {/* Precast Systems */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#9CA3AF]">
              Systems
            </h3>
            <ul className="space-y-2.5 text-[13px] text-[#D1D5DB]">
              <li>
                <Link href="/ecoslabs-kenya" className="hover:text-white transition-colors">
                  EcoSlabs Kenya
                </Link>
              </li>
              <li>
                <Link href="/t-beams-kenya" className="hover:text-white transition-colors">
                  Prestressed T-Beams Kenya
                </Link>
              </li>
              <li>
                <Link href="/flat-precast-beams-kenya" className="hover:text-white transition-colors">
                  Flat Precast Beams Kenya
                </Link>
              </li>
              <li>
                <Link href="/hollow-pots-kenya" className="hover:text-white transition-colors">
                  Hollow Pots &amp; Hollow Blocks
                </Link>
              </li>
              <li>
                <Link href="/precast-wall-panels-kenya" className="hover:text-white transition-colors">
                  Precast Wall Panels &amp; Fences
                </Link>
              </li>
              <li>
                <Link href="/products" className="hover:text-white transition-colors">
                  Full Product Catalog
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Tools */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#9CA3AF]">
              Navigation
            </h3>
            <ul className="space-y-2.5 text-[13px] text-[#D1D5DB]">
              <li>
                <Link href="/#calculator" className="hover:text-white transition-colors">
                  Material Calculator
                </Link>
              </li>
              <li>
                <Link href="/portfolio" className="hover:text-white transition-colors">
                  Projects
                </Link>
              </li>
              <li>
                <Link href="/#inspection" className="hover:text-white transition-colors">
                  Site Inspection
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Factory & Contact */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#9CA3AF]">
              Ruiru Yard &amp; Desk
            </h3>
            <ul className="space-y-2.5 text-[13px] text-[#D1D5DB]">
              <li>Behind Rubis Petrol Station, Ruiru</li>
              <li>
                <a href="tel:+254185218251" className="hover:text-white transition-colors tabular-nums">
                  +254 185 218 251
                </a>
              </li>
              <li>
                <a href="mailto:sales@silaprecast.co.ke" className="hover:text-white transition-colors">
                  sales@silaprecast.co.ke
                </a>
              </li>
              <li className="text-[#9CA3AF]">Mon – Sat, 8:00 AM – 5:00 PM</li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Row */}
        <div className="mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9CA3AF]">
          <p>© {year} SilaPrecast &amp; EcoSlabs Ltd. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link
              href="/partner/login"
              className="hover:text-white transition-colors"
            >
              Partner &amp; Staff Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
