/**
 * @fileoverview Shared non-secret configuration, Kenya delivery corridor presets,
 * site photo library (with Instagram-safe 1:1 & 4:5 ratios), and caption templates
 * for the 1-Click Meta Publisher & Ad Launcher.
 *
 * SECURITY: Never place Meta Access Tokens here or in Firestore.
 * META_ACCESS_TOKEN lives strictly in server environment / Google Secret Manager.
 */

export type MetaAspectRatio = '1:1' | '4:5' | 'original';
export type MetaDatePreset = 'today' | 'last_7d' | 'last_30d' | 'maximum';

export interface CustomMetaLocation {
  key: string;
  name: string;
  type: 'city' | 'region' | 'country' | 'subcity' | 'zip' | 'custom_pin';
  countryName?: string;
  region?: string;
  radiusKm?: number;
  latitude?: number;
  longitude?: number;
}

export interface MetaSettingsConfig {
  pageId: string;
  instagramAccountId: string;
  adAccountId: string;
  whatsappNumber: string;
  defaultDailyBudgetKes: number;
  defaultAgeMin: number;
  defaultAgeMax: number;
  defaultCorridorIds: string[];
}

export const DEFAULT_META_CONFIG: MetaSettingsConfig = {
  pageId: '431307976723949', // SilaPrecast & Ecoslabs Facebook Page
  instagramAccountId: '17841468745468127', // @silaprecast Instagram Business Account
  adAccountId: '2363882440444803', // Primary KES Ad Account (switchable to 1349238239899579)
  whatsappNumber: '+254185218251',
  defaultDailyBudgetKes: 300,
  defaultAgeMin: 26,
  defaultAgeMax: 62,
  defaultCorridorIds: [
    'ruiru_kiambu',
    'nairobi_west',
    'kangundo_rd',
    'machakos_syokimau',
    'makueni',
    'muranga_kirinyaga',
    'embu',
    'meru',
    'nanyuki',
    'isiolo',
  ],
};

export const KNOWN_AD_ACCOUNTS = [
  { id: '2363882440444803', label: 'Simon Maina (2363882440444803)' },
  { id: '1349238239899579', label: 'Si-latech KES (1349238239899579)' },
];

export interface KenyaDeliveryCorridor {
  id: string;
  label: string;
  shortLabel: string;
  latitude: number;
  longitude: number;
  radiusKm: number;
}

