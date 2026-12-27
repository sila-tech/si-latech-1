import { NextRequest, NextResponse } from 'next/server';
import {
  MASTER_SYSTEM_PROMPT,
  buildCompetitorAuditPrompt,
  buildContentGeneratorPrompt,
  buildAdCreativePrompt,
  CompetitorAuditInput,
  ContentGeneratorInput,
  AdCreativeInput,
  CompetitorAuditOutput,
  ContentGeneratorOutput,
  AdCreativeOutput,
} from '@/lib/marketing-ai-prompts';
import { loadLivePricingRates } from '@/lib/whatsapp-ai-closer';
import { calculatePerSqmPricing } from '@/lib/per-sqm-pricing';

const API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY || '';

/**
 * Execute Gemini REST generateContent call with strict JSON response guarantee
 */
async function callGeminiMarketingAi(systemPrompt: string, userPrompt: string) {
  if (!API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured in backend environment variables.');
  }

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
  let lastError: any = null;

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`;
      const payload = {
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        systemInstruction: { parts: [{ text: systemPrompt }] },
        generationConfig: {
          temperature: 0.7,
          responseMimeType: 'application/json',
        },
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Gemini API (${model}) failed with HTTP ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error(`Empty response received from Gemini (${model})`);
      }

      let cleanJson = rawText.trim();
      if (cleanJson.startsWith('```json')) {
        cleanJson = cleanJson.replace(/^```json\s*/i, '').replace(/\s*```$/i, '');
      } else if (cleanJson.startsWith('```')) {
        cleanJson = cleanJson.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      return JSON.parse(cleanJson);
    } catch (err: any) {
      console.warn(`Attempt with ${model} encountered error:`, err.message);
      lastError = err;
    }
  }

  throw lastError || new Error('Failed to run Marketing AI flow with available Gemini models.');
}

