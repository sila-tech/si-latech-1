import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service | SilaPrecast & EcoSlabs Kenya',
  description:
    'Terms of service for SilaPrecast & EcoSlabs precast concrete quotations, website calculator, and authorized business tools.',
  alternates: { canonical: 'https://silaprecast.co.ke/terms' },
};

export default function TermsOfServicePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-slate-800">
      <h1 className="text-3xl font-bold text-slate-950">Terms of Service</h1>
      <p className="mt-2 text-sm text-slate-500">
        Effective Date: December 30, 2026 &middot; SilaPrecast &amp; EcoSlabs (Ruiru, Kenya)
      </p>

      <section className="mt-8 space-y-4 text-sm leading-relaxed">
        <p>
          By accessing <strong>https://silaprecast.co.ke</strong> or requesting a quotation from
          SilaPrecast &amp; EcoSlabs, you agree to the following terms:
        </p>

        <h2 className="pt-4 text-lg font-semibold text-slate-900">1. Quotations &amp; Technical Verification</h2>
        <p>
          Online and WhatsApp precast slab, hollow pot, and wall panel calculations are engineering
          estimates based on dimensions provided by the client. Final production quantities and
          exact beam lengths are confirmed upon structural drawing review or site measurement by our
          technical team from our Ruiru yard.
        </p>

        <h2 className="pt-4 text-lg font-semibold text-slate-900">2. Authorized Social Publishing</h2>
        <p>
          Social media integrations (Meta, X, TikTok) available through SilaPrecast administrative
          endpoints are strictly internal tools used by authorized SilaPrecast personnel to upload
          and schedule official SilaPrecast project media in compliance with each platform&rsquo;s
          developer policies.
        </p>

        <h2 className="pt-4 text-lg font-semibold text-slate-900">3. Delivery &amp; Supply</h2>
        <p>
          All precast beams, hollow blocks, and wall panels are manufactured at our single factory
          yard in Ruiru, behind Rubis Petrol Station, with nationwide transport arranged across
          Kenya upon order confirmation.
        </p>

        <h2 className="pt-4 text-lg font-semibold text-slate-900">4. Contact</h2>
        <p>
          For any questions regarding these terms, contact us at{' '}
          <strong>sales@silaprecast.co.ke</strong> or WhatsApp <strong>+254 185 218 251</strong>.
        </p>
      </section>
    </main>
  );
}
