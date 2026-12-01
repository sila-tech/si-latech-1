/**
 * @fileoverview Branded HTML email templates for SilaPrecast & EcoSlabs (sales@silaprecast.co.ke).
 */

export interface LeadAlertPayload {
  kind: 'inspection' | 'quote' | 'contact';
  clientName: string;
  clientPhone?: string;
  location?: string;
  projectName?: string;
  beamSystem?: string;
  slabArea?: number;
  totalBlocks?: number;
  totalBeamsM?: number;
  estimatedTotalKes?: number;
  invoiceNumber?: string;
  notes?: string;
  leadSource?: string;
  utmCampaign?: string;
  utmTerm?: string;
}

function escapeHtml(value?: string | number | null): string {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatKenyanWaPhone(raw?: string): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('254') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) return `254${digits}`;
  return digits.length >= 9 ? digits : null;
}

export function buildLeadAlertEmail(lead: LeadAlertPayload): {
  subject: string;
  html: string;
  text: string;
} {
  const kindLabel =
    lead.kind === 'quote'
      ? 'Slab Quote Generated'
      : lead.kind === 'inspection'
      ? 'Site Inspection Request'
      : 'Website Contact Inquiry';

  const isGoogleAds = lead.leadSource === 'google_ads';
  const sourceBadgeText = isGoogleAds
    ? 'GOOGLE ADS LEAD'
    : lead.leadSource && lead.leadSource !== 'direct'
    ? `${lead.leadSource.toUpperCase()} LEAD`
    : 'WEBSITE LEAD';

  const badgeBg = isGoogleAds ? '#059669' : '#095388';

  const safeName = escapeHtml(lead.clientName || 'Website Visitor');
  const safePhone = escapeHtml(lead.clientPhone || 'Not provided');
  const safeLocation = escapeHtml(lead.location || 'Kenya');
  const safeProject = escapeHtml(lead.projectName || '');
  const safeBeam = escapeHtml(lead.beamSystem || '');
  const safeNotes = escapeHtml(lead.notes || '');
  const safeInvoice = escapeHtml(lead.invoiceNumber || '');

  const waPhone = formatKenyanWaPhone(lead.clientPhone);
  const replyGreeting = `Hello ${lead.clientName || 'there'}, thank you for contacting SilaPrecast & EcoSlabs regarding your ${lead.location ? `${lead.location} ` : ''}slab project. I am following up from our Ruiru technical desk to assist with your quotation and delivery schedule.`;
  const waHref = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(replyGreeting)}`
    : null;

  const subjectAmount =
    typeof lead.estimatedTotalKes === 'number' && lead.estimatedTotalKes > 0
      ? ` — KES ${Math.round(lead.estimatedTotalKes).toLocaleString('en-US')}`
      : '';
  const subjectPrefix = isGoogleAds ? '[Google Ads] ' : '';
  const subject = `${subjectPrefix}${kindLabel}: ${lead.clientName || 'New Client'}${lead.location ? ` (${lead.location})` : ''}${subjectAmount}`;

  const rows: Array<[string, string]> = [
    ['Lead Type', kindLabel],
    ['Client Name', safeName],
    ['Phone Number', safePhone],
    ['Site Location', safeLocation],
  ];
  if (safeProject) rows.push(['Project Name', safeProject]);
  if (safeInvoice) rows.push(['Quote Ref', safeInvoice]);
  if (safeBeam) rows.push(['Beam System', safeBeam]);
  if (typeof lead.slabArea === 'number' && lead.slabArea > 0) {
    rows.push(['Slab Area', `${lead.slabArea.toFixed(2)} m²`]);
  }
  if (typeof lead.totalBeamsM === 'number' && lead.totalBeamsM > 0) {
    rows.push(['Invoiced Beams', `${lead.totalBeamsM.toFixed(2)} m`]);
  }
  if (typeof lead.totalBlocks === 'number' && lead.totalBlocks > 0) {
    rows.push(['Hollow Blocks', `${lead.totalBlocks.toLocaleString('en-US')} pcs`]);
  }
  if (typeof lead.estimatedTotalKes === 'number' && lead.estimatedTotalKes > 0) {
    rows.push(['Estimated Quote', `KES ${lead.estimatedTotalKes.toLocaleString('en-US', { maximumFractionDigits: 2 })}`]);
  }
  if (lead.utmCampaign || lead.utmTerm) {
    rows.push([
      'Ad Campaign / Keyword',
      escapeHtml([lead.utmCampaign, lead.utmTerm].filter(Boolean).join(' · ')),
    ]);
  }

  const tableRowsHtml = rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #E4E2DC;color:#6E7480;font-size:13px;width:40%;font-weight:600;">${label}</td>
          <td style="padding:10px 14px;border-bottom:1px solid #E4E2DC;color:#141619;font-size:13.5px;font-weight:700;">${val}</td>
        </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#F6F5F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141619;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F6F5F2;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E4E2DC;border-radius:8px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="background-color:#095388;padding:24px 28px;">
              <span style="display:inline-block;background-color:${badgeBg};border:1px solid rgba(255,255,255,0.35);color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:1.4px;padding:4px 10px;border-radius:4px;text-transform:uppercase;">${sourceBadgeText}</span>
              <h1 style="margin:12px 0 4px 0;color:#FFFFFF;font-size:21px;font-weight:700;line-height:1.25;">${kindLabel}</h1>
              <p style="margin:0;color:rgba(255,255,255,0.85);font-size:13px;">SilaPrecast &amp; EcoSlabs &middot; Ruiru Sales &amp; Technical Desk</p>
            </td>
          </tr>

          <!-- Details Table -->
          <tr>
            <td style="padding:24px 28px 12px 28px;">
              <p style="margin:0 0 14px 0;font-size:13.5px;color:#4B5262;line-height:1.5;">
                A builder just submitted an inquiry on <strong>silaprecast.co.ke</strong>. Replying within 5 minutes significantly increases your closing rate.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E4E2DC;border-radius:6px;border-collapse:collapse;">
                ${tableRowsHtml}
              </table>
              ${
                safeNotes
                  ? `<div style="margin-top:16px;padding:14px;background-color:#FAF9F7;border:1px solid #E4E2DC;border-radius:6px;">
                      <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#6E7480;">Client Notes / Message</p>
                      <p style="margin:0;font-size:13.5px;color:#141619;line-height:1.55;white-space:pre-wrap;">${safeNotes}</p>
                    </div>`
                  : ''
              }
            </td>
          </tr>

          <!-- Action Buttons -->
          <tr>
            <td style="padding:14px 28px 28px 28px;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  ${
                    waHref
                      ? `<td style="padding-right:10px;padding-bottom:8px;">
                          <a href="${waHref}" style="display:inline-block;background-color:#1C8A4B;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;padding:11px 18px;border-radius:5px;">Reply on WhatsApp &rarr;</a>
                        </td>`
                      : ''
                  }
                  <td style="padding-bottom:8px;">
                    <a href="https://silaprecast.co.ke/admin" style="display:inline-block;background-color:#141619;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:11px 18px;border-radius:5px;">Open Admin Portal</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#FAF9F7;border-top:1px solid #E4E2DC;padding:16px 28px;font-size:11.5px;color:#6E7480;line-height:1.5;">
              <strong>SilaPrecast &amp; EcoSlabs Ltd.</strong> &middot; Behind Rubis Petrol Station, Ruiru<br/>
              Tel: 0185 218 251 &middot; Email: sales@silaprecast.co.ke &middot; Web: silaprecast.co.ke
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `${sourceBadgeText} — ${kindLabel}`,
    ...rows.map(([k, v]) => `${k}: ${v}`),
    lead.notes ? `Notes: ${lead.notes}` : '',
    waHref ? `WhatsApp Client: ${waHref}` : '',
    'Admin Portal: https://silaprecast.co.ke/admin',
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text };
}

export function buildTestEmail(): { subject: string; html: string; text: string } {
  return {
    subject: 'SilaPrecast & EcoSlabs — Email Setup Verified (sales@silaprecast.co.ke)',
    html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:28px 14px;background-color:#F6F5F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141619;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E2DC;border-radius:8px;overflow:hidden;">
    <tr>
      <td style="background:#095388;padding:24px 28px;">
        <p style="margin:0;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#7DD3FC;font-weight:700;">SilaPrecast &amp; EcoSlabs</p>
        <h1 style="margin:8px 0 0 0;font-size:20px;color:#FFFFFF;">sales@silaprecast.co.ke Is Live!</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;font-size:14px;line-height:1.6;color:#4B5262;">
        <p style="margin:0 0 12px 0;">Your Resend email integration for <strong>SilaPrecast &amp; EcoSlabs</strong> is configured and delivering cleanly.</p>
        <p style="margin:0 0 12px 0;">From now on, you will receive instant branded lead alerts whenever a customer downloads a slab quote, submits a site inspection request, or sends a website inquiry.</p>
        <p style="margin:0;color:#141619;font-weight:600;">Build Faster. Save More! — Ruiru Technical Desk &middot; 0185 218 251</p>
      </td>
    </tr>
  </table>
</body>
</html>`,
    text: 'SilaPrecast & EcoSlabs — sales@silaprecast.co.ke is live via Resend! You will now receive instant branded lead alerts from silaprecast.co.ke.',
  };
}
