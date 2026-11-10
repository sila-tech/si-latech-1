'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Phone, Menu, X, ArrowUpRight } from 'lucide-react';

const HOTLINE_DISPLAY = '0185218251';
const HOTLINE_TEL = '+254185218251';
const WHATSAPP_URL = `https://wa.me/254185218251?text=${encodeURIComponent('Hello SI-LATECH, I would like to inquire about your Precast Slab Systems.')}`;

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-[60px] bg-white border-b border-slate-200/90 shadow-xs">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        
        {/* Left: Brand Logo + Wordmark */}
        <Link href="/" className="flex items-center gap-3 shrink-0 group">
          <img 
            src="/logo.png" 
            alt="SI-LATECH Logo" 
            className="h-9 w-9 object-contain transition-transform group-hover:scale-105" 
          />
          <div className="flex flex-col">
            <span className="text-lg font-black tracking-tighter text-slate-950 uppercase leading-none">
              SI-LATECH
            </span>
            <span className="text-[8px] font-black uppercase tracking-[0.25em] text-amber-600 leading-tight">
              Precast Systems
            </span>
          </div>
        </Link>

        {/* Center: 3-4 Minimal Anchor Links */}
        <nav className="hidden md:flex items-center gap-8">
          <a 
            href="#products" 
            className="text-xs font-bold uppercase tracking-wider text-slate-700 hover:text-black transition-colors"
          >
            Products
          </a>
          <a 
            href="#ecosystem" 
            className="text-xs font-bold uppercase tracking-wider text-slate-700 hover:text-black transition-colors"
          >
            Ecosystem
          </a>
          <a 
            href="#comparison" 
            className="text-xs font-bold uppercase tracking-wider text-slate-700 hover:text-black transition-colors"
          >
            Comparison
          </a>
          <a 
            href="#calculator" 
            className="text-xs font-bold uppercase tracking-wider text-slate-700 hover:text-black transition-colors"
          >
            Estimator
          </a>
          <a 
            href="#inspection" 
            className="text-xs font-bold uppercase tracking-wider text-slate-700 hover:text-black transition-colors"
          >
            Inspection
          </a>
        </nav>

        {/* Right: Bold Hotline + Country Flag/Label */}
        <div className="hidden lg:flex items-center gap-4">
          <a 
            href={`tel:${HOTLINE_TEL}`} 
            className="flex items-center gap-2 text-xs font-black tracking-wide text-slate-950 hover:text-amber-600 transition-colors"
          >
            <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
              TELEPHONE HOTLINE:
            </span>
            <span className="underline underline-offset-4 decoration-amber-500 font-black">
              {HOTLINE_DISPLAY}
            </span>
          </a>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-black text-slate-800">
            <span>🇰🇪</span>
            <span className="tracking-wider">KENYA</span>
          </div>
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex md:hidden items-center gap-2">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1 rounded-full bg-[#25D366] text-white text-xs font-bold flex items-center gap-1 shadow-xs"
          >
            Chat
          </a>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle mobile menu"
            className="p-1.5 text-slate-800 hover:text-black rounded-lg"
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-6 py-4 space-y-3 shadow-lg">
          <a 
            href="#products" 
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-bold uppercase tracking-wider text-slate-800"
          >
            Products
          </a>
          <a 
            href="#ecosystem" 
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-bold uppercase tracking-wider text-slate-800"
          >
            Ecosystem
          </a>
          <a 
            href="#comparison" 
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-bold uppercase tracking-wider text-slate-800"
          >
            Comparison
          </a>
          <a 
            href="#calculator" 
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-bold uppercase tracking-wider text-slate-800"
          >
            Material Estimator
          </a>
          <a 
            href="#inspection" 
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-bold uppercase tracking-wider text-slate-800"
          >
            Request Inspection
          </a>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-bold">HOTLINE:</span>
            <a href={`tel:${HOTLINE_TEL}`} className="font-black text-slate-950">
              {HOTLINE_DISPLAY} 🇰🇪
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
