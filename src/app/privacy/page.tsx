import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | SilaPrecast & EcoSlabs Kenya',
  description:
    'Privacy policy for SilaPrecast & EcoSlabs website, WhatsApp quotation assistant, and official social media publishing integrations.',
  alternates: { canonical: 'https://silaprecast.co.ke/privacy' },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-slate-800">
      <h1 className="text-3xl font-bold text-slate-950">Privacy Policy</h1>
      <p className="mt-2 text-sm text-slate-500">
        Effective Date: December 30, 2026 &middot; SilaPrecast &amp; EcoSlabs (Ruiru, Kenya)
      </p>

      <section className="mt-8 space-y-4 text-sm leading-relaxed">
        <p>
          SilaPrecast &amp; EcoSlabs (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;)
          respects your privacy. This Privacy Policy explains how we collect, use, and protect
          information submitted through <strong>https://silaprecast.co.ke</strong>, our WhatsApp
          quotation service (+254 185 218 251), and our authorized business social media tools.
        </p>

        <h2 className="pt-4 text-lg font-semibold text-slate-900">1. Information We Collect</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>Contact details you voluntarily share (name, phone number, email, project site location).</li>
          <li>Building plans, slab dimensions, or fencing measurements submitted for quotation estimates.</li>
          <li>Authorized OAuth tokens used exclusively by SilaPrecast administrators to publish company content to our official Facebook, Instagram, X, and TikTok accounts.</li>
        </ul>

        <h2 className="pt-4 text-lg font-semibold text-slate-900">2. How We Use Information</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>Prepare accurate structural precast concrete quotations and coordinate site deliveries from our Ruiru factory yard.</li>
          <li>Publish SilaPrecast company marketing photos and project updates to our own verified social media channels.</li>
          <li>We never sell, rent, or trade customer contact details or social account data to third parties.</li>
        </ul>

        <h2 className="pt-4 text-lg font-semibold text-slate-900">3. Data Security &amp; Retention</h2>
        <p>
          Authorized API credentials and OAuth tokens are encrypted using AES-256-GCM before storage
          and are accessible only to our server-side publishing services. You may request deletion of
          your quotation records or revoke connected social access at any time.
        </p>

        <h2 className="pt-4 text-lg font-semibold text-slate-900">4. Contact Us</h2>
        <p>
          <strong>SilaPrecast &amp; EcoSlabs</strong><br />
          Factory Yard: Ruiru, behind Rubis Petrol Station, Kiambu County, Kenya<br />
          WhatsApp / Phone: +254 185 218 251<br />
          Email: sales@silaprecast.co.ke
        </p>
      </section>
    </main>
  );
}
