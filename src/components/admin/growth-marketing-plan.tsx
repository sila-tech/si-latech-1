'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import {
  TrendingUp,
  Target,
  DollarSign,
  MessageSquare,
  Copy,
  Check,
  Megaphone,
  Video,
  Users,
  CheckCircle2,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Building2,
  PhoneCall,
  Share2,
  Compass,
  FileText,
  Calculator,
  Flame,
  Percent,
  Layers,
  ChevronRight,
  Info,
  Clapperboard,
  Zap,
} from 'lucide-react';
import Link from 'next/link';

export function GrowthMarketingPlan() {
  const { toast } = useToast();
  const [copiedScript, setCopiedScript] = useState<string | null>(null);
  const [budgetTier, setBudgetTier] = useState<'starter' | 'scaling'>('starter');

  const copyToClipboard = (text: string, id: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedScript(id);
    toast({
      title: 'Copied to Clipboard!',
      description: `${label} ready to paste in WhatsApp.`,
    });
    setTimeout(() => {
      setCopiedScript(null);
    }, 2500);
  };

  const SQM_SCRIPT = `Habari! For our SilaPrecast & EcoSlabs beam and block system, here is our straightforward pricing breakdown:

🔹 Materials Only (Precast Beams + Hollow Blocks):
KES 1,850 – KES 2,150 per m²
(Depending on whether your room spans use our residential Flat Beams or heavy-duty T-Beams).

🔹 Complete Finished Slab (Beams + Blocks + BRC Mesh + 50mm Concrete Topping):
KES 2,750 – KES 3,200 per m²

💡 Cost Comparison:
A conventional cast-in-situ concrete slab costs KES 4,200 – KES 4,800+ per m² and requires 4 weeks of timber shuttering and eucalyptus props. Our system saves you over 30% and installs in just 1 to 2 days with zero timber clutter!

📲 To get your exact factory quote down to the last shilling:
Simply share your architectural floor plan or rough room dimensions (e.g. Room 1: 4m × 4m, Sitting: 6m × 4m) right here on WhatsApp. Our engineering system will generate your complete beam schedule and formal PDF quote in under 10 minutes for free!`;

  const BRIEF_SCRIPT = `Hi Grace! Here is the video direction for SilaPrecast & EcoSlabs:

🎯 Goal: 20-30s punchy WhatsApp Status / Reel targeting home builders & developers.
🪝 Hook (0-3s): "Stop cutting a forest of timber to build a suspended slab in Kenya!" (Show dark messy eucalyptus props vs clean precast deck).
🎬 Core Value (3-15s): Show workers hand-placing precast beams & interlocking hollow blocks in 1-2 days. Mention 35% cost savings & zero timber formwork.
📢 Call to Action (15-20s): "Get an instant engineering quote in 10 minutes. Call or WhatsApp SilaPrecast & EcoSlabs or visit si-latech.web.app"`;

  return (
    <div className="space-y-8 pb-12">
      {/* Top Banner Header */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 sm:p-8 text-white border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute right-1/4 -bottom-16 w-48 h-48 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 space-y-4 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge className="bg-emerald-500 text-slate-950 font-bold px-3 py-1 flex items-center gap-1.5 shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Official Company Strategy</span>
            </Badge>
            <Badge variant="outline" className="text-indigo-300 border-indigo-700/60 bg-indigo-950/40">
              Q4 2026 – Scaling Roadmap
            </Badge>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
              SilaPrecast &amp; EcoSlabs: Growth, Marketing &amp; Sales Scale Plan
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
              Actionable operational playbook: converting the &ldquo;how much per m²&rdquo; objection, allocating monthly marketing capital, running viral short-form site videos, and scaling monthly slab completions across Kenya.
            </p>
          </div>

          {/* Quick Target KPI Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="bg-slate-800/80 backdrop-blur-md rounded-xl p-3 border border-slate-700/70">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Target Quotes</p>
              <p className="text-lg sm:text-xl font-bold text-white">40 – 60 / mo</p>
            </div>
            <div className="bg-slate-800/80 backdrop-blur-md rounded-xl p-3 border border-slate-700/70">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Target Slabs Sold</p>
              <p className="text-lg sm:text-xl font-bold text-emerald-400">6 – 10 Slabs / mo</p>
            </div>
            <div className="bg-slate-800/80 backdrop-blur-md rounded-xl p-3 border border-slate-700/70">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Target Revenue</p>
              <p className="text-lg sm:text-xl font-bold text-amber-400">KES 2.5M – 4.0M</p>
            </div>
            <div className="bg-slate-800/80 backdrop-blur-md rounded-xl p-3 border border-slate-700/70">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Quote Turnaround</p>
              <p className="text-lg sm:text-xl font-bold text-cyan-400">&lt; 10 Minutes</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <Tabs defaultValue="sqm" className="space-y-6">
        <TabsList className="grid grid-cols-2 md:grid-cols-4 bg-slate-100 p-1 rounded-xl h-auto border border-slate-200">
          <TabsTrigger value="sqm" className="py-2.5 text-xs sm:text-sm font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm">
            1. &ldquo;How Much/m²&rdquo; Playbook
          </TabsTrigger>
          <TabsTrigger value="marketing" className="py-2.5 text-xs sm:text-sm font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm">
            2. Marketing &amp; Videos
          </TabsTrigger>
          <TabsTrigger value="budget" className="py-2.5 text-xs sm:text-sm font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm">
            3. Monthly Budget &amp; ROI
          </TabsTrigger>
          <TabsTrigger value="sales" className="py-2.5 text-xs sm:text-sm font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm">
            4. Sales Scale Pipeline
          </TabsTrigger>
        </TabsList>

        {/* ========================================================================================= */}
        {/* PILLAR 1: "HOW MUCH PER SQUARE METRE" PLAYBOOK */}
        {/* ========================================================================================= */}
        <TabsContent value="sqm" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: The Script & One-Click Copy */}
            <div className="lg:col-span-7 space-y-6">
              <Card className="border-slate-200 shadow-sm overflow-hidden">
                <CardHeader className="bg-slate-50 border-b border-slate-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <Badge className="bg-emerald-600 text-white font-semibold mb-1">Conversion Script #1</Badge>
                      <CardTitle className="text-lg sm:text-xl font-bold text-slate-900">
                        The Master WhatsApp Square-Metre Response
                      </CardTitle>
                      <CardDescription className="text-xs text-slate-500">
                        Use whenever a client, contractor, or diaspora builder asks &ldquo;How much per square metre?&rdquo;
                      </CardDescription>
                    </div>
                    <Button
                      onClick={() => copyToClipboard(SQM_SCRIPT, 'sqm', 'Master SQM Script')}
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5"
                    >
                      {copiedScript === 'sqm' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      <span>{copiedScript === 'sqm' ? 'Copied!' : 'Copy Script'}</span>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-5">
                  <div className="bg-slate-900 text-slate-100 p-4 sm:p-5 rounded-xl font-mono text-xs sm:text-sm leading-relaxed whitespace-pre-wrap select-all border border-slate-800">
                    {SQM_SCRIPT}
                  </div>
                </CardContent>
                <CardFooter className="bg-slate-50 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between py-3">
                  <span className="flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                    Save this in WhatsApp Business Quick Replies as shortcut <code>/sqm</code>
                  </span>
                  <span className="font-semibold text-emerald-700">Converts ~45% into plan submissions</span>
                </CardFooter>
              </Card>

              {/* Why This Works Psychology Card */}
              <Card className="border-slate-200 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-indigo-600" />
                    The 3 Rules Behind This Answer
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3.5 text-sm text-slate-600">
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">1</span>
                    <div>
                      <strong className="text-slate-900 font-semibold">Never Dodge with &ldquo;It Depends&rdquo;:</strong> Builders interpret hesitation as either dishonesty or price inflation. Giving a clear range (KES 1,850 - 2,150 materials / KES 2,750 - 3,200 finished) builds instant credibility.
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">2</span>
                    <div>
                      <strong className="text-slate-900 font-semibold">Always Anchor Against In-Situ Costs:</strong> Mentioning the traditional KES 4,500/m² cost immediately makes our KES 2,800 finished rate look like an unbeatable 35% discount.
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">3</span>
                    <div>
                      <strong className="text-slate-900 font-semibold">Close with a 10-Minute Hook:</strong> Do not just end with a price; ask for room dimensions or their floor plan drawing so you can generate a formal PDF quote with our calculator right away.
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right: Price Matrix & Objections Cheat Sheet */}
            <div className="lg:col-span-5 space-y-6">
              {/* Comparative Price Matrix */}
              <Card className="border-slate-200 shadow-sm">
                <CardHeader className="pb-3">
                  <Badge variant="outline" className="w-fit text-blue-700 border-blue-300 mb-1">Pricing Matrix</Badge>
                  <CardTitle className="text-base font-bold text-slate-900">
                    SilaPrecast vs. Traditional In-Situ
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-1">
                    <div className="flex justify-between items-center text-xs text-emerald-800 font-bold uppercase tracking-wider">
                      <span>EcoSlabs Materials Only</span>
                      <span>Save 50%</span>
                    </div>
                    <div className="text-xl font-extrabold text-emerald-950">
                      KES 1,850 – 2,150 <span className="text-xs font-normal text-emerald-700">/ m²</span>
                    </div>
                    <p className="text-[11px] text-emerald-800">Includes Prestressed Beams + Hollow Infill Blocks</p>
                  </div>

                  <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/70 space-y-1">
                    <div className="flex justify-between items-center text-xs text-blue-800 font-bold uppercase tracking-wider">
                      <span>EcoSlabs Complete Finished</span>
                      <span>Save 35%</span>
                    </div>
                    <div className="text-xl font-extrabold text-blue-950">
                      KES 2,750 – 3,200 <span className="text-xs font-normal text-blue-700">/ m²</span>
                    </div>
                    <p className="text-[11px] text-blue-800">Beams + Blocks + BRC A142 Mesh + 50mm Concrete Topping</p>
                  </div>

                  <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/50 space-y-1">
                    <div className="flex justify-between items-center text-xs text-rose-800 font-bold uppercase tracking-wider">
                      <span>Traditional Cast Concrete (In-Situ)</span>
                      <span>Expensive</span>
                    </div>
                    <div className="text-xl font-extrabold text-rose-950 line-through decoration-rose-500">
                      KES 4,200 – 4,800+ <span className="text-xs font-normal text-rose-700">/ m²</span>
                    </div>
                    <p className="text-[11px] text-rose-800">Timber shuttering, plywood, heavy steel fixing &amp; 28-day wait</p>
                  </div>
                </CardContent>
              </Card>

              {/* Top 3 Objections Cheat Sheet */}
              <Card className="border-slate-200 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Flame className="h-4 w-4 text-amber-500" />
                    Objection Quick Responses
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs text-slate-600">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                    <p className="font-bold text-slate-900">&ldquo;Is precast strong enough for multi-story buildings?&rdquo;</p>
                    <p className="text-slate-700">Yes! Our beams use C50/60 high-strength concrete and high-tensile prestressed steel tendons certified to BS 8110 standards. They easily carry residential and commercial floor loads.</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                    <p className="font-bold text-slate-900">&ldquo;Can my regular fundi install this?&rdquo;</p>
                    <p className="text-slate-700">Absolutely. It installs like Lego without cranes or special machinery. We provide free layout installation guides and free phone supervision for your fundi on day one.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ========================================================================================= */}
        {/* PILLAR 2: MARKETING STRATEGY & VIDEO PLAYBOOK */}
        {/* ========================================================================================= */}
        <TabsContent value="marketing" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Video Content Strategy with Grace Waken */}
            <div className="lg:col-span-7 space-y-6">
              <Card className="border-slate-200 shadow-sm">
                <CardHeader className="bg-slate-50 border-b border-slate-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <Badge className="bg-rose-600 text-white font-semibold mb-1">Video Engine</Badge>
                      <CardTitle className="text-lg font-bold text-slate-900">
                        Short Video Playbook (TikTok, Reels &amp; Status)
                      </CardTitle>
                      <CardDescription className="text-xs text-slate-500">
                        4 high-converting 15–30 second concepts to commission from Grace Waken
                      </CardDescription>
                    </div>
                    <Button
                      onClick={() => copyToClipboard(BRIEF_SCRIPT, 'brief', 'Grace Waken Video Brief')}
                      size="sm"
                      variant="outline"
                      className="text-xs font-semibold flex items-center gap-1.5"
                    >
                      {copiedScript === 'brief' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedScript === 'brief' ? 'Copied Brief!' : 'Copy Brief for Grace'}</span>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-5 space-y-4">
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                          <Clapperboard className="h-4 w-4 text-rose-500" /> Concept 1: The Timber Shuttering Trap
                        </span>
                        <Badge className="bg-amber-100 text-amber-800 text-[10px]">Viral Hook</Badge>
                      </div>
                      <p className="text-xs text-slate-600">
                        <strong>Visual:</strong> Start with a shot looking into a messy, dark forest of eucalyptus props and bent nails. Cut abruptly to our clean, open room underneath a precast slab.
                      </p>
                      <p className="text-xs text-slate-700 bg-slate-50 p-2 rounded border border-slate-200/80 font-mono">
                        Voiceover: &ldquo;If your contractor is still telling you to buy 300 eucalyptus poles to do your first floor in 2026, you are wasting KES 150,000. Switch to SilaPrecast EcoSlabs.&rdquo;
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                          <Video className="h-4 w-4 text-blue-500" /> Concept 2: 48-Hour Slab Installation Timelapse
                        </span>
                        <Badge className="bg-blue-100 text-blue-800 text-[10px]">Proof of Speed</Badge>
                      </div>
                      <p className="text-xs text-slate-600">
                        <strong>Visual:</strong> Fast-paced montage using our real site photos and footage showing beams placed on masonry walls, workers dropping blocks between them, and mesh unrolled.
                      </p>
                      <p className="text-xs text-slate-700 bg-slate-50 p-2 rounded border border-slate-200/80 font-mono">
                        Voiceover: &ldquo;Day 1: Precast beams delivered. Day 2: Infill blocks laid and conduits in. Ready for concrete screed with zero shuttering.&rdquo;
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                          <DollarSign className="h-4 w-4 text-emerald-500" /> Concept 3: The Real Receipt Breakdown
                        </span>
                        <Badge className="bg-emerald-100 text-emerald-800 text-[10px]">High Conversion</Badge>
                      </div>
                      <p className="text-xs text-slate-600">
                        <strong>Visual:</strong> Display a real project in Kiambu/Ruiru. Break down total cost comparison on screen with clear graphics.
                      </p>
                      <p className="text-xs text-slate-700 bg-slate-50 p-2 rounded border border-slate-200/80 font-mono">
                        Voiceover: &ldquo;Traditional slab for this 140m² house was quoted at KES 620,000. SilaPrecast completed it for KES 410,000. That is KES 210,000 back in the owner&rsquo;s pocket.&rdquo;
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Fundi Partner Circle */}
              <Card className="border-slate-200 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Users className="h-5 w-5 text-teal-600" />
                    The &ldquo;Fundi Partner Circle&rdquo; (B2B Referral System)
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Masons and site foremen decide what slab systems clients buy. Turn them into your sales force.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-slate-600">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 bg-teal-50/60 rounded-xl border border-teal-200">
                      <p className="text-xs font-bold text-teal-900 uppercase">Per Metre Commission</p>
                      <p className="text-lg font-extrabold text-teal-950">KES 20 – 30 / lm</p>
                      <p className="text-[11px] text-teal-800 mt-1">Paid directly to the fundi or foreman upon client order confirmation.</p>
                    </div>
                    <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-200">
                      <p className="text-xs font-bold text-indigo-900 uppercase">Completed Slab Bonus</p>
                      <p className="text-lg font-extrabold text-indigo-950">KES 5,000 – 10,000</p>
                      <p className="text-[11px] text-indigo-800 mt-1">Lump-sum commission on full residential slabs (120m² – 250m²).</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600">
                    Equip registered fundis with printed site flyers and our mobile calculator link so they can price slabs directly for their clients on site.
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Right: Daily WhatsApp Rhythm */}
            <div className="lg:col-span-5 space-y-6">
              <Card className="border-slate-200 shadow-sm">
                <CardHeader className="pb-3">
                  <Badge variant="outline" className="w-fit text-emerald-700 border-emerald-300 mb-1">Daily Cadence</Badge>
                  <CardTitle className="text-base font-bold text-slate-900">
                    The 4-Post Daily WhatsApp Status Rhythm
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    WhatsApp Status is the highest-converting closing channel in Kenyan construction.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3.5 text-xs text-slate-600">
                  <div className="flex items-start gap-2.5 p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 w-16 shrink-0">8:00 AM</span>
                    <div>
                      <strong className="text-slate-900">Morning Factory Yard Activity:</strong> Photo/clip of precast beams being inspected or loaded onto trucks in Ruiru. Shows high demand.
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 w-16 shrink-0">11:30 AM</span>
                    <div>
                      <strong className="text-slate-900">Site Progress Action:</strong> Workers dropping hollow blocks between beams or unrolling BRC wire mesh. Shows ease of assembly.
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 w-16 shrink-0">3:30 PM</span>
                    <div>
                      <strong className="text-slate-900">Engineering / Tech Detail:</strong> Close-up of T-beam tendons or block seating rebates with a simple educational tip. Builds authority.
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                    <span className="font-bold text-slate-900 w-16 shrink-0">6:30 PM</span>
                    <div>
                      <strong className="text-slate-900">Daily Call-to-Action:</strong> &ldquo;Building next month? Send your floor plan tonight to receive your itemized schedule by tomorrow morning.&rdquo;
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Geo-Targeting Strategy */}
              <Card className="border-slate-200 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Compass className="h-4 w-4 text-blue-600" />
                    High-Growth Geographic Zones
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-slate-600">
                  <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                    <span className="font-semibold text-slate-800">Primary Hub (Low Transport)</span>
                    <Badge className="bg-emerald-100 text-emerald-800">Ruiru, Juja, Thika, Kiambu</Badge>
                  </div>
                  <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                    <span className="font-semibold text-slate-800">Secondary Growth Corridors</span>
                    <Badge className="bg-blue-100 text-blue-800">Kitengela, Rongai, Machakos</Badge>
                  </div>
                  <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                    <span className="font-semibold text-slate-800">Mt. Kenya &amp; Rift Valley</span>
                    <Badge className="bg-purple-100 text-purple-800">Nakuru, Naivasha, Nanyuki</Badge>
                  </div>
                  <div className="flex justify-between items-center py-1.5">
                    <span className="font-semibold text-slate-800">Diaspora Investors</span>
                    <Badge className="bg-amber-100 text-amber-800">US, UK, Gulf Region</Badge>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ========================================================================================= */}
        {/* PILLAR 3: MONTHLY BUDGET & ROI CALCULATOR */}
        {/* ========================================================================================= */}
        <TabsContent value="budget" className="space-y-6">
          {/* Tier Switcher Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <h3 className="text-base font-bold text-slate-900">Select Monthly Investment Tier</h3>
              <p className="text-xs text-slate-500">Compare starter launch budget vs aggressive scale budget.</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={() => setBudgetTier('starter')}
                size="sm"
                variant={budgetTier === 'starter' ? 'default' : 'outline'}
                className={budgetTier === 'starter' ? 'bg-indigo-600 hover:bg-indigo-700 text-white font-bold' : ''}
              >
                Tier 1: Starter (KES 45K)
              </Button>
              <Button
                onClick={() => setBudgetTier('scaling')}
                size="sm"
                variant={budgetTier === 'scaling' ? 'default' : 'outline'}
                className={budgetTier === 'scaling' ? 'bg-indigo-600 hover:bg-indigo-700 text-white font-bold' : ''}
              >
                Tier 2: Scaling (KES 95K)
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Detailed Budget Breakdown Table */}
            <div className="lg:col-span-7 space-y-6">
              <Card className="border-slate-200 shadow-sm">
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-center">
                    <div>
                      <Badge className="bg-indigo-600 text-white mb-1">
                        {budgetTier === 'starter' ? 'Starter Foundation' : 'Aggressive Scale'}
                      </Badge>
                      <CardTitle className="text-lg font-bold text-slate-900">
                        {budgetTier === 'starter' ? 'KES 42,000 – 45,000 / Month' : 'KES 90,000 – 95,000 / Month'}
                      </CardTitle>
                    </div>
                    <span className="text-2xl font-black text-slate-900">
                      {budgetTier === 'starter' ? 'KES 45,000' : 'KES 95,000'}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="divide-y divide-slate-100 text-sm">
                    {budgetTier === 'starter' ? (
                      <>
                        <div className="p-4 flex items-center justify-between">
                          <div className="space-y-0.5">
                            <span className="font-semibold text-slate-900">Meta Ads (Click-to-WhatsApp)</span>
                            <p className="text-xs text-slate-500">KES 650/day targeting homeowners &amp; builders in Nairobi/Kiambu</p>
                          </div>
                          <span className="font-bold text-slate-900">KES 20,000</span>
                        </div>
                        <div className="p-4 flex items-center justify-between">
                          <div className="space-y-0.5">
                            <span className="font-semibold text-slate-900">Video Content (Grace Waken)</span>
                            <p className="text-xs text-slate-500">4 edited short TikTok/Status videos using real site clips</p>
                          </div>
                          <span className="font-bold text-slate-900">KES 14,000</span>
                        </div>
                        <div className="p-4 flex items-center justify-between">
                          <div className="space-y-0.5">
                            <span className="font-semibold text-slate-900">Google Search Ads (Intent Keywords)</span>
                            <p className="text-xs text-slate-500">High-intent searches (&ldquo;precast slabs Kenya&rdquo;, &ldquo;beam block Ruiru&rdquo;)</p>
                          </div>
                          <span className="font-bold text-slate-900">KES 8,000</span>
                        </div>
                        <div className="p-4 flex items-center justify-between">
                          <div className="space-y-0.5">
                            <span className="font-semibold text-slate-900">Printed Site Flyers &amp; Measurement Cards</span>
                            <p className="text-xs text-slate-500">Distributed to site fundis and hardware shops in Ruiru/Juja</p>
                          </div>
                          <span className="font-bold text-slate-900">KES 3,000</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="p-4 flex items-center justify-between">
                          <div className="space-y-0.5">
                            <span className="font-semibold text-slate-900">Meta Ads (WhatsApp Funnel &amp; Diaspora)</span>
                            <p className="text-xs text-slate-500">KES 1,500/day covering Nairobi Metro, Mt. Kenya, and UK/US Diaspora</p>
                          </div>
                          <span className="font-bold text-slate-900">KES 45,000</span>
                        </div>
                        <div className="p-4 flex items-center justify-between">
                          <div className="space-y-0.5">
                            <span className="font-semibold text-slate-900">Google Search &amp; Local Map Ads</span>
                            <p className="text-xs text-slate-500">Dominating commercial and residential precast search terms</p>
                          </div>
                          <span className="font-bold text-slate-900">KES 20,000</span>
                        </div>
                        <div className="p-4 flex items-center justify-between">
                          <div className="space-y-0.5">
                            <span className="font-semibold text-slate-900">Dedicated Site Content &amp; Videographer</span>
                            <p className="text-xs text-slate-500">8–10 high-resolution site walk-throughs &amp; customer video testimonials</p>
                          </div>
                          <span className="font-bold text-slate-900">KES 20,000</span>
                        </div>
                        <div className="p-4 flex items-center justify-between">
                          <div className="space-y-0.5">
                            <span className="font-semibold text-slate-900">Fundi Partner Kits &amp; Branded Gear</span>
                            <p className="text-xs text-slate-500">Reflective site jackets, 10m tape measures, and referral rewards</p>
                          </div>
                          <span className="font-bold text-slate-900">KES 10,000</span>
                        </div>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right: Output & Unit Economics Card */}
            <div className="lg:col-span-5 space-y-6">
              <Card className="border-slate-200 shadow-sm bg-gradient-to-b from-white to-slate-50">
                <CardHeader className="pb-3">
                  <Badge variant="outline" className="w-fit text-emerald-700 border-emerald-300 mb-1">Projected Return</Badge>
                  <CardTitle className="text-base font-bold text-slate-900">
                    Expected Pipeline &amp; ROI
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>WhatsApp Inquiries</span>
                      <strong className="text-slate-900">{budgetTier === 'starter' ? '90 – 120 leads' : '220 – 300 leads'}</strong>
                    </div>
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>Full PDF Quotes Generated</span>
                      <strong className="text-slate-900">{budgetTier === 'starter' ? '25 – 35 quotes' : '60 – 80 quotes'}</strong>
                    </div>
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>Free Site Visits &amp; Measures</span>
                      <strong className="text-slate-900">{budgetTier === 'starter' ? '6 – 10 visits' : '15 – 25 visits'}</strong>
                    </div>
                    <div className="flex justify-between text-xs text-slate-600 font-bold border-t border-slate-200 pt-2">
                      <span className="text-emerald-800">Closed Slab Orders</span>
                      <strong className="text-emerald-700 text-sm">{budgetTier === 'starter' ? '3 – 5 Slabs' : '8 – 12 Slabs'}</strong>
                    </div>
                  </div>

                  <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 space-y-1">
                    <p className="text-xs font-bold text-emerald-950 uppercase tracking-wider">The Breakeven Math</p>
                    <p className="text-xs text-emerald-800 leading-relaxed">
                      A typical 150m² residential slab has a project value of ~<strong>KES 420,000</strong>.
                      Closing just <strong>ONE single slab</strong> fully covers this entire marketing budget with substantial profit leftover!
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ========================================================================================= */}
        {/* PILLAR 4: SALES SCALING PIPELINE */}
        {/* ========================================================================================= */}
        <TabsContent value="sales" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* The 6-Stage Conversion Funnel */}
            <div className="lg:col-span-8 space-y-6">
              <Card className="border-slate-200 shadow-sm">
                <CardHeader>
                  <Badge className="bg-blue-600 text-white w-fit mb-1">Operational Funnel</Badge>
                  <CardTitle className="text-lg font-bold text-slate-900">
                    The 6-Stage SilaPrecast Conversion Pipeline
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Standard operating procedure from the moment a lead contacts us on WhatsApp to order completion.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-start gap-3 p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
                      <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">1</span>
                      <div className="space-y-0.5">
                        <strong className="text-sm font-semibold text-slate-900">Immediate WhatsApp Reply (&lt; 5 Mins):</strong>
                        <p className="text-xs text-slate-600">Send the Master Square-Metre Script. Do not delay—leads contact 2-3 suppliers at the same time.</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
                      <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-800 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">2</span>
                      <div className="space-y-0.5">
                        <strong className="text-sm font-semibold text-slate-900">Collect Plan or Room Spans:</strong>
                        <p className="text-xs text-slate-600">Ask for architectural drawing, engineer sketch, or rough room measurements (length &amp; width).</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 bg-emerald-50/70 rounded-xl border border-emerald-200 shadow-xs">
                      <span className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">3</span>
                      <div className="space-y-0.5">
                        <strong className="text-sm font-semibold text-emerald-950">The 10-Minute PDF Quote SLA:</strong>
                        <p className="text-xs text-emerald-800">
                          Use the SilaPrecast Calculator app to input the rooms and click <strong>&ldquo;Generate PDF Quote&rdquo;</strong>. Send the branded PDF with beam schedule on WhatsApp immediately.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
                      <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">4</span>
                      <div className="space-y-0.5">
                        <strong className="text-sm font-semibold text-slate-900">Offer Free Laser Span Measurement:</strong>
                        <p className="text-xs text-slate-600">&ldquo;Our technician is visiting a site nearby tomorrow. Let us stop by to verify your wall bearings with our laser meter for free.&rdquo;</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
                      <span className="w-7 h-7 rounded-full bg-purple-100 text-purple-800 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">5</span>
                      <div className="space-y-0.5">
                        <strong className="text-sm font-semibold text-slate-900">Deposit Paid &amp; Custom Precasting:</strong>
                        <p className="text-xs text-slate-600">Collect 50%–70% deposit. Factory yard casts and cuts beams to exact millimeter site spans.</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
                      <span className="w-7 h-7 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">6</span>
                      <div className="space-y-0.5">
                        <strong className="text-sm font-semibold text-slate-900">Site Offloading, Screed &amp; Testimonial:</strong>
                        <p className="text-xs text-slate-600">Beams and blocks offloaded directly onto walls. Collect final balance, take site video for TikTok, and request client review.</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Upsell Revenue Boosters */}
            <div className="lg:col-span-4 space-y-6">
              <Card className="border-slate-200 shadow-sm">
                <CardHeader className="pb-3">
                  <Badge variant="outline" className="w-fit text-amber-700 border-amber-300 mb-1">Revenue Maximizers</Badge>
                  <CardTitle className="text-base font-bold text-slate-900">
                    High-Margin Add-Ons
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs text-slate-600">
                  <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 space-y-1">
                    <p className="font-bold text-amber-950">1. Concrete Cabro Paving Blocks</p>
                    <p className="text-amber-900">Every client building a suspended floor will eventually pave their compound or driveway. Add an optional line item for Cabros at factory-direct rates.</p>
                  </div>

                  <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-200 space-y-1">
                    <p className="font-bold text-blue-950">2. BRC Mesh A142 &amp; Cement Bundle</p>
                    <p className="text-blue-900">Offer to bundle the topping screed materials (welded wire fabric + cement bags) so the client gets one complete delivery truck.</p>
                  </div>

                  <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-1">
                    <p className="font-bold text-emerald-950">3. Precast Boundary Wall Panels</p>
                    <p className="text-emerald-900">Ideal for residential estates and perimeter security walls. Rapid installation that cuts walling labor by 70%.</p>
                  </div>
                </CardContent>
              </Card>

              {/* Quick Action Shortcuts */}
              <Card className="border-slate-200 shadow-sm bg-slate-900 text-white">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold text-white flex items-center gap-2">
                    <Zap className="h-4 w-4 text-amber-400" /> Quick Operations
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  <Link
                    href="/#calculator"
                    className="w-full flex items-center justify-between p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors text-xs font-semibold text-white border border-slate-700"
                  >
                    <span className="flex items-center gap-2">
                      <Calculator className="h-4 w-4 text-emerald-400" /> Open Engineering Calculator
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </Link>

                  <Link
                    href="/admin?tab=quotes"
                    className="w-full flex items-center justify-between p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors text-xs font-semibold text-white border border-slate-700"
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-blue-400" /> View Customer Quotes
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
