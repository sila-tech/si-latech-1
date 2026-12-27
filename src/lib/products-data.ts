/**
 * @fileoverview Shared product models, defaults, and helper functions for SilaPrecast & EcoSlabs.
 */

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductItem {
  id: string;
  name: string;
  category: 'beams' | 'blocks' | 'cabros' | 'wall-panels' | 'packages' | 'accessories';
  badge: string;
  badgeColor?: string;
  price: string;
  unit: string;
  image: string;
  description: string;
  specs: ProductSpec[];
  highlight: string;
  beamType?: 'tbeam' | 'flat';
  order?: number;
  createdAt?: any;
  updatedAt?: any;
}

export const DEFAULT_PRODUCTS: ProductItem[] = [
  {
    id: 't-beam',
    name: 'Prestressed Concrete T-Beam',
    category: 'beams',
    badge: 'Heavy Duty • Zero Formwork',
    badgeColor: 'bg-amber-500 text-slate-950 font-bold',
    price: 'KES 1,200',
    unit: 'per linear meter (KES 2,800 – 3,500 / m² slab)',
    image: '/visuals/tbeam-site-1.jpg',
    description: 'High-strength inverted T-section precast beams engineered with high-tensile prestressed steel tendons. Completely self-supporting with zero formwork, zero trappers, and zero deck props needed.',
    highlight: 'Zero formwork needed • Single up to 4.2m (doubled above 4.2m) • Conforms to BS standard',
    beamType: 'tbeam',
    order: 1,
    specs: [
      { label: 'Formwork', value: 'Zero Formwork Needed (Self-Supporting)' },
      { label: 'Completed Slab Cost', value: 'KES 2,800 – 3,500 / m²' },
      { label: 'Profile', value: 'Inverted T-Beam (150mm depth)' },
      { label: 'Concrete Grade', value: 'C50/60 High Strength (BS 8110)' },
      { label: 'Compatible Blocks', value: 'T-Beam Hollow Blocks (KES 100)' },
    ],
  },
  {
    id: 'flat-beam',
    name: 'Prestressed Concrete Flat Beam',
    category: 'beams',
    badge: 'No Trappers • Fewer Props',
    badgeColor: 'bg-blue-600 text-white font-bold',
    price: 'KES 520',
    unit: 'per linear meter',
    image: '/visuals/flat-beam-site-1.jpg',
    description: 'Economical precast flat beams for residential homes, bungalows, and apartments. Uses light propping formwork with zero trappers and far fewer props than traditional solid slabbing, delivering a level ceiling.',
    highlight: 'Eliminates trappers & uses fewer props • Level ceiling • Save up to 30%',
    beamType: 'flat',
    order: 2,
    specs: [
      { label: 'Formwork & Propping', value: 'Light Propping Only — No Trappers' },
      { label: 'Profile', value: 'Prestressed Flat Beam (150mm width)' },
      { label: 'Slab Thickness', value: '170mm Completed Slab (120mm Block + Topping)' },
      { label: 'Recommended Spans', value: 'Up to 6.0m Clear Span' },
      { label: 'Compatible Blocks', value: 'Flat Beam Hollow Blocks (KES 85)' },
    ],
  },
  {
    id: 't-block',
    name: 'T-Beam Hollow Infill Block',
    category: 'blocks',
    badge: 'Sound & Vibration Proof',
    badgeColor: 'bg-emerald-600 text-white font-bold',
    price: 'KES 100',
    unit: 'per piece',
    image: '/visuals/tbeam-cross-section.jpg',
    description: 'Lightweight hollow concrete blocks specifically rebated to fit securely onto the lower flanges of SilaPrecast T-Beams, delivering superior sound and vibration dampening.',
    highlight: 'Sound & vibration proof • Reduces overall slab dead load by over 45%',
    beamType: 'tbeam',
    order: 3,
    specs: [
      { label: 'Dimensions', value: '400mm (L) × 200mm (W) × 150mm (H)' },
      { label: 'Design Weight', value: 'Approx. 12 - 14 kg / piece' },
      { label: 'Cavity Structure', value: 'Triple hollow chamber' },
      { label: 'Acoustic Rating', value: 'Sound & vibration proof floor insulation' },
      { label: 'Compatible Beam', value: 'T-Beam (KES 1,200/m)' },
    ],
  },
  {
    id: 'flat-block',
    name: 'Flat Beam Hollow Infill Block',
    category: 'blocks',
    badge: 'Level Ceiling Finish',
    badgeColor: 'bg-amber-600 text-white font-bold',
    price: 'KES 85',
    unit: 'per piece',
    image: '/visuals/flat-beam-site-2.jpg',
    description: 'Specially engineered infill blocks with shallow seating shoulders designed to nest alongside our Flat Beams, producing a level ceiling soffit ready for direct plaster.',
    highlight: 'Level ceiling soffit • Sound & vibration proof • Save up to 30%',
    beamType: 'flat',
    order: 4,
    specs: [
      { label: 'Dimensions', value: '400mm (L) × 200mm (W) × 120mm (H)' },
      { label: 'Design Weight', value: 'Approx. 10 - 12 kg / piece' },
      { label: 'Ceiling Finish', value: 'Level soffit for direct plaster skim' },
      { label: 'Thermal Comfort', value: 'Sound & vibration proof hollow core' },
      { label: 'Compatible Beam', value: 'Flat Beam (KES 520/m)' },
    ],
  },
  {
    id: 'full-slab-package',
    name: 'Turnkey Precast EcoSlab Package',
    category: 'packages',
    badge: 'Save Up to 30%',
    badgeColor: 'bg-purple-600 text-white font-bold',
    price: 'Custom Quote',
    unit: 'turnkey delivered to site',
    image: '/visuals/tbeam-site-2.jpg',
    description: 'Complete EcoSlab material package bundled and delivered together: Prestressed Precast Beams cut to architectural spans, Hollow Infill Blocks, BRC Mesh A142, Cement bags, Sand & Ballast aggregate.',
    highlight: 'EcoSlab innovation saves up to 30% overall compared to conventional cast-in-situ slabs',
    order: 5,
    specs: [
      { label: 'Included Components', value: 'Beams + Blocks + BRC + Concrete Materials' },
      { label: 'Cut to Length', value: 'Factory cut to your exact plan dimensions' },
      { label: 'Delivery', value: 'Offloaded directly at your construction site' },
      { label: 'Technical Support', value: 'Free layout drawings & installation guide' },
    ],
  },
  {
    id: 'brc-mesh-props',
    name: 'BRC Mesh & Construction Accessories',
    category: 'accessories',
    badge: 'Site Accessories',
    badgeColor: 'bg-slate-700 text-white font-bold',
    price: 'Wholesale Rates',
    unit: 'available on order',
    image: '/visuals/compare-precast.jpg',
    description: 'High-tensile welded BRC A142 wire fabric for structural slab screeds, telescopic adjustable steel props, and formwork timber battens for temporary propping during casting.',
    highlight: 'High-strength A142 mesh ensures crack-free structural topping concrete',
    order: 6,
    specs: [
      { label: 'BRC Fabric', value: 'A142 Standard (6mm wire @ 200mm mesh)' },
      { label: 'Steel Props', value: 'Telescopic adjustable 2.0m - 3.8m' },
      { label: 'Timber Support', value: '3×2 treated structural battens' },
      { label: 'Availability', value: 'In stock at Ruiru factory yard' },
    ],
  },
  {
    id: 'heavy-duty-cabros',
    name: 'Heavy Duty Concrete Cabro Paving Blocks',
    category: 'cabros',
    badge: 'Industrial & Driveway',
    badgeColor: 'bg-teal-600 text-white font-bold',
    price: 'Factory Direct',
    unit: 'per square meter (m²)',
    image: '/visuals/product-completed-slab.jpg',
    description: 'High-density hydraulic-pressed concrete paving blocks engineered for high compressive strength. Perfect for residential driveways, commercial parking, walkways, and industrial access roads.',
    highlight: 'Hydraulic compressed for ultra-high load capacity and zero cracking',
    order: 7,
    specs: [
      { label: 'Thickness', value: '60mm (Light/Medium) & 80mm (Heavy Duty)' },
      { label: 'Strength Grade', value: '35MPa – 50MPa Hydraulic Pressed' },
      { label: 'Patterns', value: 'Trihex, Rectangular, Double-T, Interlocking' },
      { label: 'Colors', value: 'Grey, Red, Charcoal, Yellow' },
      { label: 'Supply', value: 'Manufactured to order with site delivery' },
    ],
  },
  {
    id: 'precast-wall-panels',
    name: 'Precast House Wall Panels + C-Channels',
    category: 'wall-panels',
    badge: 'House Walling · Vertical',
    badgeColor: 'bg-cyan-600 text-white font-bold',
    price: 'KES 900',
    unit: 'per m (2.7m = KES 2,430 · 3.0m = KES 2,700 · C-Channel 2m = KES 1,100)',
    image: '/visuals/banner-architecture.jpg',
    description: '4-inch thick x 2ft wide (0.6m) vertical hollow-core precast panels for rapid house walling (2.7m & 3.0m heights), tied across the top with 2.0m C-Channels (KES 1,100 each). Smooth factory finish with hollow cores for electrical & plumbing.',
    highlight: 'Vertical 4" x 2ft panels + 2m C-Channels · No plastering · 3x faster than stone',
    order: 8,
    specs: [
      { label: 'Panel Size', value: '4" (100mm) thick x 2ft (0.6m) wide · 2.7m & 3.0m heights' },
      { label: 'Panel Rate', value: 'KES 900/m (2.7m = KES 2,430 · 3.0m = KES 2,700)' },
      { label: 'Top Tie C-Channels', value: '2.0m length @ KES 1,100 / pc (ties panel tops across the house)' },
      { label: 'Finish & Services', value: 'Smooth finish (no plastering) · Hollow cores for conduits/plumbing' },
      { label: 'Speed', value: '1 panel replaces ~22 quarry stones · 2-3 days walling' },
    ],
  },
  {
    id: 'precast-perimeter-wall',
    name: 'Precast Perimeter Wall + H-Columns',
    category: 'wall-panels',
    badge: 'Fencing · Horizontal',
    badgeColor: 'bg-emerald-700 text-white font-bold',
    price: 'KES 900',
    unit: 'per m panel + H-Columns KES 3,500 / pc',
    image: '/visuals/tbeam-site-2.jpg',
    description: 'Fast, secure precast perimeter fencing laid horizontally between vertical precast H-Columns spaced every 3.0m. Each 3.0m section carries 4 horizontal panels (~2.4m / 8ft high), with 2 H-Columns placed at every 90-degree corner up to the gate.',
    highlight: '3.0m sections × 4 panels (~8ft high) + Precast H-Columns @ KES 3,500',
    order: 9,
    specs: [
      { label: 'Section Spacing', value: '3.0m between H-Columns (4 horizontal panels per section)' },
      { label: 'Wall Height', value: '~2.4m (8ft) standard (4 panels x 2ft)' },
      { label: 'Panel Rate', value: 'KES 900/m (3.0m horizontal panel = KES 2,700)' },
      { label: 'Precast H-Columns', value: 'KES 3,500 / pc (2 at every 90° corner, counted up to gate)' },
      { label: 'Installation', value: 'No stone dressing · Clean modern boundary wall in days' },
    ],
  },
];