export const KENYA_DELIVERY_CORRIDORS: KenyaDeliveryCorridor[] = [
  {
    id: 'ruiru_kiambu',
    label: 'Ruiru, Kiambu, Juja & Thika (+25 km)',
    shortLabel: 'Ruiru / Thika / Juja',
    latitude: -1.1458,
    longitude: 36.9585,
    radiusKm: 25,
  },
  {
    id: 'kangundo_rd',
    label: 'Ruai, Kamulu, Joska, Malaa & Utawala (+20 km)',
    shortLabel: 'Kamulu / Kangundo Rd',
    latitude: -1.2690,
    longitude: 37.0580,
    radiusKm: 20,
  },
  {
    id: 'nyeri',
    label: 'Nyeri & Karatina (+30 km)',
    shortLabel: 'Nyeri',
    latitude: -0.4197,
    longitude: 36.9476,
    radiusKm: 30,
  },
  {
    id: 'meru',
    label: 'Meru & Nkubu (+30 km)',
    shortLabel: 'Meru',
    latitude: 0.0463,
    longitude: 37.6559,
    radiusKm: 30,
  },
  {
    id: 'embu',
    label: 'Embu & Runyenjes (+30 km)',
    shortLabel: 'Embu',
    latitude: -0.5311,
    longitude: 37.4506,
    radiusKm: 30,
  },
  {
    id: 'nanyuki',
    label: 'Nanyuki & Laikipia (+28 km)',
    shortLabel: 'Nanyuki',
    latitude: 0.0167,
    longitude: 37.0728,
    radiusKm: 28,
  },
  {
    id: 'isiolo',
    label: 'Isiolo County (+25 km)',
    shortLabel: 'Isiolo',
    latitude: 0.3546,
    longitude: 37.5822,
    radiusKm: 25,
  },
  {
    id: 'nairobi_west',
    label: 'Nairobi, Karen, Kikuyu & Limuru (+22 km)',
    shortLabel: 'Nairobi / Kikuyu / Karen',
    latitude: -1.2864,
    longitude: 36.7500,
    radiusKm: 22,
  },
  {
    id: 'kitengela_kajiado',
    label: 'Kitengela, Ongata Rongai & Kajiado (+22 km)',
    shortLabel: 'Kitengela / Rongai',
    latitude: -1.4667,
    longitude: 36.9500,
    radiusKm: 22,
  },
  {
    id: 'machakos_syokimau',
    label: 'Syokimau, Athi River & Machakos (+25 km)',
    shortLabel: 'Syokimau / Machakos',
    latitude: -1.4500,
    longitude: 37.1300,
    radiusKm: 25,
  },
  {
    id: 'makueni',
    label: 'Makueni (Wote, Emali & Makindu +38 km)',
    shortLabel: 'Makueni',
    latitude: -1.7808,
    longitude: 37.6288,
    radiusKm: 38,
  },
  {
    id: 'muranga_kirinyaga',
    label: "Murang'a, Kenol & Kerugoya (+28 km)",
    shortLabel: "Murang'a / Kirinyaga",
    latitude: -0.7167,
    longitude: 37.1500,
    radiusKm: 28,
  },
  {
    id: 'nakuru_naivasha',
    label: 'Nakuru & Naivasha (+35 km)',
    shortLabel: 'Nakuru / Naivasha',
    latitude: -0.3031,
    longitude: 36.0800,
    radiusKm: 35,
  },
  {
    id: 'mombasa_coast',
    label: 'Mombasa & Kilifi (+30 km)',
    shortLabel: 'Mombasa / Kilifi',
    latitude: -4.0435,
    longitude: 39.6682,
    radiusKm: 30,
  },
  {
    id: 'kisumu_eldoret',
    label: 'Eldoret & Uasin Gishu (+30 km)',
    shortLabel: 'Eldoret',
    latitude: 0.5143,
    longitude: 35.2698,
    radiusKm: 30,
  },
];

export interface BuiltInSitePhoto {
  id: string;
  label: string;
  tag: string;
  /** Original full-size public URL */
  publicUrl: string;
  /** Instagram-safe 1080x1080 (1:1) public URL */
  url1x1: string;
  /** Instagram-safe 1080x1350 (4:5) public URL */
  url4x5: string;
  /** Local relative preview paths */
  previewPath: string;
  preview1x1: string;
  preview4x5: string;
}

