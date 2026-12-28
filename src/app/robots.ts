import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/products', '/portfolio', '/contact'],
        disallow: ['/admin', '/staff', '/partner', '/marketing', '/profit', '/api/'],
      },
    ],
    sitemap: 'https://silaprecast.co.ke/sitemap.xml',
    host: 'https://silaprecast.co.ke',
  };
}
