'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Box,
  ArrowLeft,
  ArrowRight,
  Check,
  Phone,
  MessageCircle,
  Calculator,
  ShieldCheck,
  Truck,
  FileText,
} from 'lucide-react';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { collection, query, orderBy } from 'firebase/firestore';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { useCalculator } from '@/context/calculator-context';
import { ProductItem, DEFAULT_PRODUCTS, applyLivePricingToProducts } from '@/lib/products-data';

export default function ProductsPage() {
  const [activeTab, setActiveTab] = useState('all');
  const firestore = useFirestore();
  const { pricingRates } = useCalculator();

  const flatBeamRate = pricingRates?.beamFlatRate || 520;
  const tBeamRate = pricingRates?.beamTbeamRate || 1200;
  const flatBlockRate = pricingRates?.blockFlatRate || 85;
  const tBlockRate = pricingRates?.blockTbeamRate || 100;

  const productsQuery = useMemoFirebase(
    () => query(collection(firestore, 'products'), orderBy('order', 'asc')),
    [firestore]
  );
  const { data: dbProducts } = useCollection<ProductItem>(productsQuery);

  const rawProducts: ProductItem[] =
    dbProducts && dbProducts.length > 0 ? dbProducts : DEFAULT_PRODUCTS;

  const productsList: ProductItem[] = useMemo(() => {
    const activeProducts = rawProducts.filter(
      (p) => p.category !== 'wall-panels' && p.id !== 'precast-wall-panels'
    );
    return applyLivePricingToProducts(activeProducts, pricingRates);
  }, [rawProducts, pricingRates]);

  const filteredProducts =
    activeTab === 'all'
      ? productsList
      : productsList.filter((p) => p.category === activeTab);

  const getWhatsAppOrderUrl = (productName: string, price: string) => {
    const text = `Hello SilaPrecast & EcoSlabs, I am viewing your product catalog and would like to inquire about: ${productName} (${price}). Please share delivery timelines and a formal quotation.`;
    return `https://wa.me/254185218251?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-white text-[#141619]">
      <Header />

      <main className="flex-1 pt-[76px]">
        {/* Editorial Page Header */}
        <section className="bg-[#F6F5F2] border-b border-[#E4E2DC] py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#6E7480] hover:text-[#141619] transition-colors"
            >
              <ArrowLeft size={14} strokeWidth={1.75} /> Back to Home
            </Link>

            <div className="max-w-3xl space-y-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#095388]">
                Ruiru Factory Direct Catalog
              </p>
              <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.025em] text-[#141619] leading-tight">
                Precast Beam &amp; Block Systems
              </h1>
              <p className="text-[15px] text-[#4B5262] leading-relaxed">
                Factory-cast prestressed concrete beams, hollow infill blocks, and turnkey suspended floor slab packages manufactured in Ruiru and supplied nationwide.
              </p>
            </div>

            {/* Clean Architectural Rate Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E4E2DC] rounded-[4px] divide-y sm:divide-y-0 lg:divide-x divide-[#E4E2DC]">
              <div className="p-5">
                <span className="text-[11px] uppercase tracking-[0.12em] text-[#6E7480] block">Flat Beam Rate</span>
                <span className="font-code text-xl sm:text-2xl font-medium text-[#141619] mt-1 block">
                  KES {flatBeamRate.toLocaleString()} <span className="text-xs text-[#6E7480]">/ m</span>
                </span>
              </div>
              <div className="p-5">
                <span className="text-[11px] uppercase tracking-[0.12em] text-[#6E7480] block">T-Beam Rate</span>
                <span className="font-code text-xl sm:text-2xl font-medium text-[#095388] mt-1 block">
                  KES {tBeamRate.toLocaleString()} <span className="text-xs text-[#6E7480]">/ m</span>
                </span>
              </div>
              <div className="p-5">
                <span className="text-[11px] uppercase tracking-[0.12em] text-[#6E7480] block">Hollow Blocks</span>
                <span className="font-code text-xl sm:text-2xl font-medium text-[#141619] mt-1 block">
                  KES {flatBlockRate.toLocaleString()}–{tBlockRate.toLocaleString()} <span className="text-xs text-[#6E7480]">/ pc</span>
                </span>
              </div>
              <div className="p-5">
                <span className="text-[11px] uppercase tracking-[0.12em] text-[#6E7480] block">Concrete Grade</span>
                <span className="font-code text-xl sm:text-2xl font-medium text-[#141619] mt-1 block">
                  C35–C50 <span className="text-xs text-[#6E7480]">Prestressed</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Detailed Product Showcases */}
        <section className="py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-20">
            {/* System 1: Prestressed Flat Beam System */}
            <div id="flat-beam" className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center scroll-mt-24">
              <div className="lg:col-span-6 space-y-6">
                <div className="space-y-2">
                  <p className="font-code text-[11px] uppercase tracking-[0.14em] text-[#095388]">
                    Residential &amp; Commercial &middot; Spans up to 6.0m
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#141619]">
                    Precast Concrete Flat Beam System
                  </h2>
                  <p className="text-[14.5px] text-[#4B5262] leading-relaxed">
                    Engineered for residential bungalows, maisonettes, and apartments with clear spans up to 6.0 meters. Uses light propping formwork with zero trappers and far fewer props than traditional solid slabbing.
                  </p>
                </div>

                {/* Pricing Row */}
                <div className="bg-[#F6F5F2] border border-[#E4E2DC] p-5 rounded-[4px] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-[11px] uppercase tracking-[0.12em] text-[#6E7480] block">Beam Rate</span>
                    <span className="font-code text-2xl font-semibold text-[#141619]">KES {flatBeamRate.toLocaleString()}</span>
                    <span className="text-xs text-[#6E7480] ml-1">/ linear m</span>
                  </div>
                  <div className="border-l border-[#E4E2DC] pl-4">
                    <span className="text-[11px] uppercase tracking-[0.12em] text-[#6E7480] block">Infill Block</span>
                    <span className="font-code text-xl font-semibold text-[#095388]">KES {flatBlockRate.toLocaleString()}</span>
                    <span className="text-xs text-[#6E7480] ml-1">/ pc</span>
                  </div>
                  <a
                    href={getWhatsAppOrderUrl('Precast Flat Beam System', `KES ${flatBeamRate.toLocaleString()}/m`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#095388] hover:bg-[#073F68] text-white text-xs font-medium transition-colors"
                  >
                    <MessageCircle size={15} />
                    Order via WhatsApp
                  </a>
                </div>

                {/* Technical Specs Ledger */}
                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-y border-[#E4E2DC] py-4 text-xs">
                  <div>
                    <dt className="text-[#6E7480]">Safe Span Range</dt>
                    <dd className="font-semibold text-[#141619] mt-0.5">Up to 6.0 meters</dd>
                  </div>
                  <div>
                    <dt className="text-[#6E7480]">Concrete Grade</dt>
                    <dd className="font-semibold text-[#141619] mt-0.5">C45/50 High Early Strength</dd>
                  </div>
                  <div>
                    <dt className="text-[#6E7480]">Reinforcement</dt>
                    <dd className="font-semibold text-[#141619] mt-0.5">Prestressed High-Tensile Wire</dd>
                  </div>
                  <div>
                    <dt className="text-[#6E7480]">Finished Slab Depth</dt>
                    <dd className="font-semibold text-[#141619] mt-0.5">150mm – 170mm with screed</dd>
                  </div>
                </dl>

                <ul className="space-y-2 text-[13.5px] text-[#4B5262]">
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                    <span>Light propping formwork — eliminates trappers completely and uses far fewer props than traditional slabbing.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                    <span>Level ceiling soffit, sound &amp; vibration proof, with reduced steel bar quantities.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                    <span>Fast manual installation with minimum site labour — conforms to BS standards.</span>
                  </li>
                </ul>

                <Link
                  href="/#calculator"
                  className="inline-flex items-center gap-2 text-[13px] font-medium text-[#095388] hover:text-[#073F68] transition-colors"
                >
                  <Calculator className="h-4 w-4" />
                  <span>Estimate Flat Beam Quantities</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="lg:col-span-6">
                <div className="relative aspect-[4/3] rounded-[4px] overflow-hidden border border-[#E4E2DC] bg-[#ECEAE4]">
                  <Image
                    src="/visuals/flat-beam-site-1.jpg"
                    alt="SilaPrecast & EcoSlabs flat precast concrete beams and hollow blocks installed without trappers"
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover object-center"
                  />
                </div>
              </div>
            </div>

            <hr className="border-[#E4E2DC]" />

            {/* System 2: Heavy Duty Prestressed T-Beam System */}
            <div id="t-beam" className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center scroll-mt-24">
              <div className="lg:col-span-6 order-2 lg:order-1">
                <div className="relative aspect-[4/3] rounded-[4px] overflow-hidden border border-[#E4E2DC] bg-[#ECEAE4]">
                  <Image
                    src="/visuals/tbeam-site-1.jpg"
                    alt="SilaPrecast & EcoSlabs prestressed concrete inverted T-beams installed with zero formwork"
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover object-center"
                  />
                </div>
              </div>

              <div className="lg:col-span-6 space-y-6 order-1 lg:order-2">
                <div className="space-y-2">
                  <p className="font-code text-[11px] uppercase tracking-[0.14em] text-[#095388]">
                    Heavy-Duty &middot; Zero Formwork &middot; Single ≤ 4.2m (Doubled Above)
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#141619]">
                    Prestressed Inverted T-Beam System
                  </h2>
                  <p className="text-[14.5px] text-[#4B5262] leading-relaxed">
                    Self-supporting prestressed inverted T-beams requiring zero formwork and zero deck props. Single beams span up to 4.2 meters, and for spans above 4.2 meters beams are doubled. Manufactured with C50/60 concrete and high-tensile 7-wire prestressing strands.
                  </p>
                </div>

                {/* Pricing Row */}
                <div className="bg-[#F6F5F2] border border-[#E4E2DC] p-5 rounded-[4px] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-[11px] uppercase tracking-[0.12em] text-[#6E7480] block">Beam Rate</span>
                    <span className="font-code text-2xl font-semibold text-[#141619]">KES {tBeamRate.toLocaleString()}</span>
                    <span className="text-xs text-[#6E7480] ml-1">/ linear m</span>
                  </div>
                  <div className="border-l border-[#E4E2DC] pl-4">
                    <span className="text-[11px] uppercase tracking-[0.12em] text-[#6E7480] block">Infill Block</span>
                    <span className="font-code text-xl font-semibold text-[#095388]">KES {tBlockRate.toLocaleString()}</span>
                    <span className="text-xs text-[#6E7480] ml-1">/ pc</span>
                  </div>
                  <a
                    href={getWhatsAppOrderUrl('Prestressed Concrete T-Beam System', `KES ${tBeamRate.toLocaleString()}/m`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#095388] hover:bg-[#073F68] text-white text-xs font-medium transition-colors"
                  >
                    <MessageCircle size={15} />
                    Order via WhatsApp
                  </a>
                </div>

                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-y border-[#E4E2DC] py-4 text-xs">
                  <div>
                    <dt className="text-[#6E7480]">Safe Span Range</dt>
                    <dd className="font-semibold text-[#141619] mt-0.5">Up to 4.2m single (doubled above 4.2m)</dd>
                  </div>
                  <div>
                    <dt className="text-[#6E7480]">Concrete Grade</dt>
                    <dd className="font-semibold text-[#141619] mt-0.5">C50/60 Prestressed</dd>
                  </div>
                  <div>
                    <dt className="text-[#6E7480]">Prestressing Tendons</dt>
                    <dd className="font-semibold text-[#141619] mt-0.5">High-Tensile 7-Wire Strands</dd>
                  </div>
                  <div>
                    <dt className="text-[#6E7480]">Finished Slab Depth</dt>
                    <dd className="font-semibold text-[#141619] mt-0.5">180mm – 200mm</dd>
                  </div>
                </dl>

                <ul className="space-y-2 text-[13.5px] text-[#4B5262]">
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                    <span>Fully self-supporting profile eliminates timber formwork and propping entirely.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                    <span>Supports expansive column-free living rooms, offices, and commercial decks.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#095388] shrink-0 mt-0.5" strokeWidth={2} />
                    <span>Interlocking bottom flanges seat hollow blocks securely under screed loads.</span>
                  </li>
                </ul>

                <Link
                  href="/#calculator"
                  className="inline-flex items-center gap-2 text-[13px] font-medium text-[#095388] hover:text-[#073F68] transition-colors"
                >
                  <Calculator className="h-4 w-4" />
                  <span>Estimate T-Beam Quantities</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <hr className="border-[#E4E2DC]" />

            {/* System 3: Hollow Concrete Infill Blocks */}
            <div id="blocks" className="space-y-8 scroll-mt-24">
              <div className="max-w-2xl space-y-2">
                <p className="font-code text-[11px] uppercase tracking-[0.14em] text-[#095388]">
                  Infill Units
                </p>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#141619]">
                  Hollow Concrete Infill Blocks
                </h2>
                <p className="text-[14.5px] text-[#4B5262] leading-relaxed">
                  Precision-molded hollow blocks act as permanent lightweight void formers between precast beams, lowering structural dead weight while improving acoustic and thermal insulation.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="p-7 rounded-[4px] border border-[#E4E2DC] bg-[#FAF9F7] space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="font-code text-[11px] uppercase tracking-[0.1em] text-[#6E7480]">For Flat Beam Slabs</span>
                      <h3 className="text-lg font-semibold text-[#141619] mt-0.5">Flat Beam Infill Block</h3>
                    </div>
                    <div className="text-right">
                      <span className="font-code text-xl font-semibold text-[#141619]">KES {flatBlockRate.toLocaleString()}</span>
                      <span className="text-[11px] text-[#6E7480] block">per piece</span>
                    </div>
                  </div>
                  <p className="text-[13.5px] text-[#4B5262] leading-relaxed">
                    Rebated profile sits flush against Flat Beams to produce an even ceiling soffit ready for plaster skim coating.
                  </p>
                  <dl className="divide-y divide-[#E4E2DC] border-y border-[#E4E2DC] text-xs">
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#6E7480]">Dimensions (L × W × H)</dt>
                      <dd className="font-semibold text-[#141619]">400 × 200 × 120 mm</dd>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#6E7480]">Unit Weight</dt>
                      <dd className="font-semibold text-[#141619]">10 – 12 kg</dd>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#6E7480]">Coverage</dt>
                      <dd className="font-semibold text-[#141619]">Approx. 7 – 8 pcs / m²</dd>
                    </div>
                  </dl>
                  <a
                    href={getWhatsAppOrderUrl('Flat Beam Hollow Infill Blocks', `KES ${flatBlockRate.toLocaleString()}/pc`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-[4px] bg-[#141619] hover:bg-[#095388] text-white text-xs font-medium transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Order Flat Blocks
                  </a>
                </div>

                <div className="p-7 rounded-[4px] border border-[#E4E2DC] bg-[#FAF9F7] space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="font-code text-[11px] uppercase tracking-[0.1em] text-[#095388]">For T-Beam Slabs</span>
                      <h3 className="text-lg font-semibold text-[#141619] mt-0.5">T-Beam Infill Block</h3>
                    </div>
                    <div className="text-right">
                      <span className="font-code text-xl font-semibold text-[#141619]">KES {tBlockRate.toLocaleString()}</span>
                      <span className="text-[11px] text-[#6E7480] block">per piece</span>
                    </div>
                  </div>
                  <p className="text-[13.5px] text-[#4B5262] leading-relaxed">
                    Deep interlocking shoulders rest securely on inverted T-beam bottom flanges for maximum diaphragm rigidity.
                  </p>
                  <dl className="divide-y divide-[#E4E2DC] border-y border-[#E4E2DC] text-xs">
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#6E7480]">Dimensions (L × W × H)</dt>
                      <dd className="font-semibold text-[#141619]">400 × 200 × 150 mm</dd>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#6E7480]">Unit Weight</dt>
                      <dd className="font-semibold text-[#141619]">12 – 14 kg</dd>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <dt className="text-[#6E7480]">Coverage</dt>
                      <dd className="font-semibold text-[#141619]">Approx. 7 – 8 pcs / m²</dd>
                    </div>
                  </dl>
                  <a
                    href={getWhatsAppOrderUrl('T-Beam Hollow Infill Blocks', `KES ${tBlockRate.toLocaleString()}/pc`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-[4px] bg-[#141619] hover:bg-[#095388] text-white text-xs font-medium transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Order T-Blocks
                  </a>
                </div>
              </div>
            </div>

            <hr className="border-[#E4E2DC]" />

            {/* Live Catalog Grid */}
            <div className="space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="font-code text-[11px] uppercase tracking-[0.14em] text-[#095388]">
                    Factory Supply List
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#141619]">
                    All Precast Materials ({filteredProducts.length})
                  </h2>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'beams', label: 'Beams' },
                    { id: 'blocks', label: 'Blocks' },
                    { id: 'packages', label: 'Packages' },
                    { id: 'accessories', label: 'Accessories' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-4 py-1.5 rounded-[4px] text-xs font-medium transition-colors shrink-0 border ${
                        activeTab === tab.id
                          ? 'bg-[#141619] border-[#141619] text-white'
                          : 'bg-white border-[#E4E2DC] text-[#4B5262] hover:text-[#141619]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={`grid grid-cols-1 md:grid-cols-2 ${filteredProducts.length === 4 || filteredProducts.length === 2 ? '' : 'lg:grid-cols-3'} gap-6`}>
                {filteredProducts.map((product) => {
                  const safeImg =
                    product.image && !product.image.includes('beam-block-system.png')
                      ? product.image
                      : '/visuals/product-tbeams.jpg';

                  return (
                    <article
                      key={product.id}
                      className="bg-white rounded-[4px] border border-[#E4E2DC] flex flex-col overflow-hidden group"
                    >
                      <div className="relative aspect-[16/10] bg-[#ECEAE4] overflow-hidden">
                        {safeImg ? (
                          <img
                            src={safeImg}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = '/visuals/product-tbeams.jpg';
                            }}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#9CA3AF]">
                            <Box className="h-7 w-7" />
                          </div>
                        )}
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-code text-[11px] uppercase tracking-[0.08em] text-[#6E7480]">
                              {product.category}
                            </span>
                            <span className="font-code text-sm font-semibold text-[#095388]">
                              {product.price} <span className="text-[11px] font-normal text-[#6E7480]">{product.unit}</span>
                            </span>
                          </div>
                          <h3 className="text-base font-semibold text-[#141619]">
                            {product.name}
                          </h3>
                          {product.description && (
                            <p className="text-xs text-[#4B5262] leading-relaxed line-clamp-2">
                              {product.description}
                            </p>
                          )}
                        </div>

                        {product.specs && product.specs.length > 0 && (
                          <div className="border-t border-[#E4E2DC] pt-3 space-y-1 text-xs">
                            {product.specs.slice(0, 2).map((s, idx) => (
                              <div key={idx} className="flex justify-between text-[11.5px]">
                                <span className="text-[#6E7480]">{s.label}</span>
                                <span className="font-medium text-[#141619]">{s.value}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="pt-2 grid grid-cols-2 gap-2.5">
                          <a
                            href={getWhatsAppOrderUrl(product.name, product.price)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 h-9 rounded-[4px] bg-[#095388] hover:bg-[#073F68] text-white text-xs font-medium transition-colors"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            Inquire
                          </a>
                          <Link
                            href="/#calculator"
                            className="inline-flex items-center justify-center gap-1.5 h-9 rounded-[4px] border border-[#D8D5CD] text-[#141619] hover:bg-[#F6F5F2] text-xs font-medium transition-colors"
                          >
                            <Calculator className="h-3.5 w-3.5 text-[#095388]" />
                            Calculate
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            {/* Technical Comparison Table */}
            <div className="space-y-6 pt-4">
              <div className="max-w-2xl space-y-1.5">
                <p className="font-code text-[11px] uppercase tracking-[0.14em] text-[#095388]">
                  Structural Comparison
                </p>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#141619]">
                  Flat Beam vs. T-Beam vs. Solid Cast Slab
                </h2>
              </div>

              <div className="overflow-x-auto border border-[#E4E2DC] rounded-[4px]">
                <table className="w-full text-left text-xs sm:text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#E4E2DC] bg-[#F6F5F2]">
                      <th className="py-3.5 px-4 font-semibold text-[#141619]">Specification</th>
                      <th className="py-3.5 px-4 font-semibold text-[#095388]">Flat Beam System</th>
                      <th className="py-3.5 px-4 font-semibold text-[#141619]">T-Beam System</th>
                      <th className="py-3.5 px-4 font-semibold text-[#6E7480]">Traditional Cast Slab</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E2DC] bg-white">
                    <tr>
                      <td className="py-3.5 px-4 font-medium text-[#141619]">Beam Rate</td>
                      <td className="py-3.5 px-4 font-code font-medium">KES {flatBeamRate.toLocaleString()} / m</td>
                      <td className="py-3.5 px-4 font-code font-medium">KES {tBeamRate.toLocaleString()} / m</td>
                      <td className="py-3.5 px-4 text-[#6E7480]">Full timber formwork</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 px-4 font-medium text-[#141619]">Infill Block Rate</td>
                      <td className="py-3.5 px-4 font-code font-medium">KES {flatBlockRate.toLocaleString()} / pc</td>
                      <td className="py-3.5 px-4 font-code font-medium">KES {tBlockRate.toLocaleString()} / pc</td>
                      <td className="py-3.5 px-4 text-[#6E7480]">Solid wet concrete</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 px-4 font-medium text-[#141619]">Recommended Spans</td>
                      <td className="py-3.5 px-4">Up to 6.0m clear spans</td>
                      <td className="py-3.5 px-4 font-medium text-[#095388]">Up to 4.2m single (doubled above 4.2m)</td>
                      <td className="py-3.5 px-4 text-[#6E7480]">Requires drop beams</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 px-4 font-medium text-[#141619]">Estimated Slab Cost</td>
                      <td className="py-3.5 px-4 font-code font-medium text-[#095388]">KES 1,950 – 2,100 / m²</td>
                      <td className="py-3.5 px-4 font-code font-medium">KES 2,800 – 3,500 / m²</td>
                      <td className="py-3.5 px-4 font-code text-[#6E7480]">KES 4,000 – 4,800 / m²</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 px-4 font-medium text-[#141619]">Formwork &amp; Propping</td>
                      <td className="py-3.5 px-4">Light formwork — No trappers &amp; fewer props</td>
                      <td className="py-3.5 px-4 font-medium text-[#095388]">Zero formwork required</td>
                      <td className="py-3.5 px-4 text-[#6E7480]">Full trappers (plywood) + dense propping</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 px-4 font-medium text-[#141619]">Installation Speed</td>
                      <td className="py-3.5 px-4">3 – 4 days ready to cast</td>
                      <td className="py-3.5 px-4">3 – 5 days ready to cast</td>
                      <td className="py-3.5 px-4 text-[#6E7480]">2 – 4 weeks</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Logistics & Direct Order Strip */}
            <div className="bg-[#F6F5F2] border border-[#E4E2DC] rounded-[4px] p-8 sm:p-10 space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-2">
                  <Truck className="h-5 w-5 text-[#095388]" strokeWidth={1.75} />
                  <h3 className="text-sm font-semibold text-[#141619]">Direct Site Delivery</h3>
                  <p className="text-xs text-[#4B5262] leading-relaxed">
                    Flatbed transport from Ruiru to Nairobi, Kiambu, Machakos, Nakuru, Eldoret, Kisumu, and Mombasa.
                  </p>
                </div>
                <div className="space-y-2">
                  <FileText className="h-5 w-5 text-[#095388]" strokeWidth={1.75} />
                  <h3 className="text-sm font-semibold text-[#141619]">Cut to Your Drawings</h3>
                  <p className="text-xs text-[#4B5262] leading-relaxed">
                    Every beam is cast to the exact clear-span schedule derived from your architectural plans.
                  </p>
                </div>
                <div className="space-y-2">
                  <ShieldCheck className="h-5 w-5 text-[#095388]" strokeWidth={1.75} />
                  <h3 className="text-sm font-semibold text-[#141619]">Certified Structural Quality</h3>
                  <p className="text-xs text-[#4B5262] leading-relaxed">
                    Batch curing checks and structural layout schedules supplied for your site engineer.
                  </p>
                </div>
              </div>

              <div className="pt-6 border-t border-[#E4E2DC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-[#141619]">Need a formal quotation for your project?</h3>
                  <p className="text-xs text-[#6E7480]">Speak directly with our Ruiru technical sales team.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="tel:+254185218251"
                    className="inline-flex items-center gap-2 px-5 h-10 rounded-[4px] border border-[#141619] text-[#141619] hover:bg-[#141619] hover:text-white text-xs font-medium transition-colors"
                  >
                    <Phone size={14} />
                    <span>0185 218 251</span>
                  </a>
                  <a
                    href="https://wa.me/254185218251?text=Hello%20SilaPrecast & EcoSlabs,%20I%20would%20like%20to%20request%20a%20quote%20for%20precast%20beams%20and%20blocks."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 h-10 rounded-[4px] bg-[#095388] hover:bg-[#073F68] text-white text-xs font-medium transition-colors"
                  >
                    <MessageCircle size={14} />
                    <span>WhatsApp Sales</span>
                  </a>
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
