import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';

export interface SeoPageSpec {
  label: string;
  value: string;
}

export interface SeoPageFaq {
  question: string;
  answer: string;
}

export interface SeoLandingPageConfig {
  slug: string;
  eyebrow: string;
  h1: string;
  subtitle: string;
  heroImage: string;
  heroAlt: string;
  gallery: Array<{ src: string; alt: string; caption: string }>;
  highlights: string[];
  specs: SeoPageSpec[];
  overviewTitle: string;
  overviewParagraphs: string[];
  stepsTitle: string;
  steps: Array<{ title: string; detail: string }>;
  faqs: SeoPageFaq[];
  schemaProduct: {
    name: string;
    description: string;
    price: string;
    image: string;
  };
  whatsappPrefill: string;
}

const RELATED_PAGES = [
  { href: '/ecoslabs-kenya', label: 'EcoSlabs & Precast Slabs Kenya' },
  { href: '/t-beams-kenya', label: 'Prestressed T-Beams Kenya' },
  { href: '/flat-precast-beams-kenya', label: 'Flat Precast Beams Kenya' },
  { href: '/hollow-pots-kenya', label: 'Hollow Pots & Hollow Blocks' },
  { href: '/precast-wall-panels-kenya', label: 'Precast Wall Panels & Fences' },
];

const KENYA_DELIVERY_TOWNS = [
  'Ruiru (Factory Yard)',
  'Kiambu',
  'Thika',
  'Juja',
  'Nairobi',
  'Machakos',
  'Kajiado & Kitengela',
  'Nakuru & Njoro',
  'Murang’a',
  'Nyeri',
  'Nanyuki',
  'Meru & Embu',
  'Eldoret',
  'Kisumu',
];

