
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
  title: 'SilaPrecast & EcoSlabs Kenya | Beam & Block Floor Slabs',
  description: 'Kenya\'s leading precast concrete and EcoSlabs manufacturer. Get instant official material quotes for precast beams, EcoSlab hollow blocks, and turnkey floor systems across Kenya.',
  keywords: ['SilaPrecast', 'EcoSlabs', 'SilaPrecast & EcoSlabs', 'Precast Kenya', 'EcoSlabs Kenya', 'SilaCalc', 'Construction Calculator', 'Beam and Block', 'Kenya Construction', 'Material Calculator', 'Precast Floor Slabs', 'Precast Beams Kenya'],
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
        description: 'Precast concrete manufacturer specializing in prestressed T-beams, flat beams, EcoSlab hollow blocks, Cabros, and precast wall panels (house walling & perimeter fences) across Kenya.',
        url: 'https://silaprecast.co.ke',
        telephone: '+254185218251',
        address: {
          '@type': 'PostalAddress',
          addressCountry: 'KE',
          addressRegion: 'Ruiru, Kiambu',
          streetAddress: 'Behind Rubis Petrol Station',
        },
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '+254185218251',
          contactType: 'customer service',
          availableLanguage: 'English',
        },
        sameAs: [
          'https://wa.me/254185218251',
        ],
        openingHoursSpecification: {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
          opens: '08:00',
          closes: '17:00',
        },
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
