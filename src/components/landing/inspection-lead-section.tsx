'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { User, Phone, MapPin, Layers, Send, CheckCircle2 } from 'lucide-react';

const HOTLINE_WHATSAPP = '254185218251';

export function InspectionLeadSection() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [product, setProduct] = useState('Beam & Block Slab System');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;

    // Compose prefilled WhatsApp message
    const msg = `*NEW SITE INSPECTION & SLAB DESIGN INQUIRY*\n\n` +
      `👤 *Client Name:* ${name.trim()}\n` +
      `📞 *Phone Number:* ${phone.trim()}\n` +
      `📍 *Site Location:* ${location.trim() || 'Kenya'}\n` +
      `🏗️ *Required System:* ${product}\n\n` +
      `Please schedule an engineer inspection and provide a structural slab estimate.`;

    const waUrl = `https://wa.me/${HOTLINE_WHATSAPP}?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
    setSubmitted(true);
  };

  return (
    <section 
      id="inspection" 
      className="relative w-full min-h-[calc(100vh-60px)] flex items-center justify-center overflow-hidden bg-[#05070a] py-20 px-4 sm:px-6 scroll-mt-[60px]"
    >
      {/* Full-Viewport Dark Atmospheric Background */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/hero-tbeams/tbeam-hero-1.webp"
          alt="SI-LATECH Site Engineering Inspection"
          fill
          sizes="100vw"
          className="object-cover object-center opacity-25 filter blur-xs scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#05070a] via-[#05070a]/90 to-[#05070a]" />
      </div>

      <div className="relative z-10 max-w-xl mx-auto w-full text-center space-y-8">
        
        {/* Centered Bold Uppercase Heading + 1-Sentence Invitation */}
        <div className="space-y-3">
          <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white leading-tight">
            REQUEST SITE INSPECTION &amp; SLAB DESIGN
          </h2>
          <p className="text-sm sm:text-base font-medium text-slate-300 max-w-md mx-auto leading-relaxed">
            Our certified structural engineers provide on-site measurements and custom manufacturing schedules within 24 hours.
          </p>
        </div>

        {/* Centered Vertical Stack of Compact Pill-Shaped Inputs (max-w-[360px]) */}
        <form onSubmit={handleSubmit} className="max-w-[360px] mx-auto space-y-3.5">
          
          {/* Name Input */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600">
              <User size={16} />
            </div>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Full Name"
              className="w-full h-10 pl-10 pr-4 rounded-full bg-white/85 text-black placeholder:text-slate-500 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all shadow-inner"
            />
          </div>

          {/* Phone Input */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600">
              <Phone size={16} />
            </div>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone Number (e.g. 07...)"
              className="w-full h-10 pl-10 pr-4 rounded-full bg-white/85 text-black placeholder:text-slate-500 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all shadow-inner"
            />
          </div>

          {/* Location Input */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600">
              <MapPin size={16} />
            </div>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Site Location / Town (e.g. Ruiru, Kiambu)"
              className="w-full h-10 pl-10 pr-4 rounded-full bg-white/85 text-black placeholder:text-slate-500 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all shadow-inner"
            />
          </div>

          {/* Product Selector */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600">
              <Layers size={16} />
            </div>
            <select
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              className="w-full h-10 pl-10 pr-6 rounded-full bg-white/85 text-black text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all shadow-inner appearance-none cursor-pointer"
            >
              <option value="Beam & Block Slab System">Beam &amp; Block Slab System</option>
              <option value="Precast Ribbed T-Beams">Precast Ribbed T-Beams Only</option>
              <option value="Hollow Infill EcoSlab Blocks">Hollow Infill EcoSlab Blocks</option>
              <option value="Precast Columns & Structural Beams">Precast Columns &amp; Beams</option>
              <option value="Balcony & Cantilever Slab">Balcony &amp; Cantilever Slab</option>
            </select>
          </div>

          {/* Single White-Bordered Transparent Pill Submit Button */}
          <button
            type="submit"
            className="w-full h-11 rounded-full border border-white bg-transparent text-white text-xs font-black uppercase tracking-[0.2em] transition-all duration-300 hover:bg-white hover:text-black hover:scale-105 active:scale-95 shadow-xl flex items-center justify-center gap-2 mt-2"
          >
            {submitted ? (
              <>
                <CheckCircle2 size={16} className="text-emerald-400" />
                <span>SENT VIA WHATSAPP</span>
              </>
            ) : (
              <>
                <Send size={14} />
                <span>SUBMIT INSPECTION REQUEST</span>
              </>
            )}
          </button>

          <p className="text-[11px] text-slate-400 font-semibold pt-1">
            Immediate dispatch to our engineering team on WhatsApp ({HOTLINE_WHATSAPP})
          </p>
        </form>

      </div>
    </section>
  );
}
