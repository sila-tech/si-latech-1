'use client';

import React from 'react';
import { Header } from '@/components/header';
import { UltraVisualHero } from '@/components/landing/ultra-visual-hero';
import { EcosystemBanner } from '@/components/landing/ecosystem-banner';
import { VisualProductGrid } from '@/components/landing/visual-product-grid';
import { VisualSplitSection } from '@/components/landing/visual-split-section';
import { CenterpieceFeatureHub } from '@/components/landing/centerpiece-feature-hub';
import { SmartFeatureBanner } from '@/components/landing/smart-feature-banner';
import { InspectionLeadSection } from '@/components/landing/inspection-lead-section';
import { Footer } from '@/components/footer';
import { MobileQuoteBar } from '@/components/mobile-quote-bar';

// SilaCalc Material Estimator
import { CalculatorShell } from '@/components/silacalc/calculator-shell';
import { ConcreteCalculator } from '@/components/silacalc/concrete-calculator';
import { ComparisonTab } from '@/components/silacalc/comparison-tab';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Layers, Construction, BarChart3 } from 'lucide-react';

export default function Home() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-white text-[#141619] selection:bg-[#095388] selection:text-white">
      {/* 1. Fixed Minimalist Navigation Header (76px) */}
      <Header />

      <main className="flex-1">
        {/* 2. Full-Bleed Architectural Hero */}
        <UltraVisualHero />

        {/* 3. Minimalist 4-Metric Structural Ledger Strip */}
        <EcosystemBanner />

        {/* 4. Core Precast Systems — 2x2 Editorial Grid */}
        <VisualProductGrid />

        {/* 5. Conventional In-Situ vs. SI-LATECH Precast Split */}
        <VisualSplitSection />

        {/* 6. Architectural Photo & Technical Specification Ledger */}
        <CenterpieceFeatureHub />

        {/* 7. Recent Kenyan Field Installations */}
        <SmartFeatureBanner />

        {/* 8. Clean Material Estimator & Plan Upload (#calculator) */}
        <section
          id="calculator"
          className="w-full bg-[#FAF9F7] py-20 sm:py-24 border-t border-[#E4E2DC] scroll-mt-[76px]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#095388]">
                Material Estimator
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#141619]">
                Slab Quantity &amp; Cost Calculator
              </h2>
              <p className="text-[14.5px] text-[#4B5262] leading-relaxed">
                Upload an architectural floor plan (PDF/PNG) or enter room dimensions to generate a bill of quantities and printable quotation.
              </p>
            </div>

            <Tabs defaultValue="beam-block" className="space-y-8">
              <div className="w-full overflow-x-auto pb-1 scrollbar-none">
                <TabsList className="bg-white p-1 rounded-[6px] border border-[#E4E2DC] inline-flex shrink-0 gap-1 h-auto">
                  <TabsTrigger
                    value="beam-block"
                    className="rounded-[4px] px-5 py-2.5 text-[13px] font-medium text-[#4B5262] transition-colors data-[state=active]:bg-[#095388] data-[state=active]:text-white data-[state=active]:shadow-none flex items-center gap-2"
                  >
                    <Layers className="h-4 w-4" strokeWidth={1.75} />
                    <span>Beam &amp; Block Slab</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="concrete-slab"
                    className="rounded-[4px] px-5 py-2.5 text-[13px] font-medium text-[#4B5262] transition-colors data-[state=active]:bg-[#141619] data-[state=active]:text-white data-[state=active]:shadow-none flex items-center gap-2"
                  >
                    <Construction className="h-4 w-4" strokeWidth={1.75} />
                    <span>Solid Concrete</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="savings-compare"
                    className="rounded-[4px] px-5 py-2.5 text-[13px] font-medium text-[#4B5262] transition-colors data-[state=active]:bg-[#141619] data-[state=active]:text-white data-[state=active]:shadow-none flex items-center gap-2"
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

        {/* 9. Site Inspection & Direct Quotation Desk */}
        <InspectionLeadSection />
      </main>

      {/* 10. Editorial WordPress Footer */}
      <Footer />

      {/* Mobile Sticky Action Bar (active only when area > 0) */}
      <MobileQuoteBar />
    </div>
  );
}
