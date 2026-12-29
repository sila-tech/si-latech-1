import type { Metadata } from 'next';
import { SystemLandingPage } from '@/components/seo/system-landing-page';

export const metadata: Metadata = {
  title: 'Precast Wall Panels Kenya | House Walling & Perimeter Fence Walls — SilaPrecast',
  description:
    'Fast, affordable Precast Concrete Wall Panels in Kenya for perimeter fences (3.0m sections x 4 horizontal panels + H-Columns) and residential house walling (vertical 4"x2ft panels + C-Channels). Ruiru factory direct.',
  keywords: [
    'Precast Wall Panels Kenya',
    'Precast Perimeter Wall Kenya',
    'Precast Fence Wall Kenya',
    'Concrete Wall Panels Prices Kenya',
    'H-Columns Perimeter Wall Kenya',
    'Precast House Walling Kenya',
    'C-Channels Precast Walls Kenya',
  ],
  alternates: { canonical: 'https://silaprecast.co.ke/precast-wall-panels-kenya' },
};

export default function PrecastWallPanelsKenyaPage() {
  return (
    <SystemLandingPage
      config={{
        slug: 'precast-wall-panels-kenya',
        eyebrow: 'Precast Wall Panels',
        h1: 'Precast Concrete Wall Panels in Kenya — Perimeter Walls & House Walling',
        subtitle:
          'Fence a 50×100 plot in days or erect straight, smooth house walls at a fraction of masonry time. Available as Perimeter Wall Systems (H-Columns + 4 horizontal panels per 3m bay) and Vertical House Wall Panels (+ 2.0m C-Channels).',
        heroImage: '/visuals/library/t-beams/tbeam-02-completed-deck-rows.jpg',
        heroAlt: 'SilaPrecast precast concrete systems manufactured in Ruiru, Kenya',
        gallery: [
          {
            src: '/visuals/library/flat-beams/flatbeam-02-ring-beam-formwork.jpg',
            alt: 'Precast structural concrete installation on Kenyan residential site',
            caption: 'Engineered precast concrete quality from our Ruiru yard',
          },
          {
            src: '/visuals/library/t-beams/tbeam-04-technicians-on-deck.jpg',
            alt: 'SilaPrecast technical team supervising precast site installation',
            caption: 'Guided installation by experienced SilaPrecast technicians',
          },
          {
            src: '/visuals/library/flat-beams/flatbeam-07-infill-progress.jpg',
            alt: 'Rapid precast construction progress in Kenya',
            caption: 'Cut walling and slab timelines from months to days',
          },
        ],
        highlights: [
          'Precast Wall Panels at KES 900 per linear metre',
          'Perimeter Fences: 3.0m bays × 4 horizontal panels (~8ft high) + H-Columns',
          'House Walling: Vertical 4" × 2ft panels (2.7m/3.0m) + 2.0m C-Channels',
          'Up to 3× faster than machine-cut quarry stone masonry',
        ],
        specs: [
          { label: 'Precast Wall Panels', value: 'KES 900 / linear metre' },
          { label: 'Perimeter H-Columns', value: 'KES 3,500 / column (3.0m spacing)' },
          { label: 'Perimeter Bay Layout', value: '4 horizontal panels per 3.0m bay (~2.4m / 8ft)' },
          { label: 'House Wall Panels', value: 'Vertical 4" × 2ft (2.7m or 3.0m height)' },
          { label: 'House Top Tie C-Channels', value: 'KES 1,100 / 2.0m piece' },
          { label: 'Factory Yard', value: 'Ruiru, Behind Rubis Petrol Station' },
        ],
        overviewTitle: 'Two Engineered Precast Wall Panel Systems for Kenyan Plots & Homes',
        overviewParagraphs: [
          'Traditional quarry stone perimeter walls and house walls consume huge volumes of mortar, sand, cement, plaster, and weeks of mason labour. SilaPrecast Precast Concrete Wall Panels give you clean, steel-reinforced concrete walls that install in days with minimal mortar and zero material theft.',
          'For Perimeter Walls & Plot Fencing: We install heavy-duty vertical Precast H-Columns (KES 3,500 each) spaced every 3.0 metres around your plot boundary — placing 2 H-Columns at every 90-degree corner and counting straight up to your gate opening. Each 3.0m section slots 4 horizontal concrete panels cleanly inside the H-Column grooves to give a solid ~2.4m (8 ft) security wall.',
          'For Precast House Walling: Vertical 4" × 2 ft hollow-core precast wall panels (available in 2.7m or 3.0m wall heights at KES 900/m) are erected side by side and locked firmly across the top with 2.0m Precast C-Channels (KES 1,100 each) for crisp, rapid residential construction.',
        ],
        stepsTitle: 'How We Quote & Supply Your Precast Wall Project',
        steps: [
          {
            title: 'Share Plot Size or House Plan',
            detail: 'Tell us your plot dimensions (e.g. 50×100ft + gate width) or house wall lengths on WhatsApp.',
          },
          {
            title: 'Exact Panel & Column BoQ',
            detail: 'We calculate exact 3.0m sections, 4 panels per bay, corner H-Columns (2 per corner), or C-Channels.',
          },
          {
            title: 'Factory Dispatch From Ruiru',
            detail: 'Precast panels and H-Columns / C-Channels are dispatched directly to your site anywhere in Kenya.',
          },
          {
            title: 'Fast Guided Assembly',
            detail: 'H-Columns are concreted in place and panels slot right in — completing a full plot fence in days.',
          },
        ],
        faqs: [
          {
            question: 'How many panels fit in one perimeter wall section?',
            answer:
              'Each 3.0m perimeter wall bay between two H-Columns carries 4 horizontal precast panels, giving an approximately 2.4m (8 ft) high solid concrete security fence.',
          },
          {
            question: 'How are H-Columns calculated for a 50×100ft plot perimeter wall?',
            answer:
              'H-Columns are spaced every 3.0 metres along each straight boundary side, using 2 H-Columns at every 90-degree corner and counting right up to the gate posts. Message our WhatsApp +254 185 218 251 with your plot dimensions and gate width for an instant PDF quote.',
          },
          {
            question: 'What are C-Channels used for in precast house walling?',
            answer:
              'C-Channels (2.0m long, KES 1,100 each) cap and tie the top of vertical 4" × 2ft house wall panels together across your building walls for structural rigidity.',
          },
        ],
        schemaProduct: {
          name: 'Precast Concrete Wall Panels, H-Columns & C-Channels Kenya',
          description:
            'Precast concrete wall panels (KES 900/m), perimeter H-Columns (KES 3,500), and 2.0m house C-Channels (KES 1,100) manufactured in Ruiru, Kenya.',
          price: '900',
          image: '/visuals/library/flat-beams/flatbeam-02-ring-beam-formwork.jpg',
        },
        whatsappPrefill:
          'Hi SilaPrecast, I would like a quote for Precast Wall Panels (perimeter fence / house walling).',
      }}
    />
  );
}
