/**
 * @fileoverview Shared non-secret configuration, Kenya delivery corridor presets,
 * site photo library, and caption templates for the 1-Click Meta Publisher & Ad Launcher.
 *
 * SECURITY: Never place Meta Access Tokens here or in Firestore.
 * META_ACCESS_TOKEN lives strictly in server environment / Google Secret Manager.
 */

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
  defaultAgeMax: 60,
  defaultCorridorIds: ['ruiru_kiambu', 'kangundo_rd', 'nyeri', 'meru', 'embu'],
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
    id: 'isiolo',
    label: 'Isiolo & Nanyuki Corridor (+30 km)',
    shortLabel: 'Isiolo / Nanyuki',
    latitude: 0.3546,
    longitude: 37.5822,
    radiusKm: 30,
  },
];

export interface BuiltInSitePhoto {
  id: string;
  label: string;
  tag: string;
  /** Public HTTPS URL reachable by Meta Graph API servers */
  publicUrl: string;
  /** Local relative path for fast Admin thumbnail preview */
  previewPath: string;
}

export const BUILT_IN_SITE_PHOTOS: BuiltInSitePhoto[] = [
  {
    id: 'tbeam-site-1',
    label: 'T-Beam Site Deck',
    tag: 'T-Beam',
    publicUrl: 'https://silaprecast.co.ke/visuals/tbeam-site-1.jpg',
    previewPath: '/visuals/tbeam-site-1.jpg',
  },
  {
    id: 'flat-beam-site-1',
    label: 'Flat Beam Site Layout',
    tag: 'Flat Beam',
    publicUrl: 'https://silaprecast.co.ke/visuals/flat-beam-site-1.jpg',
    previewPath: '/visuals/flat-beam-site-1.jpg',
  },
  {
    id: 'tbeam-cross-section',
    label: 'T-Beam Cross-Section',
    tag: 'Spec',
    publicUrl: 'https://silaprecast.co.ke/visuals/tbeam-cross-section.jpg',
    previewPath: '/visuals/tbeam-cross-section.jpg',
  },
  {
    id: 'flat-beam-site-2',
    label: 'Flat Beam Hollow Blocks',
    tag: 'Flat Beam',
    publicUrl: 'https://silaprecast.co.ke/visuals/flat-beam-site-2.jpg',
    previewPath: '/visuals/flat-beam-site-2.jpg',
  },
  {
    id: 'tbeam-site-2',
    label: 'T-Beam Full Span View',
    tag: 'T-Beam',
    publicUrl: 'https://silaprecast.co.ke/visuals/tbeam-site-2.jpg',
    previewPath: '/visuals/tbeam-site-2.jpg',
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