/**
 * Injects dynamic live pricing rates from Admin Settings into product items.
 */
export function applyLivePricingToProducts(
  products: ProductItem[],
  rates?: {
    beamFlatRate?: number;
    beamTbeamRate?: number;
    blockFlatRate?: number;
    blockTbeamRate?: number;
    wallPanelRate?: number;
    hColumnRate?: number;
    cChannelRate?: number;
  } | null
): ProductItem[] {
  const flatBeam = rates?.beamFlatRate || 520;
  const tBeam = rates?.beamTbeamRate || 1200;
  const flatBlock = rates?.blockFlatRate || 85;
  const tBlock = rates?.blockTbeamRate || 100;
  const wallPanel = rates?.wallPanelRate || 900;
  const hColumn = rates?.hColumnRate || 3500;
  const cChannel = rates?.cChannelRate || 1100;
  const panel27 = Math.round(wallPanel * 2.7);
  const panel30 = Math.round(wallPanel * 3.0);

  return products.map((p) => {
    // 1. T-Beam
    if (
      p.id === 't-beam' || 
      (p.beamType === 'tbeam' && p.category === 'beams') || 
      (p.name?.toLowerCase().includes('t-beam') && p.category === 'beams')
    ) {
      return {
        ...p,
        price: `KES ${tBeam.toLocaleString()}`,
        specs: (p.specs || []).map((s) => {
          if (s.label === 'Compatible Blocks') {
            return { ...s, value: `T-Beam Hollow Blocks (KES ${tBlock.toLocaleString()})` };
          }
          return s;
        }),
      };
    }
    // 2. Flat Beam
    if (
      p.id === 'flat-beam' || 
      (p.beamType === 'flat' && p.category === 'beams') || 
      (p.name?.toLowerCase().includes('flat beam') && p.category === 'beams')
    ) {
      return {
        ...p,
        price: `KES ${flatBeam.toLocaleString()}`,
        specs: (p.specs || []).map((s) => {
          if (s.label === 'Compatible Blocks') {
            return { ...s, value: `Flat Beam Hollow Blocks (KES ${flatBlock.toLocaleString()})` };
          }
          return s;
        }),
      };
    }
    // 3. T-Block
    if (
      p.id === 't-block' || 
      (p.beamType === 'tbeam' && p.category === 'blocks') || 
      (p.name?.toLowerCase().includes('t-beam') && p.category === 'blocks')
    ) {
      return {
        ...p,
        price: `KES ${tBlock.toLocaleString()}`,
        specs: (p.specs || []).map((s) => {
          if (s.label === 'Compatible Beam') {
            return { ...s, value: `T-Beam (KES ${tBeam.toLocaleString()}/m)` };
          }
          return s;
        }),
      };
    }
    // 4. Flat Block
    if (
      p.id === 'flat-block' || 
      (p.beamType === 'flat' && p.category === 'blocks') || 
      (p.name?.toLowerCase().includes('flat') && p.category === 'blocks')
    ) {
      return {
        ...p,
        price: `KES ${flatBlock.toLocaleString()}`,
        description: p.description?.replace(/545\/m/g, `${flatBeam.toLocaleString()}/m`) || p.description,
        specs: (p.specs || []).map((s) => {
          if (s.label === 'Compatible Beam') {
            return { ...s, value: `Flat Beam (KES ${flatBeam.toLocaleString()}/m)` };
          }
          return s;
        }),
      };
    }
    // 5A. Precast Perimeter Wall + H-Columns
    if (p.id === 'precast-perimeter-wall') {
      return {
        ...p,
        price: `KES ${wallPanel.toLocaleString()}`,
        unit: `per m panel + H-Columns KES ${hColumn.toLocaleString()} / pc`,
        specs: (p.specs || []).map((s) => {
          if (s.label === 'Panel Rate') {
            return { ...s, value: `KES ${wallPanel.toLocaleString()}/m (3.0m horizontal panel = KES ${panel30.toLocaleString()})` };
          }
          if (s.label === 'Precast H-Columns') {
            return { ...s, value: `KES ${hColumn.toLocaleString()} / pc (2 at every 90° corner, counted up to gate)` };
          }
          return s;
        }),
      };
    }
    // 5B. Precast House Wall Panels + C-Channels
    if (
      p.id === 'precast-wall-panels' ||
      p.category === 'wall-panels' ||
      p.name?.toLowerCase().includes('wall panel')
    ) {
      return {
        ...p,
        price: `KES ${wallPanel.toLocaleString()}`,
        unit: `per m (2.7m = KES ${panel27.toLocaleString()} · 3.0m = KES ${panel30.toLocaleString()} · C-Channel 2m = KES ${cChannel.toLocaleString()})`,
        specs: (p.specs || []).map((s) => {
          if (s.label === 'Unit Rate' || s.label === 'Panel Rate') {
            return {
              ...s,
              value: `KES ${wallPanel.toLocaleString()}/m (2.7m = KES ${panel27.toLocaleString()} · 3.0m = KES ${panel30.toLocaleString()})`,
            };
          }
          if (s.label === 'Top Tie C-Channels') {
            return {
              ...s,
              value: `2.0m length @ KES ${cChannel.toLocaleString()} / pc (ties panel tops across the house)`,
            };
          }
          return s;
        }),
      };
    }
    return p;
  });
}
