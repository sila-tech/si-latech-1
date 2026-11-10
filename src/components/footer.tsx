'use client';

import React from 'react';
import Link from 'next/link';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="w-full bg-black text-white border-t border-white/10 py-5 px-6 sm:px-12">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
        
        {/* Left: Brand Logo + Copyright */}
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="SI-LATECH Logo" className="h-6 w-6 object-contain" />
          <span className="font-black uppercase tracking-wider text-white">
            SI-LATECH PRECAST LTD
          </span>
          <span className="text-slate-500">© {year}</span>
        </div>

        {/* Center: Hotline & Email */}
        <div className="flex flex-wrap items-center justify-center gap-6 text-slate-300 font-semibold tracking-wide">
          <a href="tel:+254185218251" className="hover:text-amber-400 transition-colors">
            HOTLINE: 0185218251
          </a>
          <span className="text-slate-700 hidden sm:inline">|</span>
          <a href="mailto:info@si-latech.com" className="hover:text-amber-400 transition-colors">
            info@si-latech.com
          </a>
          <span className="text-slate-700 hidden sm:inline">|</span>
          <span className="text-slate-400">RUIRU, KENYA</span>
        </div>

        {/* Right: Partner Portal Link */}
        <div className="flex items-center gap-4">
          <Link
            href="/partner/login"
            className="text-slate-400 hover:text-white transition-colors underline underline-offset-4 decoration-slate-700 text-[11px] font-bold uppercase tracking-wider"
          >
            Staff &amp; Partner Portal &rarr;
          </Link>
        </div>

      </div>
    </footer>
  );
}
