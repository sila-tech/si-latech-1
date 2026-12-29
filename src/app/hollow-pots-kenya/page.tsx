import type { Metadata } from 'next';
import { SystemLandingPage } from '@/components/seo/system-landing-page';

export const metadata: Metadata = {
  title: 'Hollow Pots & Hollow Infill Blocks Kenya (120mm & 150mm) — SilaPrecast',
  description:
    'Factory-cured 120mm & 150mm precast Hollow Pots (Hollow Infill Blocks) for beam-and-block slabs in Kenya. Soundproof, heat-insulated, lightweight void formers in stock at our Ruiru yard.',
  keywords: [
    'Hollow Pots Kenya',
    'Slab Hollow Pots Kenya',
    'Precast Hollow Blocks Kenya',
    'Hollow Infill Blocks Ruiru',
    'Hollow Pots Prices Kenya',
    '120mm Hollow Blocks Kenya',
    '150mm Hollow Pots Kenya',
  ],
  alternates: { canonical: 'https://silaprecast.co.ke/hollow-pots-kenya' },
};

export default function HollowPotsKenyaPage() {
  return (
    <SystemLandingPage
      config={{
        slug: 'hollow-pots-kenya',
        eyebrow: 'Hollow Pots & Hollow Blocks',
        h1: 'Precast Hollow Pots & Hollow Infill Blocks in Kenya (120mm & 150mm)',
        subtitle:
          'High-density vibro-compacted concrete hollow pots (hollow infill blocks) engineered to sit precisely between Flat Beams and Prestressed T-Beams — cutting slab dead weight, noise, and concrete volume.',
        heroImage: '/visuals/library/flat-beams/flatbeam-10-closeup-blocks-and-beams.jpg',
        heroAlt: 'Precast concrete hollow pots and hollow infill blocks fitted between slab beams in Kenya',
        gallery: [
          {
            src: '/visuals/library/flat-beams/flatbeam-10-closeup-blocks-and-beams.jpg',
            alt: 'Close-up of hollow pots seated cleanly between precast slab beams',
            caption: 'Precision-molded hollow pots lock tightly onto beam ledges',
          },
          {
            src: '/visuals/library/t-beams/tbeam-03-inverted-t-cross-section.jpg',
            alt: '150mm heavy-duty hollow pots on prestressed inverted T-beams',
            caption: '150mm heavy-duty hollow pots (16 kg/pc) for Prestressed T-Beams',
          },
          {
            src: '/visuals/library/flat-beams/flatbeam-05-plumbing-and-blocks.jpg',
            alt: 'Plumbing sleeves and hollow infill blocks laid cleanly on slab deck',
            caption: 'Clean plumbing & conduit openings without weakening slab ribs',
          },
        ],
        highlights: [
          'In stock daily at our Ruiru yard — fast dispatch nationwide',
          '120mm Hollow Pots (Flat Beams) & 150mm Hollow Pots (T-Beams)',
          'Superior soundproofing & thermal insulation between floors',
          'Drastically reduces wet concrete & rebar tonnage on your slab',
        ],
        specs: [
          { label: '120mm Hollow Pots (Flat Beam)', value: 'KES 85 / piece (~12 kg each)' },
          { label: '150mm Hollow Pots (T-Beam)', value: 'KES 100 / piece (~16 kg each)' },
          { label: 'Coverage Rate', value: '~7.5 hollow pots per m² of slab' },
          { label: 'Manufacturing Method', value: 'Vibro-compacted cured concrete' },
          { label: 'Compatibility', value: 'SilaPrecast Flat Beams & Inverted T-Beams' },
          { label: 'Availability', value: 'In Stock — Ruiru Factory Yard' },
        ],
        overviewTitle: 'Why Quality Hollow Pots Matter for a Quiet, Crack-Free Slab',
        overviewParagraphs: [
          'In Kenyan construction, slab infill units are commonly called either hollow pots or hollow infill blocks. Seated neatly between parallel precast concrete beams, these precision void formers act as permanent structural formwork — eliminating plywood sheets while drastically reducing the dead weight of your floor.',
          'Poorly cured, crumbly blocks break during transport and crack when workers walk across the deck before pouring concrete. At SilaPrecast & EcoSlabs in Ruiru, our 120mm and 150mm hollow pots are machine-vibrated and properly cured for sharp edges, uniform thickness, and low breakage rates.',
          'The internal air cavities inside each hollow pot also provide built-in acoustic dampening and thermal insulation — making upper floors noticeably quieter and cooler than solid concrete slabs.',
        ],
        stepsTitle: 'Ordering Hollow Pots & Beams Made Simple',
        steps: [
          {
            title: 'Choose 120mm or 150mm',
            detail: 'Select 120mm hollow pots for Flat Beams (KES 85) or 150mm hollow pots for Prestressed T-Beams (KES 100).',
          },
          {
            title: 'Auto-Calculate Quantity',
            detail: 'Our calculator counts exact blocks per room (~7.5 pcs/m²) plus a small site handling reserve.',
          },
          {
            title: 'Direct Loading in Ruiru',
            detail: 'Blocks are stacked neatly on flatbed trucks together with your custom-cut precast beams.',
          },
          {
            title: 'Rapid Site Placement',
            detail: 'Workers drop the hollow pots directly onto the beam ledges — ready for BRC mesh and 50mm topping.',
          },
        ],
        faqs: [
          {
            question: 'Are hollow pots and hollow infill blocks the same thing?',
            answer:
              'Yes — in Kenya, builders use both terms ("hollow pots" and "hollow infill blocks") to refer to the lightweight concrete blocks placed between precast beams before pouring the 50mm concrete topping.',
          },
          {
            question: 'Can I buy hollow pots separately from SilaPrecast?',
            answer:
              'Yes! Whether you need a complete beam-and-block slab package or standalone 120mm / 150mm hollow pots to top up an ongoing site, we supply directly from our Ruiru yard.',
          },
          {
            question: 'How much do hollow pots weigh for transport planning?',
            answer:
              'Our 120mm Flat-Beam hollow pots weigh ~12 kg each, while 150mm T-Beam hollow pots weigh ~16 kg each. Our quotation PDF automatically calculates total tonnage for your truck.',
          },
        ],
        schemaProduct: {
          name: 'Precast Hollow Pots & Hollow Infill Blocks Kenya (120mm & 150mm)',
          description:
            'Vibro-compacted 120mm (KES 85) and 150mm (KES 100) concrete hollow pots and hollow infill blocks for precast slabs in Kenya.',
          price: '85',
          image: '/visuals/library/flat-beams/flatbeam-10-closeup-blocks-and-beams.jpg',
        },
        whatsappPrefill:
          'Hi SilaPrecast, I would like a quote for hollow pots / hollow blocks.',
      }}
    />
  );
}
