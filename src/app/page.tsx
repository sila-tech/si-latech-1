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

// SilaCalc Engineering Suite
import { CalculatorShell } from '@/components/silacalc/calculator-shell';
import { ConcreteCalculator } from '@/components/silacalc/concrete-calculator';
import { ComparisonTab } from '@/components/silacalc/comparison-tab';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Layers, Construction, TrendingUp, Calculator as CalcIcon } from 'lucide-react';

export default function Home() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-black text-white selection:bg-amber-500 selection:text-black">
      
      {/* 1. Slim 60px Fixed Header */}
      <Header />

      {/* 2. Full-Viewport Hero Banner (calc(100vh - 60px)) */}
      <UltraVisualHero />

      {/* 3. Full-Bleed Ecosystem Banner + Borderless 4-Icon Strip */}
      <EcosystemBanner />

      {/* 4. Visual-First Product Cards (2x2 Grid) */}
      <VisualProductGrid />

      {/* 5. Day / Night (Before / After) Full-Bleed Visual Split */}
      <VisualSplitSection />

      {/* 6. 6-Callout Centerpiece Feature Hub (Light Neutral Canvas #ededed) */}
      <CenterpieceFeatureHub />

      {/* 7. Full-Bleed Smart Feature Banner */}
      <SmartFeatureBanner />

      {/* Interactive Slab Estimator & AI Plan Reader Suite (#calculator) */}
      <section id="calculator" className="py-20 bg-slate-900 border-y border-slate-800 scroll-mt-[60px]">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/10 border border-amber-500/30 px-4 py-1.5 text-xs font-bold text-amber-400">
              <CalcIcon className="h-3.5 w-3.5 text-amber-400 animate-pulse" />
              <span>SilaCalc™ Engineering Engine</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
              INTERACTIVE MATERIAL ESTIMATOR &amp; AI PLAN READER
            </h2>
            <p className="text-slate-400 text-xs sm:text-sm font-semibold uppercase tracking-wider">
              Upload architectural blueprints (PDF/PNG) or input room spans for instant beam and block manufacturing schedules.
            </p>
          </div>

          <Tabs defaultValue="beam-block" className="space-y-8">
            <div className="flex justify-center w-full overflow-x-auto pb-2 scrollbar-none">
              <TabsList className="bg-slate-950 p-1.5 rounded-full border border-slate-800 shadow-xl inline-flex shrink-0 gap-1.5">
                <TabsTrigger 
                  value="beam-block" 
                  className="rounded-full px-6 py-2.5 text-xs font-black uppercase tracking-wider transition-all duration-300 data-[state=active]:bg-amber-500 data-[state=active]:text-slate-950 flex items-center gap-2"
                >
                  <Layers className="h-4 w-4" /> Beam &amp; Block Slab
                </TabsTrigger>
                <TabsTrigger 
                  value="concrete-slab" 
                  className="rounded-full px-6 py-2.5 text-xs font-black uppercase tracking-wider transition-all duration-300 data-[state=active]:bg-white data-[state=active]:text-slate-950 flex items-center gap-2"
                >
                  <Construction className="h-4 w-4" /> Solid Concrete
                </TabsTrigger>
                <TabsTrigger 
                  value="savings-compare" 
                  className="rounded-full px-6 py-2.5 text-xs font-black uppercase tracking-wider transition-all duration-300 data-[state=active]:bg-emerald-500 data-[state=active]:text-white flex items-center gap-2"
                >
                  <TrendingUp className="h-4 w-4" /> 40% Savings Audit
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

      {/* 8. Centered Pill-Input Lead / Inspection Section */}
      <InspectionLeadSection />

      {/* 9. Ultra-Slim Footer */}
      <Footer />

      {/* Mobile Sticky Action Bar */}
      <MobileQuoteBar />

    </div>
  );
}