async function buildLivePricingFallback(
  action: string,
  payload: any
): Promise<CompetitorAuditOutput | ContentGeneratorOutput | AdCreativeOutput | Record<string, any>> {
  const rates = await loadLivePricingRates();
  const perSqm = calculatePerSqmPricing(rates);
  const flatSupply = Math.round(perSqm.flat.clientQuoteSupplyPerSqm).toLocaleString('en-KE');
  const tbeamSupply = Math.round(perSqm.tbeam.clientQuoteSupplyPerSqm).toLocaleString('en-KE');

  if (action === 'competitor_audit') {
    const comp = payload?.competitor_name_or_url || 'Conventional Timber Formwork Slab Contractors';
    return {
      competitor: comp,
      swot_analysis: {
        strengths: [
          'Familiar traditional method known by informal site fundis',
          'Materials (timber, poles, marine boards) widely stocked at hardware yards',
        ],
        weaknesses: [
          'KES 180,000–300,000+ wasted on single-use timber shuttering, trappers & dense propping',
          '21–28 days curing delay before upper-floor masonry or plastering can proceed',
          'Heavy dead-weight slabs requiring oversized beams & columns',
        ],
        opportunities: [
          `Counter-position SilaPrecast Flat Beams (~KES ${flatSupply}/m² supply) & Zero-Formwork T-Beams (~KES ${tbeamSupply}/m² supply) saving up to 40%`,
          'Convert Facebook/Instagram Click-to-WhatsApp traffic directly into instant PDF quotes on +254 185 218 251',
        ],
        threats: [
          'Contractors quoting artificially low labour-only estimates that hide timber & propping waste',
        ],
      },
      customer_pain_points: [
        'Runaway timber & marine-board budgets that cannot be reused',
        'Uneven ceilings requiring thick, expensive plastering mortar',
        'Slow 4-week slab turnaround stalling diaspora & residential builds',
      ],
      messaging_gaps: [
        'Zero instant per-m² transparency or downloadable official engineering quotes on WhatsApp',
        'No BS 8110 factory-prestressed quality guarantee',
      ],
      recommended_campaign_angles: [
        {
          angle_name: 'Zero-Formwork 40% Slab Savings',
          hook_premise: 'Why spend KES 250,000 on timber you throw away when Prestressed T-Beams need ZERO formwork?',
          recommended_action: 'Run 5-photo site proof carousel on FB/IG into Click-to-WhatsApp (+254 185 218 251) where WhatsApp AI issues an instant PDF quote.',
        },
        {
          angle_name: '2-Day Slab Installation Challenge',
          hook_premise: 'Watch a 150 m² residential slab in Ruiru go up in 48 hours with level ceilings ready for plaster.',
          recommended_action: 'Target Ruiru, Thika, Kamulu, Nyeri, Meru & Isiolo builders aged 26–60 with KES 300–500/day Click-to-WhatsApp ads.',
        },
      ],
      high_intent_keywords: [
        'precast beam and block slab price kenya',
        'prestressed t beam slab cost per sqm',
        'cheapest suspended slab kenya',
        'ecoslabs precast ruiru',
        'beam and block vs solid slab kenya',
      ],
      executive_summary: `Out-position ${comp} by leading with SilaPrecast's live ~KES ${flatSupply}/m² Flat Beam and ~KES ${tbeamSupply}/m² Zero-Formwork T-Beam rates, backed by instant WhatsApp AI PDF quoting on +254 185 218 251.`,
    };
  }

  if (action === 'ad_creative') {
    return {
      google_search_ads: {
        headlines: [
          'Save 40% On Concrete Slabs',
          `Precast Slabs KES ${flatSupply}/m²`,
          'Zero Formwork T-Beam Slabs',
          'Instant Slab Quote Online',
          'SilaPrecast Ruiru Kenya',
        ],
        descriptions: [
          'BS-standard Prestressed T-Beams & Flat Beams. Zero timber waste. Installed in 2 days!',
          `Flat Beams ~KES ${flatSupply}/m² & T-Beams ~KES ${tbeamSupply}/m². Get your instant PDF quote on WhatsApp!`,
        ],
        callouts: ['Zero Formwork T-Beams', 'Save Up To 40%', 'Ruiru Yard · Nationwide', 'Instant PDF Quotes'],
        display_path: 'silaprecast.co.ke/Slab-Quote',
      },
      meta_feed_ad: {
        primary_text:
          `Save up to 40% on your suspended slab! 🏗️\n\n` +
          `Stop burning KES 200,000+ on timber formwork and 28-day delays. Build faster with SilaPrecast & EcoSlabs:\n` +
          `• Flat Precast Beams (~KES ${flatSupply}/m² supply) — No trappers, fewer props & level ceiling\n` +
          `• Prestressed T-Beams (~KES ${tbeamSupply}/m² supply) — ZERO formwork, single up to 4.2m (doubled above 4.2m)\n` +
          `• Sound & vibration proof · BS 8110 factory quality\n\n` +
          `Tap "Send WhatsApp Message" with your slab size (m² or room dimensions) to get your official PDF quote in 30 seconds!`,
        headline: 'Save up to 40% on your slab — Instant WhatsApp PDF Quote!',
        cta_button: 'Send WhatsApp Message',
        visual_concept_prompt: ' crisp 4:5 real Kenyan construction site photo showing SilaPrecast T-beams and hollow blocks neatly laid on masonry walls with zero timber shuttering underneath.',
        target_demographics: 'Kenya builders, homeowners & contractors aged 26–60 across Ruiru, Kiambu, Kamulu, Thika, Nyeri, Meru, Embu & Isiolo.',
      },
      tiktok_video_ad: {
        hook_3s: 'Stop buying timber shuttering you are going to throw away! 🛑🏗️',
        visual_concept: 'Split shot of chaotic timber propping forest vs clean SilaPrecast zero-formwork T-beam deck in Ruiru.',
        script_voiceover: `If you're building a maisonette or apartments in Kenya, conventional timber formwork wastes hundreds of thousands of shillings. With SilaPrecast Flat Beams from KES ${flatSupply} per square meter and Zero-Formwork T-Beams, your slab goes up in 2 days and saves up to 40%. Message +254 185 218 251 on WhatsApp with your room sizes for an instant PDF quote!`,
        on_screen_text: [
          'STOP WASTING KES 250K ON TIMBER 🪵❌',
          `Flat Beams: ~KES ${flatSupply}/m²`,
          `Zero-Formwork T-Beams: ~KES ${tbeamSupply}/m²`,
          'WhatsApp 0185 218 251 → Instant PDF Quote 📄',
        ],
        cta_button: 'WhatsApp Us for Instant Quote',
      },
      ab_test_variants: [
        {
          variant: 'Variant A — Cost-Per-m² Transparency',
          hypothesis: 'Showing live per-m² precast supply pricing upfront filters high-intent builders ready for a quote.',
          headline: `Precast Slabs from ~KES ${flatSupply}/m²`,
          body_copy: `Send your slab area (e.g. 120 sqm) on WhatsApp to +254 185 218 251 and receive your official SilaPrecast PDF quote immediately.`,
          cta: 'Send WhatsApp Message',
        },
        {
          variant: 'Variant B — Zero-Formwork Speed',
          hypothesis: 'Highlighting zero timber shuttering and 2-day installation wins diaspora and developer leads.',
          headline: 'Zero Timber Formwork · Slab Ready in 2 Days',
          body_copy: 'Prestressed T-Beams need zero deck props and zero marine boards (single up to 4.2m, doubled above 4.2m), while Flat Beams span up to 6.0m. Save up to 40% vs solid concrete slabs!',
          cta: 'Get Free Quote on WhatsApp',
        },
        {
          variant: 'Variant C — Smooth Level Ceiling & Acoustic Comfort',
          hypothesis: 'Homeowners building family maisonettes respond strongly to hollow-block sound insulation and clean ceilings.',
          headline: 'Soundproof, Level Ceilings — 40% Lower Slab Cost',
          body_copy: 'Hollow concrete infill blocks cut slab dead-weight and block upstairs footstep noise while leaving a smooth soffit ready for plaster.',
          cta: 'Calculate My Slab Cost',
        },
      ],
    };
  }

  const platform = payload?.platform || 'facebook';
  const topic = payload?.topic || 'Save up to 40% on your suspended slab with SilaPrecast & EcoSlabs';
  return {
    platform,
    title: topic,
    hook: 'Still spending KES 200,000+ on timber formwork for a single slab? Here is how smart Kenyan builders cut slab costs by up to 40%. 🏗️',
    content:
      `Still spending KES 200,000+ on timber formwork for a single slab? 🏗️\n\n` +
      `With **SilaPrecast & EcoSlabs**, your factory-prestressed beams and hollow blocks arrive ready to lay straight onto your walls:\n` +
      `• **Flat Precast Beams** (~KES ${flatSupply}/m² supply) — No trappers, far fewer props & smooth level ceiling\n` +
      `• **Prestressed T-Beams** (~KES ${tbeamSupply}/m² supply) — **ZERO formwork**, single up to 4.2m (doubled above 4.2m)\n` +
      `• **Installed in 1–2 days** · Sound & vibration proof · BS 8110 standard\n\n` +
      `📲 **Want your official PDF quote in 30 seconds?**\n` +
      `Message us on WhatsApp at **+254 185 218 251** with your slab area (e.g. *120 sqm*) or room sizes (e.g. *4x5m, 3.5x4m*) + your town, or calculate live at https://silaprecast.co.ke!`,
    call_to_action: 'WhatsApp +254 185 218 251 with your slab measurements for an instant official PDF quotation!',
    hashtags: ['#SilaPrecast', '#EcoSlabs', '#PrecastKenya', '#KenyanConstruction', '#BeamAndBlock', '#BuildInKenya'],
    video_script: [
      {
        timestamp: '0:00 - 0:03',
        visual: 'Close-up pan across a clean SilaPrecast prestressed T-beam deck in Ruiru with zero timber props below.',
        audio_voiceover: 'Stop burning two hundred thousand shillings on timber formwork you only use once!',
        on_screen_text: 'SAVE UP TO 40% ON YOUR SLAB 🏗️',
      },
      {
        timestamp: '0:03 - 0:18',
        visual: 'Masons slotting hollow blocks between precast beams in seconds.',
        audio_voiceover: `SilaPrecast Flat Beams start around KES ${flatSupply} per square meter, and our Prestressed T-Beams need zero formwork at all.`,
        on_screen_text: `Flat: ~KES ${flatSupply}/m² | T-Beam: ~KES ${tbeamSupply}/m²`,
      },
      {
        timestamp: '0:18 - 0:30',
        visual: 'Phone screen showing instant Official SilaPrecast PDF Quote arriving on WhatsApp.',
        audio_voiceover: 'Send your slab area or room sizes to 0185 218 251 on WhatsApp right now and get your official PDF quote automatically!',
        on_screen_text: 'WhatsApp 0185 218 251 → Instant PDF Quote 📄',
      },
    ],
    metadata: {
      meta_title: `${topic} | SilaPrecast & EcoSlabs Kenya`,
      meta_description: `Save up to 40% on suspended concrete slabs in Kenya. Flat Beams ~KES ${flatSupply}/m² & Zero-Formwork T-Beams ~KES ${tbeamSupply}/m².`,
      visual_concept_prompt: 'Bright 4:5 Kenyan residential construction site showing SilaPrecast precast beams & hollow blocks installed cleanly on stone walls.',
      estimated_read_time: platform === 'tiktok' ? '30s video' : '1 min read',
    },
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, payload, customSystemPrompt, customUserPrompt } = body;

    const systemPrompt = customSystemPrompt || MASTER_SYSTEM_PROMPT;
    let userPrompt = '';

    switch (action) {
      case 'competitor_audit': {
        const input: CompetitorAuditInput = payload || {};
        userPrompt = buildCompetitorAuditPrompt(input);
        break;
      }

      case 'content_generator': {
        const input: ContentGeneratorInput = payload || {
          platform: 'linkedin',
          topic: 'Precast Beam & Block Slab Advantages',
          objective: 'Thought Leadership',
        };
        userPrompt = buildContentGeneratorPrompt(input);
        break;
      }

      case 'ad_creative': {
        const input: AdCreativeInput = payload || {
          campaign_goal: 'Free Slab Quotation & Site Visit',
        };
        userPrompt = buildAdCreativePrompt(input);
        break;
      }

      case 'custom': {
        if (!customUserPrompt) {
          return NextResponse.json(
            { success: false, error: 'customUserPrompt is required when action is "custom".' },
            { status: 400 }
          );
        }
        userPrompt = customUserPrompt;
        break;
      }

      default:
        return NextResponse.json(
          {
            success: false,
            error: `Invalid action "${action}". Must be "competitor_audit", "content_generator", "ad_creative", or "custom".`,
          },
          { status: 400 }
        );
    }

    let aiResult: any;
    let usedFallback = false;
    try {
      aiResult = await callGeminiMarketingAi(systemPrompt, userPrompt);
    } catch (geminiErr: any) {
      console.warn('[/api/marketing-ai] Using live-pricing SilaPrecast fallback:', geminiErr?.message);
      usedFallback = true;
      aiResult = await buildLivePricingFallback(action, payload);
    }

    return NextResponse.json({
      success: true,
      action,
      usedFallback,
      data: aiResult,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Error in /api/marketing-ai route:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'An unexpected error occurred while generating marketing assets.',
      },
      { status: 500 }
    );
  }
}
