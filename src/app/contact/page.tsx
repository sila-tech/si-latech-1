'use client';

import Link from 'next/link';
import { Phone, Mail, Clock, MapPin, MessageCircle, ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { useState } from 'react';
import { trackWhatsAppClick } from '@/lib/google-ads';
import { notifySalesLead } from '@/lib/lead-notifications';

export default function ContactPage() {
  const phoneNumber = '254185218251';
  const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(
    'Hello SilaPrecast & EcoSlabs, I would like to make an inquiry about your precast beam and block slab systems.'
  )}`;

  const [form, setForm] = useState({ name: '', phone: '', message: '' });
  const [submitted, setSubmitted] = useState(false);

  const handleWhatsAppSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    trackWhatsAppClick('contact_form');
    notifySalesLead({
      kind: 'contact',
      clientName: form.name.trim(),
      clientPhone: form.phone.trim(),
      notes: form.message.trim(),
    });
    const msg = `Hello SilaPrecast & EcoSlabs, my name is ${form.name}. ${form.message} My phone: ${form.phone}`;
    window.open(`https://wa.me/${phoneNumber}?text=${encodeURIComponent(msg)}`, '_blank');
    setSubmitted(true);
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-white text-[#141619]">
      <Header />

      <main className="flex-1 pt-[76px]">
        {/* Editorial Page Header */}
        <section className="bg-[#F6F5F2] border-b border-[#E4E2DC] py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#6E7480] hover:text-[#141619] transition-colors"
            >
              <ArrowLeft size={14} strokeWidth={1.75} /> Back to Home
            </Link>

            <div className="max-w-2xl space-y-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#095388]">
                Contact
              </p>
              <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.025em] text-[#141619] leading-tight">
                Speak with Our Technical Desk
              </h1>
              <p className="text-[15px] text-[#4B5262] leading-relaxed">
                Visit our Ruiru yard, call for current supply rates, or send architectural drawings for a beam-and-block takeoff.
              </p>
            </div>
          </div>
        </section>

        {/* Contact Grid */}
        <section className="py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
              {/* Left Column: Direct Details */}
              <div className="lg:col-span-5 space-y-8">
                <div className="divide-y divide-[#E4E2DC] border-y border-[#E4E2DC]">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-5 flex items-start gap-4 group"
                  >
                    <MessageCircle size={18} className="text-[#095388] shrink-0 mt-0.5" strokeWidth={1.75} />
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[#6E7480]">WhatsApp Desk</p>
                      <p className="text-base font-semibold text-[#141619] group-hover:text-[#095388] transition-colors mt-0.5 tabular-nums">
                        +254 185 218 251
                      </p>
                      <p className="text-xs text-[#6E7480] mt-0.5">Fastest way to share site plans and request quotes</p>
                    </div>
                  </a>

                  <a
                    href="tel:+254185218251"
                    className="py-5 flex items-start gap-4 group"
                  >
                    <Phone size={18} className="text-[#095388] shrink-0 mt-0.5" strokeWidth={1.75} />
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[#6E7480]">Office Line</p>
                      <p className="text-base font-semibold text-[#141619] group-hover:text-[#095388] transition-colors mt-0.5 tabular-nums">
                        0185 218 251
                      </p>
                      <p className="text-xs text-[#6E7480] mt-0.5">Mon – Sat, 8:00 AM – 5:00 PM</p>
                    </div>
                  </a>

                  <a
                    href="mailto:sales@silaprecast.co.ke"
                    className="py-5 flex items-start gap-4 group"
                  >
                    <Mail size={18} className="text-[#095388] shrink-0 mt-0.5" strokeWidth={1.75} />
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[#6E7480]">Email</p>
                      <p className="text-base font-semibold text-[#141619] group-hover:text-[#095388] transition-colors mt-0.5">
                        sales@silaprecast.co.ke
                      </p>
                      <p className="text-xs text-[#6E7480] mt-0.5">For architectural CAD &amp; PDF drawings</p>
                    </div>
                  </a>

                  <div className="py-5 flex items-start gap-4">
                    <MapPin size={18} className="text-[#095388] shrink-0 mt-0.5" strokeWidth={1.75} />
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[#6E7480]">Production Yard</p>
                      <p className="text-base font-semibold text-[#141619] mt-0.5">
                        Ruiru, Behind Rubis Petrol Station
                      </p>
                      <p className="text-xs text-[#6E7480] mt-0.5">Kiambu County &middot; Nationwide delivery</p>
                    </div>
                  </div>

                  <div className="py-5 flex items-start gap-4">
                    <Clock size={18} className="text-[#095388] shrink-0 mt-0.5" strokeWidth={1.75} />
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[#6E7480]">Working Hours</p>
                      <p className="text-sm font-semibold text-[#141619] mt-0.5">Mon – Fri: 8:00 AM – 5:00 PM</p>
                      <p className="text-sm font-semibold text-[#141619]">Saturday: 8:00 AM – 1:00 PM</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Clean Form */}
              <div className="lg:col-span-7">
                <div className="bg-[#FAF9F7] rounded-[4px] border border-[#E4E2DC] p-7 sm:p-10">
                  <div className="mb-6 space-y-1">
                    <h2 className="text-xl font-semibold text-[#141619]">Send a Project Inquiry</h2>
                    <p className="text-[#6E7480] text-xs">
                      Enter your details below to open a pre-filled WhatsApp message directly to our technical desk.
                    </p>
                  </div>

                  {submitted ? (
                    <div className="text-center py-12 space-y-3">
                      <CheckCircle2 size={32} className="text-[#095388] mx-auto" strokeWidth={1.75} />
                      <h3 className="text-lg font-semibold text-[#141619]">Message Ready in WhatsApp</h3>
                      <p className="text-[#6E7480] text-xs max-w-xs mx-auto">
                        Your inquiry details have been pre-filled. Send the message in WhatsApp to connect with our team.
                      </p>
                      <button
                        onClick={() => setSubmitted(false)}
                        className="text-[#095388] text-xs font-medium hover:underline pt-2"
                      >
                        Send another inquiry
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleWhatsAppSubmit} className="space-y-5">
                      <div>
                        <label htmlFor="contact-name" className="block text-xs font-medium text-[#141619] mb-1.5">
                          Your Name
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          required
                          value={form.name}
                          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                          placeholder="e.g. John Kamau"
                          className="w-full h-11 px-3.5 rounded-[4px] bg-white border border-[#D8D5CD] text-[#141619] placeholder-[#9CA3AF] text-[13.5px] focus:outline-none focus:border-[#095388] transition-colors"
                        />
                      </div>

                      <div>
                        <label htmlFor="contact-phone" className="block text-xs font-medium text-[#141619] mb-1.5">
                          Phone Number
                        </label>
                        <input
                          id="contact-phone"
                          type="tel"
                          required
                          value={form.phone}
                          onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                          placeholder="e.g. 0712 345 678"
                          className="w-full h-11 px-3.5 rounded-[4px] bg-white border border-[#D8D5CD] text-[#141619] placeholder-[#9CA3AF] text-[13.5px] focus:outline-none focus:border-[#095388] transition-colors"
                        />
                      </div>

                      <div>
                        <label htmlFor="contact-message" className="block text-xs font-medium text-[#141619] mb-1.5">
                          Project Details
                        </label>
                        <textarea
                          id="contact-message"
                          required
                          rows={4}
                          value={form.message}
                          onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                          placeholder="e.g. Precast beams and blocks for a 3-bedroom house slab in Kiambu (~120m²)."
                          className="w-full px-3.5 py-3 rounded-[4px] bg-white border border-[#D8D5CD] text-[#141619] placeholder-[#9CA3AF] text-[13.5px] focus:outline-none focus:border-[#095388] transition-colors resize-none"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full h-11 bg-[#095388] hover:bg-[#073F68] text-white text-[13.5px] font-medium rounded-[4px] flex items-center justify-center gap-2 transition-colors"
                      >
                        <span>Continue on WhatsApp</span>
                        <ArrowRight size={15} strokeWidth={1.75} />
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
