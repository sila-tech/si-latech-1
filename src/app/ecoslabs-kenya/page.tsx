import type { Metadata } from 'next';
import { SystemLandingPage } from '@/components/seo/system-landing-page';

export const metadata: Metadata = {
  title: 'EcoSlabs Kenya | Precast Beam & Block Slabs by SilaPrecast (Ruiru)',
  description:
    'Build faster and save up to 40% with EcoSlabs precast beam and hollow pot/block slabs from SilaPrecast & EcoSlabs in Ruiru, Kenya. Prestressed Flat Beams & T-Beams delivered nationwide.',
  keywords: [
    'EcoSlabs Kenya',
    'Precast Slabs Kenya',
    'Precast Beams and Blocks Kenya',
    'EcoSlabs Ruiru',
    'EcoSlabs Prices Kenya',
    'SilaPrecast EcoSlabs',
    'Precast Concrete Slabs Nairobi',
  ],
  alternates: { canonical: 'https://silaprecast.co.ke/ecoslabs-kenya' },
};

export default function EcoSlabsKenyaPage() {
  return (
    <SystemLandingPage
      config={{
        slug: 'ecoslabs-kenya',
        eyebrow: 'EcoSlabs Kenya',
        h1: 'EcoSlabs & Precast Beam-and-Block Slabs in Kenya',
        subtitle:
          'Save up to 40% compared to conventional timber-decked solid slabs. SilaPrecast & EcoSlabs manufactures precision prestressed Flat Beams, Inverted T-Beams, and Hollow Pots/Blocks in Ruiru for 1–2 day installation nationwide.',
        heroImage: '/visuals/library/t-beams/tbeam-02-completed-deck-rows.jpg',
        heroAlt: 'EcoSlabs precast concrete beam and hollow block floor slab in Kenya',
        gallery: [
          {
            src: '/visuals/library/flat-beams/flatbeam-01-propping-and-beams.jpg',
            alt: 'Flat precast EcoSlab beams installed with light props in Kenya',
            caption: 'Prestressed Flat Beams — spans up to 6.0m with smooth level ceiling',
          },
          {
            src: '/visuals/library/t-beams/tbeam-01-zero-formwork-spacing.jpg',
            alt: 'Zero-formwork prestressed T-Beam EcoSlab in Kenya',
            caption: 'Prestressed Inverted T-Beams — 100% zero formwork & zero props',
          },
          {
            src: '/visuals/library/flat-beams/flatbeam-04-workers-laying-blocks.jpg',
            alt: 'Workers laying hollow pots between precast beams on Kenyan site',
            caption: 'Fast 1–2 day site assembly with hollow infill pots & blocks',
          },
        ],
        highlights: [
          'Save up to 40% vs. conventional solid concrete slabs',
          'Full floor slab laid in just 1–2 days on site',
          'BS 8110 prestressed C50/60 factory-controlled strength',
          'Soundproof, heat-insulated & ideal for black cotton soil',
        ],
        specs: [
          { label: 'Flat Beam System', value: 'KES 520/m (up to 6.0m spans)' },
          { label: 'Prestressed T-Beams', value: 'KES 1,200/m (≤4.2m single, doubled above)' },
          { label: 'Hollow Pots / Blocks', value: 'KES 85 (120mm) / KES 100 (150mm)' },
          { label: 'Concrete Topping', value: '50mm C25 screed + BRC A142 mesh' },
          { label: 'Installation Speed', value: '1–2 days per typical house floor' },
          { label: 'Factory Yard', value: 'Ruiru, Behind Rubis Petrol Station' },
        ],
        overviewTitle: 'Why Kenyan Builders Choose SilaPrecast EcoSlabs Over Solid Slabs',
        overviewParagraphs: [
          'Conventional solid concrete slabs in Kenya consume massive amounts of expensive timber, plywood trappers, props, heavy rebar, and wet concrete — and lock up your construction site for 21 to 28 days waiting for curing before formwork can be stripped.',
          'SilaPrecast EcoSlabs replace heavy timber decking with factory-cast prestressed concrete beams and lightweight hollow infill blocks (hollow pots). Beams are custom-cut to your exact architectural room spans at our Ruiru factory yard, delivered ready to lay, and topped with a 50mm concrete screed reinforced with BRC A142 mesh.',
          'Whether you are building a residential maisonette, rental apartments, a suspended ground-floor foundation slab on black cotton soil, or a flat/hidden roof slab, our team prepares an exact Bill of Quantities and official PDF quote from your house plan in minutes.',
        ],
        stepsTitle: 'How Your EcoSlab Order Works From Plan to Slab',
        steps: [
          {
            title: 'Send Plan or Measurements',
            detail: 'Upload your architectural drawing on our calculator or WhatsApp +254 185 218 251 for a free official PDF quote.',
          },
          {
            title: 'Site Measurement & Casting',
            detail: 'Our technician verifies exact room spans on site; casting begins at our Ruiru yard on 50% deposit.',
          },
          {
            title: 'Nationwide Delivery',
            detail: 'Precision-cut beams and hollow pots/blocks are dispatched directly from Ruiru to your construction site.',
          },
          {
            title: '1–2 Day Laying & Topping',
            detail: 'Beams and blocks are laid under our technician’s guidance, followed by BRC A142 mesh and 50mm concrete topping.',
          },
        ],
        faqs: [
          {
            question: 'How much does an EcoSlab precast slab cost per square metre in Kenya?',
            answer:
              'Material supply depends on whether you choose Prestressed Flat Beams (KES 520/m + 120mm blocks at KES 85) or Zero-Formwork Prestressed T-Beams (KES 1,200/m + 150mm blocks at KES 100). Use our free calculator at silaprecast.co.ke/#calculator or WhatsApp your plan for an exact room-by-room PDF quote.',
          },
          {
            question: 'Can EcoSlabs be used for multi-storey apartments and flat roofs?',
            answer:
              'Yes. SilaPrecast EcoSlabs are engineered to BS 8110 standards for residential maisonettes, multi-storey rental apartments, commercial floors, suspended foundation slabs on black cotton soil, and flat or hidden roof slabs.',
          },
          {
            question: 'Where is SilaPrecast & EcoSlabs located?',
            answer:
              'Our only factory yard is in Ruiru, behind Rubis Petrol Station. We deliver EcoSlabs beams and hollow pots nationwide across Kenya.',
          },
        ],
        schemaProduct: {
          name: 'SilaPrecast EcoSlabs Precast Beam & Block System Kenya',
          description:
            'Factory-cast EcoSlabs prestressed precast concrete beams and hollow pots/blocks manufactured in Ruiru, Kenya.',
          price: '520',
          image: '/visuals/library/t-beams/tbeam-02-completed-deck-rows.jpg',
        },
        whatsappPrefill:
          'Hi SilaPrecast & EcoSlabs, I saw your EcoSlabs Kenya page and would like a quote for my slab.',
      }}
    />
  );
}
