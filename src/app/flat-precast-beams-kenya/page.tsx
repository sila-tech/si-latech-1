import type { Metadata } from 'next';
import { SystemLandingPage } from '@/components/seo/system-landing-page';

export const metadata: Metadata = {
  title: 'Flat Precast Beams Kenya | Up to 6.0m Spans & Smooth Ceiling — SilaPrecast',
  description:
    'Save up to 40% with Flat Precast Beams & 120mm hollow pots/blocks in Kenya. Clear spans up to 6.0 metres, no plywood trappers, level ceiling finish. Manufactured in Ruiru, delivered nationwide.',
  keywords: [
    'Flat Precast Beams Kenya',
    'Precast Flat Beams Prices Kenya',
    'Prestressed Flat Beams Ruiru',
    'Cheap Precast Slab Kenya',
    'Flat Beams and Hollow Blocks Kenya',
  ],
  alternates: { canonical: 'https://silaprecast.co.ke/flat-precast-beams-kenya' },
};

export default function FlatPrecastBeamsKenyaPage() {
  return (
    <SystemLandingPage
      config={{
        slug: 'flat-precast-beams-kenya',
        eyebrow: 'Prestressed Flat Beams',
        h1: 'Flat Precast Beams in Kenya — Save Up to 40%, Spans Up to 6.0m',
        subtitle:
          'Kenya’s most cost-effective suspended floor slab system. Clear spans up to 6.0 metres with simple 3x2 timber lines and light props (zero plywood trappers), delivering a smooth, level ceiling ready for skim plaster.',
        heroImage: '/visuals/library/flat-beams/flatbeam-01-propping-and-beams.jpg',
        heroAlt: 'Flat precast beams laid with light propping on a Kenyan construction site',
        gallery: [
          {
            src: '/visuals/library/flat-beams/flatbeam-01-propping-and-beams.jpg',
            alt: 'Prestressed flat beams aligned on simple 3x2 timber props',
            caption: 'Simple light propping — zero expensive plywood decking or trappers',
          },
          {
            src: '/visuals/library/flat-beams/flatbeam-04-workers-laying-blocks.jpg',
            alt: 'Masons setting 120mm hollow blocks between flat precast beams',
            caption: '120mm hollow pots/blocks drop cleanly between flat beams',
          },
          {
            src: '/visuals/library/flat-beams/flatbeam-09-brc-mesh-and-conduits.jpg',
            alt: 'BRC A142 mesh and electrical conduits laid over flat beam slab before topping',
            caption: 'Easy electrical & plumbing conduit routing before 50mm concrete topping',
          },
        ],
        highlights: [
          'Save up to 40% vs. conventional solid concrete slabs',
          'Long clear spans up to 6.0 metres without heavy steel beams',
          'Smooth, level ceiling finish — ready for direct plastering',
          'Lightweight (18 kg/m) — easily hand-carried by 2–3 workers',
        ],
        specs: [
          { label: 'Flat Beam Rate', value: 'KES 520 / linear metre' },
          { label: '120mm Hollow Pots / Blocks', value: 'KES 85 / piece' },
          { label: 'Maximum Clear Span', value: 'Up to 6.0 metres' },
          { label: 'Formwork Needed', value: 'Simple 3x2 timber & light props (no trappers)' },
          { label: 'Unit Weight (Logistics)', value: '18 kg/m (Beams) · 12 kg/pc (Blocks)' },
          { label: 'Topping Required', value: '50mm C25 concrete + BRC A142 mesh' },
        ],
        overviewTitle: 'Maximum Savings & Long 6.0m Spans for Residential & Rental Builds',
        overviewParagraphs: [
          'Prestressed Flat Beams are Kenya’s #1 budget-friendly slab solution for residential bungalows, maisonettes, bedsitters, and multi-storey rental apartments. At KES 520 per linear metre paired with 120mm hollow pots/blocks (KES 85 each), Flat Beams cut overall slab costs by up to 40% compared to solid cast-in-situ slabs.',
          'Because Flat Beams weigh only 18 kg per metre, two to three workers can lift and position them manually without cranes or hoists — even on tight urban plots. Instead of buying full plywood decking sheets, you only place light 3x2 timber runners and temporary props during the 50mm concrete topping pour.',
          'Once the concrete topping cures, the flat underside of the beams and 120mm hollow blocks leaves a crisp, level ceiling soffit that reduces plastering costs and speeds up finishing.',
        ],
        stepsTitle: '4-Step Flat Precast Beam Installation',
        steps: [
          {
            title: 'Set Light 3x2 Timber Props',
            detail: 'Place light temporary support lines under room spans (no plywood decking sheets needed).',
          },
          {
            title: 'Lay Flat Beams Across Walls',
            detail: 'Position custom-cut flat beams across supporting walls using 120mm end blocks to lock exact spacing.',
          },
          {
            title: 'Infill With 120mm Hollow Blocks',
            detail: 'Fill all bays between beams with precision 120mm hollow infill blocks (hollow pots).',
          },
          {
            title: 'BRC A142 Mesh & 50mm Topping',
            detail: 'Route conduits, roll out BRC A142 mesh, and cast a 50mm concrete topping (1:2:4 mix).',
          },
        ],
        faqs: [
          {
            question: 'How far can SilaPrecast Flat Beams span?',
            answer:
              'Our Prestressed Flat Beams safely span up to 6.0 metres when temporarily propped during concreting, making them ideal for spacious lounges, master bedrooms, and commercial bays.',
          },
          {
            question: 'What is the difference between Flat Beams and T-Beams?',
            answer:
              'Flat Beams (KES 520/m) are the most economical option (saving up to 40%), span up to 6.0m, and use light temporary props without plywood trappers. Prestressed T-Beams (KES 1,200/m) require zero props or formwork at all, span up to 4.2m single (doubled above 4.2m), and save up to 30%.',
          },
          {
            question: 'How many hollow blocks do I need per square metre?',
            answer:
              'Typically about 7.5 hollow infill blocks per square metre, plus a small handling reserve. Enter your room sizes in our free calculator at silaprecast.co.ke/#calculator for an instant exact BoQ.',
          },
        ],
        schemaProduct: {
          name: 'Prestressed Flat Precast Beams & 120mm Hollow Pots Kenya',
          description:
            'Budget-friendly prestressed flat precast beams (18 kg/m, up to 6.0m spans) and 120mm hollow blocks (12 kg/pc) from Ruiru, Kenya.',
          price: '520',
          image: '/visuals/library/flat-beams/flatbeam-01-propping-and-beams.jpg',
        },
        whatsappPrefill:
          'Hi SilaPrecast, I would like a Flat Precast Beams quote for my slab.',
      }}
    />
  );
}
