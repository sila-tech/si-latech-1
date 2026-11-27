'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Phone, Menu, X } from 'lucide-react';

const HOTLINE_DISPLAY = '0185 218 251';
const HOTLINE_TEL = '+254185218251';

const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'Systems', href: '/products' },
  { label: 'Estimator', href: '/#calculator' },
  { label: 'Projects', href: '/portfolio' },
  { label: 'Contact', href: '/contact' },
];

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-[76px] bg-white/95 backdrop-blur-xs border-b border-[#E4E2DC]">
      <div className="max-w-7xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-6">
        {/* Left: Clean Brand Emblem + Wordmark */}
        <Link href="/" className="flex items-center gap-3 shrink-0">
          <div className="h-9 w-9 overflow-hidden flex items-center justify-center bg-white shrink-0">
            <img
              src="/logo.png"
              alt="SI-LATECH"
              className="h-full w-full object-contain origin-[50%_43%] scale-[2.15]"
            />
          </div>
          <div className="flex flex-col">
            <span className="text-[17px] font-bold tracking-[-0.02em] text-[#141619] leading-none">
              SI-LATECH
            </span>
            <span className="text-[10px] font-medium tracking-[0.12em] text-[#6E7480] uppercase mt-1 leading-none">
              Precast Concrete
            </span>
          </div>
        </Link>

        {/* Center: Clean Editorial Navigation */}
        <nav className="hidden md:flex items-center gap-8" aria-label="Main navigation">
          {NAV_LINKS.map((item) => {
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : !item.href.startsWith('/#') && pathname?.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-[13.5px] font-medium transition-colors duration-200 ${
                  isActive
                    ? 'text-[#095388]'
                    : 'text-[#4B5262] hover:text-[#141619]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Direct Phone & Primary Action */}
        <div className="hidden lg:flex items-center gap-6 shrink-0">
          <a
            href={`tel:${HOTLINE_TEL}`}
            className="flex items-center gap-2 text-[13px] font-medium text-[#141619] hover:text-[#095388] transition-colors tabular-nums"
          >
            <Phone className="h-3.5 w-3.5 text-[#095388]" strokeWidth={1.75} />
            <span>{HOTLINE_DISPLAY}</span>
          </a>

          <Link
            href="/#inspection"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-[4px] bg-[#095388] hover:bg-[#073F68] text-white text-[13px] font-medium transition-colors duration-200"
          >
            Request Quote
          </Link>
        </div>

        {/* Mobile Controls */}
        <div className="flex md:hidden items-center gap-3">
          <a
            href={`tel:${HOTLINE_TEL}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141619] px-3 py-1.5 rounded-[4px] border border-[#E4E2DC]"
          >
            <Phone className="h-3.5 w-3.5 text-[#095388]" />
            <span>Call</span>
          </a>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            className="p-2 text-[#141619] hover:bg-[#F6F5F2] rounded-[4px] transition-colors"
          >
            {mobileMenuOpen ? <X size={20} strokeWidth={1.75} /> : <Menu size={20} strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-[#E4E2DC] px-6 py-5 space-y-4">
          <div className="flex flex-col space-y-3">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-medium text-[#141619] hover:text-[#095388] py-1 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E4E2DC] flex flex-col gap-3">
            <a
              href={`tel:${HOTLINE_TEL}`}
              className="flex items-center justify-between text-xs text-[#4B5262]"
            >
              <span>Direct Office Line</span>
              <span className="font-semibold text-[#141619] tabular-nums">{HOTLINE_DISPLAY}</span>
            </a>
            <Link
              href="/#inspection"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-center py-2.5 rounded-[4px] bg-[#095388] text-white text-xs font-medium"
            >
              Request Site Inspection &amp; Quote
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
