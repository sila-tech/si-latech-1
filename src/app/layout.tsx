
import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { CalculatorProvider } from '@/context/calculator-context';
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { WhatsAppButton } from '@/components/whatsapp-button';
import { PwaRegister } from '@/components/pwa-register';
import { GoogleAdsTracker } from '@/components/google-ads-tracker';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#095388',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://silaprecast.co.ke'),
  title: 'SilaPrecast & EcoSlabs Kenya | Precast Flat Beams, T-Beams, Hollow Pots & Wall Panels',
  description:
    'Kenya\'s trusted Ruiru precast concrete manufacturer for Prestressed Flat Beams (spans up to 6m), Zero-Formwork T-Beams, Hollow Pots & Hollow Infill Blocks, House Wall Panels (+ C-Channels), and Perimeter Walls (+ H-Columns). Get an instant official PDF quote online or on WhatsApp.',
  keywords: [
    'SilaPrecast',
    'EcoSlabs',
    'Precast Beams and Blocks Kenya',
    'Prestressed T-Beams Kenya',
    'Flat Precast Beams Kenya',
    'Hollow Pots Kenya',
    'Precast Hollow Pots Ruiru',
    'Slab Hollow Pots Kenya',
    'Hollow Infill Blocks Kenya',
    'Hollow Blocks Kenya',
    'Precast Slab Prices Kenya',
    'Precast Concrete Ruiru',
    'Precast Wall Panels Kenya',
    'Precast Perimeter Wall Kenya',
    'H-Columns Kenya',
    'Beam and Block Calculator Kenya',
    'Zero Formwork Slab Kenya',
  ],
  alternates: {
    canonical: 'https://silaprecast.co.ke',
  },
  authors: [{ name: 'SilaPrecast & EcoSlabs' }],
  openGraph: {
    title: 'SilaPrecast & EcoSlabs | Beam & Block Construction Calculator Kenya',
    description: 'Get instant official material quotes for your beam & block slab project. Trusted by 500+ contractors across Kenya.',
    url: 'https://silaprecast.co.ke',
    siteName: 'SilaPrecast & EcoSlabs',
    images: [
      {
        url: '/logo.png',
        width: 800,
        height: 800,
        alt: 'SilaPrecast & EcoSlabs Logo',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SilaPrecast & EcoSlabs | Beam & Block Construction Calculator Kenya',
    description: 'Get instant official material quotes for your beam & block slab project.',
    images: ['/logo.png'],
  },
  icons: {
    icon: [
      { url: '/icon.png' },
      { url: '/icon.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: [
      { url: '/icon.png' },
    ],
  },
  manifest: '/manifest.webmanifest',
  verification: {
    other: {
      'facebook-domain-verification': ['e4aits5d2o2uy68il9iyngard55t7j'],
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: 'SilaCalc by SilaPrecast & EcoSlabs',
        operatingSystem: 'Web',
        applicationCategory: 'BusinessApplication',
        description: 'Precision beam and block construction material calculator for Kenya. Get instant quotes for beams, blocks, cement, sand, BRC and props.',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'KES',
        },
        url: 'https://silaprecast.co.ke',
        author: {
          '@type': 'Organization',
          name: 'SilaPrecast & EcoSlabs',
        },
      },
      {
        '@type': 'LocalBusiness',
        name: 'SilaPrecast & EcoSlabs',
        image: 'https://silaprecast.co.ke/visuals/tbeam-site-1.jpg',
        priceRange: 'KES',
        description:
          'Precast concrete manufacturer in Ruiru specializing in Prestressed Flat Beams (up to 6m spans), Zero-Formwork Prestressed T-Beams, Hollow Pots & Hollow Infill Blocks (120mm & 150mm), Precast House Wall Panels (+ C-Channels), and Precast Perimeter Walls (+ H-Columns) delivered nationwide across Kenya.',
        url: 'https://silaprecast.co.ke',
        telephone: '+254185218251',
        email: 'sales@silaprecast.co.ke',
        areaServed: {
          '@type': 'Country',
          name: 'Kenya',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: -1.1459,
          longitude: 36.9611,
        },
        address: {
          '@type': 'PostalAddress',
          addressCountry: 'KE',
          addressLocality: 'Ruiru',
          addressRegion: 'Kiambu County',
          streetAddress: 'Behind Rubis Petrol Station, Ruiru',
        },
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '+254185218251',
          contactType: 'customer service',
          areaServed: 'KE',
          availableLanguage: ['English', 'Swahili'],
        },
        sameAs: [
          'https://wa.me/254185218251',
          'https://www.facebook.com/silaprecastandecoslabs',
          'https://www.instagram.com/silaprecast',
        ],
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Precast Concrete Systems Kenya',
          itemListElement: [
            {
              '@type': 'Offer',
              itemOffered: {
                '@type': 'Product',
                name: 'Prestressed Flat Precast Beams & 120mm Hollow Pots / Hollow Blocks',
                image: 'https://silaprecast.co.ke/visuals/flat-beam-site-1.jpg',
                description:
                  'Budget-friendly suspended slab beams spanning up to 6.0m with 120mm hollow pots (hollow infill blocks), no plywood trappers, and a smooth level ceiling.',
                brand: { '@type': 'Brand', name: 'SilaPrecast & EcoSlabs' },
                offers: {
                  '@type': 'Offer',
                  url: 'https://silaprecast.co.ke/products#flat-beam',
                  priceCurrency: 'KES',
                  price: '520',
                  availability: 'https://schema.org/InStock',
                },
              },
            },
            {
              '@type': 'Offer',
              itemOffered: {
                '@type': 'Product',
                name: 'Prestressed Inverted T-Beams & 150mm Hollow Pots / Hollow Blocks',
                image: 'https://silaprecast.co.ke/visuals/tbeam-site-1.jpg',
                description:
                  '100% self-supporting zero-formwork prestressed T-beams (BS 8110 C50/60) paired with 150mm hollow pots (hollow blocks). Single spans up to 4.2m, doubled above 4.2m.',
                brand: { '@type': 'Brand', name: 'SilaPrecast & EcoSlabs' },
                offers: {
                  '@type': 'Offer',
                  url: 'https://silaprecast.co.ke/products#t-beam',
                  priceCurrency: 'KES',
                  price: '1200',
                  availability: 'https://schema.org/InStock',
                },
              },
            },
            {
              '@type': 'Offer',
              itemOffered: {
                '@type': 'Product',
                name: 'Precast House Wall Panels & C-Channels',
                image: 'https://silaprecast.co.ke/visuals/meta-1x1/tbeam-cross-section.jpg',
                description:
                  '4" x 2ft vertical hollow-core precast wall panels (2.7m / 3.0m) with 2.0m C-Channels for rapid residential walling across Kenya.',
                brand: { '@type': 'Brand', name: 'SilaPrecast & EcoSlabs' },
                offers: {
                  '@type': 'Offer',
                  url: 'https://silaprecast.co.ke/products',
                  priceCurrency: 'KES',
                  price: '900',
                  availability: 'https://schema.org/InStock',
                },
              },
            },
            {
              '@type': 'Offer',
              itemOffered: {
                '@type': 'Product',
                name: 'Precast Perimeter Wall Panels & H-Columns',
                image: 'https://silaprecast.co.ke/visuals/flat-beam-site-2.jpg',
                description:
                  '3.0m sections x 4 horizontal precast wall panels (~8ft high) slotted into vertical precast H-Columns for fast plot fencing in Kenya.',
                brand: { '@type': 'Brand', name: 'SilaPrecast & EcoSlabs' },
                offers: {
                  '@type': 'Offer',
                  url: 'https://silaprecast.co.ke/products',
                  priceCurrency: 'KES',
                  price: '900',
                  availability: 'https://schema.org/InStock',
                },
              },
            },
          ],
        },
        openingHoursSpecification: {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
          opens: '08:00',
          closes: '17:00',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'What is the difference between Prestressed Flat Beams and T-Beams in Kenya?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Prestressed Flat Beams span up to 6.0 metres with light propping (no plywood trappers) and deliver a smooth level ceiling while saving up to 40% vs solid slabs. Prestressed Inverted T-Beams require zero formwork and zero deck props, span up to 4.2m single (doubled above 4.2m), and save up to 30% on multi-storey slabs.',
            },
          },
          {
            '@type': 'Question',
            name: 'Does SilaPrecast & EcoSlabs deliver across Kenya?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes. We manufacture and dispatch directly from our Ruiru yard (behind Rubis Petrol Station) to sites nationwide across Kenya including Nairobi, Kiambu, Thika, Machakos, Kajiado, Nakuru, Muranga, Nyeri, Meru, Embu, Kisumu, and Eldoret.',
            },
          },
          {
            '@type': 'Question',
            name: 'How are SilaPrecast Perimeter Walls and House Wall Panels built?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Precast Perimeter Walls use 3.0m sections with 4 horizontal panels (~2.4m / 8ft high) slotted into precast H-Columns (2 H-Columns at every 90-degree corner, counted up to the gate). Precast House Wall Panels use vertical 4" x 2ft panels (2.7m or 3.0m high) tied across the top with 2.0m C-Channels.',
            },
          },
        ],
      },
    ],
  };

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="font-body antialiased">
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=AW-18319525008"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());

            gtag('config', 'AW-18319525008');
          `}
        </Script>
        <FirebaseClientProvider>
          <CalculatorProvider>
            {children}
            <GoogleAdsTracker />
            <PwaRegister />
            <WhatsAppButton />
            <Toaster />
          </CalculatorProvider>
        </FirebaseClientProvider>
      </body>
    </html>
  );
}
