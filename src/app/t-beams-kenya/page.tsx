import type { Metadata } from 'next';
import { SystemLandingPage } from '@/components/seo/system-landing-page';

export const metadata: Metadata = {
  title: 'Prestressed T-Beams Kenya | Zero-Formwork Precast Slabs — SilaPrecast',
  description:
    'Heavy-duty Prestressed Inverted T-Beams and 150mm hollow pots in Kenya. 100% zero timber formwork or props, save up to 30%, single spans up to 4.2m (doubled above 4.2m). Ruiru factory direct.',
  keywords: [
    'T-Beams Kenya',
    'Prestressed T-Beams Kenya',
    'Inverted T-Beams Ruiru',
    'Zero Formwork Slab Kenya',
    'Precast T-Beams Prices Kenya',
    'T-Beam Hollow Blocks Kenya',
  ],
  alternates: { canonical: 'https://silaprecast.co.ke/t-beams-kenya' },
};

export default function TBeamsKenyaPage() {
  return (
    <SystemLandingPage
      config={{
        slug: 't-beams-kenya',
        eyebrow: 'Prestressed Inverted T-Beams',
        h1: 'Prestressed Inverted T-Beams in Kenya — Zero Formwork, Zero Props',
        subtitle:
          'Save up to 30% on your slab with zero timber formwork or supporting props. Self-supporting BS 8110 C50/60 prestressed T-beams — single spans up to 4.2m and doubled above 4.2m, paired with 150mm hollow blocks.',
        heroImage: '/visuals/library/t-beams/tbeam-01-zero-formwork-spacing.jpg',
        heroAlt: 'Prestressed inverted T-Beams installed with zero formwork in Kenya',
        gallery: [
          {
            src: '/visuals/library/t-beams/tbeam-01-zero-formwork-spacing.jpg',
            alt: 'Inverted T-Beams spaced with 150mm hollow blocks without props',
            caption: '100% self-supporting — zero deck props or plywood required',
          },
          {
            src: '/visuals/library/t-beams/tbeam-03-inverted-t-cross-section.jpg',
            alt: 'Close-up of prestressed inverted T-beam cross section and hollow pots',
            caption: 'Heavy-duty inverted T profile (30 kg/m) with precision block ledges',
          },
          {
            src: '/visuals/library/t-beams/tbeam-04-technicians-on-deck.jpg',
            alt: 'SilaPrecast technicians guiding T-Beam installation in Kenya',
            caption: 'Guided on site by qualified SilaPrecast technicians',
          },
        ],
        highlights: [
          '100% ZERO timber formwork & ZERO deck props needed',
          'Save up to 30% vs. conventional solid slabs',
          'Single spans up to 4.2m — doubled above 4.2m for long spans',
          'Best choice for black cotton soil suspended foundations',
        ],
        specs: [
          { label: 'Beam Rate', value: 'KES 1,200 / linear metre' },
          { label: '150mm Hollow Pots / Blocks', value: 'KES 100 / piece' },
          { label: 'Single Beam Max Span', value: 'Up to 4.2 metres' },
          { label: 'Long Spans (> 4.2m)', value: 'Doubled T-Beams (side-by-side)' },
          { label: 'Unit Weight (Logistics)', value: '30 kg/m (Beams) · 16 kg/pc (Blocks)' },
          { label: 'Concrete Grade', value: 'Prestressed C50/60 (BS 8110)' },
        ],
        overviewTitle: 'Built for Zero Formwork, Multi-Storey Loads & Black Cotton Soil',
        overviewParagraphs: [
          'Prestressed Inverted T-Beams are the strongest, cleanest suspended floor slab system in Kenya. Because each beam is factory-prestressed with high-tensile steel tendons in an inverted-T structural profile, it carries its own weight plus the 150mm hollow blocks and wet 50mm topping without requiring timber decking or vertical props.',
          'This makes T-Beams the unmatched choice for suspended ground-floor foundation slabs on black cotton soil or sloped plots — because you never have to crawl underneath the foundation to strip timber formwork! They are equally trusted for multi-storey apartments, commercial buildings, and high-clearance rooms.',
          'Single Prestressed T-Beams span cleanly up to 4.2 metres; for wider rooms above 4.2 metres, beams are placed in pairs (doubled) to maintain full structural stiffness and zero deflection.',
        ],
        stepsTitle: 'How Prestressed T-Beams Are Installed',
        steps: [
          {
            title: 'Wall & Ring Beam Prep',
            detail: 'Load-bearing walls are leveled ready to receive 100mm–150mm beam end bearings.',
          },
          {
            title: 'Place T-Beams at 550mm Pitch',
            detail: 'Beams are lifted directly onto walls using 150mm end blocks as exact spacing gauges — zero props underneath.',
          },
          {
            title: 'Drop 150mm Hollow Blocks',
            detail: 'Hollow infill blocks (hollow pots) sit neatly between the beams on the inverted-T ledges.',
          },
          {
            title: 'Lay BRC A142 & Pour 50mm Topping',
            detail: 'Lay electrical conduits and BRC A142 mesh, then pour a 50mm C25 concrete topping to lock the monolithic slab.',
          },
        ],
        faqs: [
          {
            question: 'Do Prestressed T-Beams really need zero formwork or props?',
            answer:
              'Yes. Prestressed Inverted T-Beams are 100% self-supporting for spans up to 4.2m (and doubled above 4.2m), eliminating plywood trappers and deck props completely.',
          },
          {
            question: 'What is the weight of a Prestressed T-Beam and 150mm block for transport?',
            answer:
              'SilaPrecast Prestressed T-Beams weigh 30 kg per linear metre and 150mm T-Beam hollow blocks weigh 16 kg each. Our online calculator and PDF quotes compute exact tonnage automatically for truck sizing.',
          },
          {
            question: 'Why are T-Beams recommended for raised foundations on black cotton soil?',
            answer:
              'Because T-Beams require no underneath formwork or props, you simply span them across your foundation strip walls and pour the topping — nothing needs to be stripped from underneath.',
          },
        ],
        schemaProduct: {
          name: 'Prestressed Inverted T-Beams & 150mm Hollow Pots Kenya',
          description:
            'Zero-formwork BS 8110 prestressed inverted T-beams (30 kg/m) and 150mm hollow blocks (16 kg/pc) supplied from Ruiru across Kenya.',
          price: '1200',
          image: '/visuals/library/t-beams/tbeam-01-zero-formwork-spacing.jpg',
        },
        whatsappPrefill:
          'Hi SilaPrecast, I would like a Prestressed T-Beams quote for my project.',
      }}
    />
  );
}
