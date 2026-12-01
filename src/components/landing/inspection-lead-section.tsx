'use client';

import React, { useState } from 'react';
import { Phone, MapPin, Mail, Clock, CheckCircle2, ArrowRight } from 'lucide-react';
import { trackInspectionRequest } from '@/lib/google-ads';
import { notifySalesLead } from '@/lib/lead-notifications';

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

    const msg =
      `NEW SITE INSPECTION & QUOTATION REQUEST\n\n` +
      `Client Name: ${name.trim()}\n` +
      `Phone Number: ${phone.trim()}\n` +
      `Site Location: ${location.trim() || 'Kenya'}\n` +
      `System Required: ${product}\n\n` +
      `Please schedule an engineer site inspection and prepare a slab quotation.`;

    trackInspectionRequest({ location: location.trim() || 'Kenya', product });
    notifySalesLead({
      kind: 'inspection',
      clientName: name.trim(),
      clientPhone: phone.trim(),
      location: location.trim() || 'Kenya',
      beamSystem: product,
    });
    const waUrl = `https://wa.me/${HOTLINE_WHATSAPP}?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
    setSubmitted(true);
  };

  return (
    <section
      id="inspection"
      className="w-full bg-[#F6F5F2] py-20 sm:py-24 lg:py-28 border-t border-[#E4E2DC] scroll-mt-[76px]"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Column: Direct Engineering Desk Info */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#095388]">
                Site Inspection &amp; Quotation
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#141619] leading-tight">
                Request a Site Measurement or Structural Quote
              </h2>
              <p className="text-[14.5px] text-[#4B5262] leading-relaxed">
                Share your location and project scope. Our technical team reviews drawings, conducts on-site measurements, and prepares an itemized supply schedule.
              </p>
            </div>

            <div className="space-y-4 pt-2 border-t border-[#E4E2DC]">
              <a
                href="tel:+254185218251"
                className="flex items-start gap-3.5 text-[13.5px] text-[#141619] hover:text-[#095388] transition-colors"
              >
                <Phone className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={1.75} />
                <div>
                  <span className="block font-semibold tabular-nums">0185 218 251</span>
                  <span className="text-xs text-[#6E7480]">Direct Sales &amp; Technical Desk</span>
                </div>
              </a>

              <div className="flex items-start gap-3.5 text-[13.5px] text-[#141619]">
                <MapPin className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={1.75} />
                <div>
                  <span className="block font-semibold">Ruiru Production Yard</span>
                  <span className="text-xs text-[#6E7480]">Behind Rubis Petrol Station, Kiambu</span>
                </div>
              </div>

              <a
                href="mailto:sales@silaprecast.co.ke"
                className="flex items-start gap-3.5 text-[13.5px] text-[#141619] hover:text-[#095388] transition-colors"
              >
                <Mail className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={1.75} />
                <div>
                  <span className="block font-semibold">sales@silaprecast.co.ke</span>
                  <span className="text-xs text-[#6E7480]">Send architectural PDFs &amp; BOQs</span>
                </div>
              </a>

              <div className="flex items-start gap-3.5 text-[13.5px] text-[#141619]">
                <Clock className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={1.75} />
                <div>
                  <span className="block font-semibold">Monday – Saturday</span>
                  <span className="text-xs text-[#6E7480]">8:00 AM – 5:00 PM EAT</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Clean Editorial WordPress Inquiry Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="bg-white border border-[#E4E2DC] rounded-[4px] p-6 sm:p-9 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label htmlFor="lead-name" className="block text-xs font-medium text-[#141619]">
                    Full Name <span className="text-[#095388]">*</span>
                  </label>
                  <input
                    id="lead-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. David Kamau"
                    className="w-full h-11 px-3.5 rounded-[4px] border border-[#D8D5CD] bg-white text-[13.5px] text-[#141619] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#095388] transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="lead-phone" className="block text-xs font-medium text-[#141619]">
                    Phone Number <span className="text-[#095388]">*</span>
                  </label>
                  <input
                    id="lead-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 0712 345 678"
                    className="w-full h-11 px-3.5 rounded-[4px] border border-[#D8D5CD] bg-white text-[13.5px] text-[#141619] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#095388] transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label htmlFor="lead-location" className="block text-xs font-medium text-[#141619]">
                    Site Location / County
                  </label>
                  <input
                    id="lead-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Ruiru, Kiambu"
                    className="w-full h-11 px-3.5 rounded-[4px] border border-[#D8D5CD] bg-white text-[13.5px] text-[#141619] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#095388] transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="lead-system" className="block text-xs font-medium text-[#141619]">
                    Precast System Required
                  </label>
                  <select
                    id="lead-system"
                    value={product}
                    onChange={(e) => setProduct(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-[4px] border border-[#D8D5CD] bg-white text-[13.5px] text-[#141619] focus:outline-none focus:border-[#095388] transition-colors cursor-pointer"
                  >
                    <option value="Beam & Block Slab System">Complete Beam &amp; Block Slab</option>
                    <option value="Prestressed Inverted T-Beams">Prestressed Inverted T-Beams</option>
                    <option value="Flat Precast Beams">Flat Precast Beams</option>
                    <option value="Hollow Infill EcoSlab Blocks">Hollow Infill EcoSlab Blocks</option>
                    <option value="Site Measurement & Engineering Review">Site Measurement Only</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-7 h-11 rounded-[4px] bg-[#095388] hover:bg-[#073F68] text-white text-[13.5px] font-medium transition-colors duration-200"
                >
                  {submitted ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Opened in WhatsApp</span>
                    </>
                  ) : (
                    <>
                      <span>Submit Inspection Request</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                    </>
                  )}
                </button>

                <span className="text-xs text-[#6E7480]">
                  Connects directly to our Ruiru engineering desk.
                </span>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