export const BUILT_IN_SITE_PHOTOS: BuiltInSitePhoto[] = [
  {
    id: 'tbeam-site-1',
    label: 'T-Beam Site Deck',
    tag: 'T-Beam',
    publicUrl: 'https://silaprecast.co.ke/visuals/tbeam-site-1.jpg',
    url1x1: 'https://silaprecast.co.ke/visuals/meta-1x1/tbeam-site-1.jpg',
    url4x5: 'https://silaprecast.co.ke/visuals/meta-4x5/tbeam-site-1.jpg',
    previewPath: '/visuals/tbeam-site-1.jpg',
    preview1x1: '/visuals/meta-1x1/tbeam-site-1.jpg',
    preview4x5: '/visuals/meta-4x5/tbeam-site-1.jpg',
  },
  {
    id: 'flat-beam-site-1',
    label: 'Flat Beam Site Layout',
    tag: 'Flat Beam',
    publicUrl: 'https://silaprecast.co.ke/visuals/flat-beam-site-1.jpg',
    url1x1: 'https://silaprecast.co.ke/visuals/meta-1x1/flat-beam-site-1.jpg',
    url4x5: 'https://silaprecast.co.ke/visuals/meta-4x5/flat-beam-site-1.jpg',
    previewPath: '/visuals/flat-beam-site-1.jpg',
    preview1x1: '/visuals/meta-1x1/flat-beam-site-1.jpg',
    preview4x5: '/visuals/meta-4x5/flat-beam-site-1.jpg',
  },
  {
    id: 'tbeam-cross-section',
    label: 'T-Beam Cross-Section',
    tag: 'Spec',
    publicUrl: 'https://silaprecast.co.ke/visuals/tbeam-cross-section.jpg',
    url1x1: 'https://silaprecast.co.ke/visuals/meta-1x1/tbeam-cross-section.jpg',
    url4x5: 'https://silaprecast.co.ke/visuals/meta-4x5/tbeam-cross-section.jpg',
    previewPath: '/visuals/tbeam-cross-section.jpg',
    preview1x1: '/visuals/meta-1x1/tbeam-cross-section.jpg',
    preview4x5: '/visuals/meta-4x5/tbeam-cross-section.jpg',
  },
  {
    id: 'flat-beam-site-2',
    label: 'Flat Beam Hollow Blocks',
    tag: 'Flat Beam',
    publicUrl: 'https://silaprecast.co.ke/visuals/flat-beam-site-2.jpg',
    url1x1: 'https://silaprecast.co.ke/visuals/meta-1x1/flat-beam-site-2.jpg',
    url4x5: 'https://silaprecast.co.ke/visuals/meta-4x5/flat-beam-site-2.jpg',
    previewPath: '/visuals/flat-beam-site-2.jpg',
    preview1x1: '/visuals/meta-1x1/flat-beam-site-2.jpg',
    preview4x5: '/visuals/meta-4x5/flat-beam-site-2.jpg',
  },
  {
    id: 'tbeam-site-2',
    label: 'T-Beam Full Span View',
    tag: 'T-Beam',
    publicUrl: 'https://silaprecast.co.ke/visuals/tbeam-site-2.jpg',
    url1x1: 'https://silaprecast.co.ke/visuals/meta-1x1/tbeam-site-2.jpg',
    url4x5: 'https://silaprecast.co.ke/visuals/meta-4x5/tbeam-site-2.jpg',
    previewPath: '/visuals/tbeam-site-2.jpg',
    preview1x1: '/visuals/meta-1x1/tbeam-site-2.jpg',
    preview4x5: '/visuals/meta-4x5/tbeam-site-2.jpg',
  },
];

export const CAPTION_TEMPLATES = [
  {
    id: 'save-40-minimal',
    name: 'Save Up to 40% (Minimalistic)',
    caption: `Save up to 40% on your slab! 🏗️

Build Faster. Save More with SilaPrecast & EcoSlabs:
• Prestressed T-Beams — Zero formwork
• Flat Precast Beams — No trappers & fewer props
• Sound & vibration proof · Level ceiling · BS standard

Instant slab quote: https://silaprecast.co.ke
WhatsApp / Call: 0185 218 251 | Ruiru, Kenya`,
  },
  {
    id: 'diaspora-transparent',
    name: 'Diaspora Transparent Slab Build',
    caption: `Building in Kenya from abroad? Save up to 40% on your slab with zero hidden timber costs! 🏗️

With SilaPrecast & EcoSlabs:
• Factory-counted beams & hollow blocks delivered direct to site
• Installed in 1–2 days — no 28-day formwork delays
• Instant official PDF quote + site photos on delivery

Calculate your exact slab cost in 30 seconds: https://silaprecast.co.ke
WhatsApp / Call: +254 185 218 251 | Ruiru, Kenya`,
  },
  {
    id: 'speed-zero-timber',
    name: 'Zero Formwork T-Beam Speed',
    caption: `Save up to 40% on your slab — skip expensive timber, trappers & 28-day delays! 🏗️

Our BS-standard Prestressed T-Beams & EcoSlab hollow blocks give you:
• Zero formwork on T-Beams
• Up to 3x faster slab installation
• Sound & vibration proof level ceiling

Get your free instant PDF quote: https://silaprecast.co.ke
WhatsApp / Call: 0185 218 251 | Delivering across Kiambu, Nairobi & Mt. Kenya`,
  },
];

export function normalizeAdAccountId(raw: string): string {
  const digits = String(raw || '').replace(/^act_/i, '').replace(/\D/g, '');
  return digits ? `act_${digits}` : `act_${DEFAULT_META_CONFIG.adAccountId}`;
}