export function SystemLandingPage({ config }: { config: SeoLandingPageConfig }) {
  const pageUrl = `https://silaprecast.co.ke/${config.slug}`;
  const whatsappUrl = `https://wa.me/254185218251?text=${encodeURIComponent(config.whatsappPrefill)}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://silaprecast.co.ke/' },
          { '@type': 'ListItem', position: 2, name: 'Products', item: 'https://silaprecast.co.ke/products' },
          { '@type': 'ListItem', position: 3, name: config.schemaProduct.name, item: pageUrl },
        ],
      },
      {
        '@type': 'Product',
        name: config.schemaProduct.name,
        description: config.schemaProduct.description,
        image: `https://silaprecast.co.ke${config.schemaProduct.image}`,
        brand: { '@type': 'Brand', name: 'SilaPrecast & EcoSlabs' },
        offers: {
          '@type': 'Offer',
          url: pageUrl,
          priceCurrency: 'KES',
          price: config.schemaProduct.price,
          availability: 'https://schema.org/InStock',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: config.faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
      },
    ],
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-white text-[#141619]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Header />

      <main className="flex-1 pt-[76px]">
        {/* Hero Section */}
        <section className="relative bg-[#0F172A] text-white overflow-hidden">
          <img
            src={config.heroImage}
            alt={config.heroAlt}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-35"
          />
          <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
            <nav className="flex items-center gap-2 text-xs text-slate-300 mb-6" aria-label="Breadcrumb">
              <Link href="/" className="hover:text-white transition-colors">Home</Link>
              <span>/</span>
              <Link href="/products" className="hover:text-white transition-colors">Precast Systems</Link>
              <span>/</span>
              <span className="text-white font-medium">{config.eyebrow}</span>
            </nav>

            <div className="max-w-3xl space-y-5">
              <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
                {config.eyebrow} — Ruiru Factory Direct
              </p>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
                {config.h1}
              </h1>
              <p className="text-base sm:text-lg text-slate-200 leading-relaxed">
                {config.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/#calculator"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors"
                >
                  <Calculator className="h-4 w-4" />
                  Calculate Your Exact Quote
                </Link>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-white text-[#141619] hover:bg-slate-100 text-sm font-bold transition-colors"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  WhatsApp +254 185 218 251
                </a>
                <a
                  href="tel:+254185218251"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg border border-white/30 text-white hover:bg-white/10 text-sm font-semibold transition-colors"
                >
                  <Phone className="h-4 w-4" />
                  Call Ruiru Yard
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Key Advantages Strip */}
        <section className="bg-[#F6F5F2] border-b border-[#E4E2DC] py-8">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {config.highlights.map((item) => (
              <div
                key={item}
                className="flex items-start gap-2.5 bg-white border border-[#E4E2DC] rounded-lg p-4"
              >
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                <span className="text-sm font-semibold text-slate-800">{item}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Engineering Specs + Overview */}
        <section className="py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-5">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {config.overviewTitle}
              </h2>
              {config.overviewParagraphs.map((para, i) => (
                <p key={i} className="text-[15px] text-slate-600 leading-relaxed">
                  {para}
                </p>
              ))}
            </div>

            <div className="lg:col-span-5 bg-[#FAF9F7] border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-lg font-bold text-slate-900">Technical Specifications</h3>
              <dl className="divide-y divide-slate-200">
                {config.specs.map((spec) => (
                  <div key={spec.label} className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {spec.label}
                    </dt>
                    <dd className="text-sm font-bold text-slate-900 text-right">{spec.value}</dd>
                  </div>
                ))}
              </dl>
              <Link
                href="/#calculator"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#095388] hover:bg-[#07426d] text-white text-sm font-bold transition-colors"
              >
                Open Free Slab &amp; Block Calculator
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Real Kenyan Site Photos */}
        <section className="bg-[#FAF9F7] border-y border-slate-200 py-14">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-extrabold text-slate-900">
                Real SilaPrecast Site Installations Across Kenya
              </h2>
              <p className="text-sm text-slate-600">
                Supplied directly from our factory yard in Ruiru (behind Rubis Petrol Station) with nationwide delivery.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {config.gallery.map((photo) => (
                <figure
                  key={photo.src}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden"
                >
                  <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                    <img
                      src={photo.src}
                      alt={photo.alt}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <figcaption className="p-3.5 text-xs font-semibold text-slate-700">
                    {photo.caption}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* Installation Process */}
        <section className="py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-8">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {config.stepsTitle}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {config.steps.map((step, idx) => (
                <div
                  key={step.title}
                  className="rounded-xl border border-slate-200 p-5 space-y-2.5 bg-white"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#095388] text-white text-sm font-extrabold">
                    {idx + 1}
                  </span>
                  <h3 className="text-base font-bold text-slate-900">{step.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Nationwide Delivery Coverage */}
        <section className="bg-[#095388] text-white py-12">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-5">
            <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold uppercase tracking-[0.16em]">
              <Truck className="h-4 w-4" />
              Ruiru Factory Yard — Nationwide Kenya Delivery
            </div>
            <h2 className="text-2xl font-extrabold">
              One Factory Yard in Ruiru. Delivering Directly to Sites Across Kenya.
            </h2>
            <p className="text-sm text-slate-100 max-w-3xl leading-relaxed">
              SilaPrecast &amp; EcoSlabs operates from our Ruiru yard behind Rubis Petrol Station (no other branches) and dispatches flatbed loads nationwide with qualified technicians available to guide your site team.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {KENYA_DELIVERY_TOWNS.map((town) => (
                <span
                  key={town}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-3 py-1 text-xs font-semibold"
                >
                  <MapPin className="h-3 w-3 text-emerald-300" />
                  {town}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Frequently Asked Questions */}
        <section className="py-14 sm:py-16 bg-white">
          <div className="max-w-4xl mx-auto px-5 sm:px-8 space-y-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Frequently Asked Questions
            </h2>
            <div className="space-y-4">
              {config.faqs.map((faq) => (
                <div
                  key={faq.question}
                  className="rounded-xl border border-slate-200 p-5 space-y-2 bg-[#FAF9F7]"
                >
                  <h3 className="text-base font-bold text-slate-900">{faq.question}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Related Systems Internal Links */}
        <section className="bg-[#F6F5F2] border-t border-[#E4E2DC] py-12">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-5">
            <h2 className="text-lg font-extrabold text-slate-900">
              Explore More SilaPrecast &amp; EcoSlabs Systems in Kenya
            </h2>
            <div className="flex flex-wrap gap-3">
              {RELATED_PAGES.filter((p) => p.href !== `/${config.slug}`).map((p) => (
                <Link
                  key={p.href}
                  href={p.href}
                  className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-[#095388] hover:text-[#095388] transition-colors"
                >
                  {p.label}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ))}
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-[#095388] hover:text-[#095388] transition-colors"
              >
                Full Precast Product Catalog
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
