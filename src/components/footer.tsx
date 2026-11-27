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
              <div className="h-8 w-8 rounded-[4px] overflow-hidden bg-white flex items-center justify-center shrink-0">
                <img
                  src="/logo.png"
                  alt="SI-LATECH"
                  className="h-full w-full object-contain origin-[50%_43%] scale-[2.15]"
                />
              </div>
              <span className="text-base font-semibold tracking-[-0.02em] text-white">
                SI-LATECH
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
                <Link href="/products" className="hover:text-white transition-colors">
                  Prestressed T-Beams
                </Link>
              </li>
              <li>
                <Link href="/products" className="hover:text-white transition-colors">
                  Flat Precast Beams
                </Link>
              </li>
              <li>
                <Link href="/products" className="hover:text-white transition-colors">
                  Hollow Infill Blocks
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
                  Material Estimator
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
                <a href="mailto:info@si-latech.com" className="hover:text-white transition-colors">
                  info@si-latech.com
                </a>
              </li>
              <li className="text-[#9CA3AF]">Mon – Sat, 8:00 AM – 5:00 PM</li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Row */}
        <div className="mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9CA3AF]">
          <p>© {year} SI-LATECH Precast Ltd. All rights reserved.</p>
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
