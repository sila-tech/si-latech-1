'use client';

import React from 'react';
import { Header } from '@/components/header';
import {
  TradeTrustStrip,
  TradeHeroBanner,
  TradeProductCalculators,
  TradeConsultationAndProjects,
} from '@/components/landing/trade-landing-sections';
import { InspectionLeadSection } from '@/components/landing/inspection-lead-section';
import { Footer } from '@/components/footer';
import { MobileQuoteBar } from '@/components/mobile-quote-bar';

// SilaCalc Material Calculator
import { CalculatorShell } from '@/components/silacalc/calculator-shell';
import { ConcreteCalculator } from '@/components/silacalc/concrete-calculator';
import { ComparisonTab } from '@/components/silacalc/comparison-tab';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Layers, Construction, BarChart3 } from 'lucide-react';

export default function Home() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-white text-[#141619] selection:bg-[#095388] selection:text-white">
      {/* 1. Clean Fixed Header */}
      <Header />

      <main className="flex-1">
        {/* 2. Slim 4-Icon Trust / USP Strip */}
        <TradeTrustStrip />

        {/* 3. Compact Action-First Photographic Hero */}
        <TradeHeroBanner />

        {/* 4. 4-Column System & Calculator Cards */}
        <TradeProductCalculators />

        {/* 5. Live Slab Quantity & Cost Calculator (#calculator) */}
        <section
          id="calculator"
          className="w-full bg-[#FAF9F7] py-14 sm:py-16 scroll-mt-[76px]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-7">
            <div className="max-w-2xl space-y-1.5">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Instant Slab Calculator
              </h2>
              <p className="text-sm text-slate-600">
                Upload your house plan or enter room dimensions to get a live BoQ and printable quote.
              </p>
            </div>

            <Tabs defaultValue="beam-block" className="space-y-6">
              <div className="w-full overflow-x-auto pb-1 scrollbar-none">
                <TabsList className="bg-white p-1 rounded-lg border border-slate-200 inline-flex shrink-0 gap-1 h-auto">
                  <TabsTrigger
                    value="beam-block"
                    className="rounded-md px-5 py-2.5 text-[13px] font-bold text-slate-600 transition-colors data-[state=active]:bg-[#095388] data-[state=active]:text-white data-[state=active]:shadow-none flex items-center gap-2"
                  >
                    <Layers className="h-4 w-4" strokeWidth={1.75} />
                    <span>Beam &amp; Block Slab</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="concrete-slab"
                    className="rounded-md px-5 py-2.5 text-[13px] font-bold text-slate-600 transition-colors data-[state=active]:bg-slate-900 data-[state=active]:text-white data-[state=active]:shadow-none flex items-center gap-2"
                  >
                    <Construction className="h-4 w-4" strokeWidth={1.75} />
                    <span>Solid Concrete</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="savings-compare"
                    className="rounded-md px-5 py-2.5 text-[13px] font-bold text-slate-600 transition-colors data-[state=active]:bg-slate-900 data-[state=active]:text-white data-[state=active]:shadow-none flex items-center gap-2"
                  >
                    <BarChart3 className="h-4 w-4" strokeWidth={1.75} />
                    <span>Cost Comparison</span>
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="beam-block" className="mt-0 outline-none">
                <CalculatorShell initialProjectData={null} />
              </TabsContent>

              <TabsContent value="concrete-slab" className="mt-0 outline-none">
                <ConcreteCalculator />
              </TabsContent>

              <TabsContent value="savings-compare" className="mt-0 outline-none">
                <ComparisonTab />
              </TabsContent>
            </Tabs>
          </div>
        </section>

        {/* 6. Consultation Strip + 4-Tile Recent Installations */}
        <TradeConsultationAndProjects />

        {/* 7. Site Inspection & Direct Quote Form (#inspection) */}
        <InspectionLeadSection />
      </main>

      {/* 8. Footer */}
      <Footer />

      {/* Mobile Sticky Action Bar (active only when area > 0) */}
      <MobileQuoteBar />
    </div>
  );
}
