/**
 * @fileoverview 24/7 Cloud "Boss Mode" (#admin / #boss / #sila) for SilaPrecast & EcoSlabs.
 *
 * Strictly locked to Simon's authorized WhatsApp phone numbers.
 * Runs 100% in Firebase Cloud (even when Simon's PC is powered off) at $0/mo.
 *
 * Supported commands:
 *   #admin help
 *   #admin leads | status | unanswered
 *   #admin rates
 *   #admin set flat <rate> | tbeam <rate> | wall <rate> | flatmargin <pct> | tbeammargin <pct>
 *   #admin pause <phone> | unpause <phone>
 *   #admin reply <phone> <message>
 *   #admin quote <sqm> <flat|tbeam> [phone] [location]
 *   #admin <any natural-language question about leads, quotes, or rates>
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import {
  appendWhatsAppMessage,
  getWhatsAppSettings,
  listWhatsAppThreads,
  normalizePhone,
  sendOutboundWhatsAppDocument,
  sendOutboundWhatsAppText,
  upsertWhatsAppThread,
} from './whatsapp-provider';
import { createAndSaveWhatsAppQuote, loadLivePricingRates } from './whatsapp-ai-closer';
import { resolveWallPanelRates } from './wall-panels';
import { publishDailyStory } from './daily-story-engine';

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
  authDomain: 'si-latech.firebaseapp.com',
  projectId: 'si-latech',
};

function getServerDb() {
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  return getFirestore(app);
}

const DEFAULT_BOSS_PHONES = ['254741557960'];

export function isAuthorizedBossPhone(phone: string): boolean {
  const clean = normalizePhone(phone);
  if (!clean) return false;
  const envList = (process.env.BOSS_WHATSAPP_PHONES || '')
    .split(',')
    .map((p) => normalizePhone(p))
    .filter(Boolean);
  const allowed = new Set([...DEFAULT_BOSS_PHONES, ...envList]);
  return allowed.has(clean);
}

export function parseBossCommand(text: string): { mode: 'admin' | 'dev'; command: string } | null {
  const trimmed = (text || '').trim();
  const adminMatch = trimmed.match(/^#(?:admin|boss|sila)\b\s*(.*)$/i);
  if (adminMatch) {
    return { mode: 'admin', command: (adminMatch[1] || 'help').trim() };
  }
  // Allow Simon on his authorized phone (0741557960) to type quick shortcut keywords directly
  if (/^(?:pending|unanswered|missed|leads|status|today|rates|story|help)$/i.test(trimmed)) {
    return { mode: 'admin', command: trimmed.toLowerCase() };
  }
  const devMatch = trimmed.match(/^#(?:dev|agent)\b\s*(.*)$/i);
  if (devMatch) {
    return { mode: 'dev', command: (devMatch[1] || '').trim() };
  }
  return null;
}

export async function runCloudBossCommand(
  bossPhone: string,
  rawCommand: string
): Promise<{ replyText: string; pdfAttachment?: { pdfUrl: string; filename: string; caption: string } }> {
  const cmd = (rawCommand || 'help').trim();
  const lower = cmd.toLowerCase();
  const settings = await getWhatsAppSettings();

  // 1. HELP
  if (!cmd || lower === 'help' || lower === '?') {
    return {
      replyText:
        `SilaPrecast 24/7 Boss Mode Commands:\n` +
        `- #admin unanswered — list chats waiting for reply\n` +
        `- #admin leads — summary of recent leads\n` +
        `- #admin rates — view live prices & margins\n` +
        `- #admin story — post today's Story to FB & IG + send to your WhatsApp\n` +
        `- #admin set flat 540 (or tbeam, wall, flatmargin, tbeammargin)\n` +
        `- #admin pause 0722... / #admin unpause 0722...\n` +
        `- #admin reply 0722... <text> — message a client\n` +
        `- #admin quote 150 tbeam [0722...] [Ruiru] — generate & send PDF\n` +
        `- #dev <instruction> — send task to your Antigravity PC Agent`,
    };
  }

  // 2. UNANSWERED / LEADS / STATUS
  if (/^(unanswered|missed|pending|leads|status|today)$/.test(lower)) {
    const threads = await listWhatsAppThreads(50);
    const now = Date.now();
    const last24h = threads.filter((t) => now - t.lastMessageAt <= 24 * 60 * 60 * 1000);
    const unanswered = threads.filter(
      (t) =>
        !isAuthorizedBossPhone(t.phone) &&
        now - t.lastMessageAt <= 72 * 60 * 60 * 1000 &&
        (t.needsHumanReview ||
          (t.lastMessageDirection === 'inbound' &&
            !/^(ok|okay|thanks|thank you|asante|sawa|👍|🙂)[\s.!]*$/i.test(t.lastMessageText || '')))
    );

    if (lower === 'unanswered' || lower === 'missed' || lower === 'pending') {
      if (unanswered.length === 0) {
        return { replyText: `No pending queries in the last 72h. Active leads in last 24h: ${last24h.length}.` };
      }
      const lines = unanswered.slice(0, 12).map((t, i) => {
        const reason = t.skipReason ? ` [${t.skipReason.slice(0, 45)}]` : '';
        const preview = (t.lastMessageText || '').replace(/\s+/g, ' ').slice(0, 60);
        const loc = t.location ? ` (${t.location})` : '';
        return `${i + 1}. ${t.clientName} (+${t.phone})${loc}: "${preview}"${reason}`;
      });
      return {
        replyText: `Pending queries (${unanswered.length}):\n${lines.join('\n')}`,
      };
    }

    const quoted24h = last24h.filter((t) => Boolean(t.latestQuote)).length;
    const recentList = last24h.slice(0, 6).map((t) => {
      const qTag = t.latestQuote ? ` [${t.latestQuote.invoiceNumber}]` : '';
      const dirTag = t.lastMessageDirection === 'inbound' ? ' (waiting)' : '';
      return `- ${t.clientName} (${t.phone})${qTag}${dirTag}`;
    });
    return {
      replyText:
        `Last 24h Summary: ${last24h.length} active leads, ${quoted24h} quotes issued, ${unanswered.length} unanswered.\n` +
        (recentList.length > 0 ? recentList.join('\n') : 'No active chats in the last 24h.'),
    };
  }

  // 2B. DAILY STORY TRIGGER ("story" / "#admin story")
  if (lower === 'story' || lower === 'post story' || lower === 'daily story') {
    const res = await publishDailyStory({ force: true, sendToSimonWhatsApp: true });
    return {
      replyText:
        `Daily Story Published (${res.slide.badge}): "${res.slide.headlineLine1} ${res.slide.headlineLine2}"\n` +
        `- Facebook Story: ${res.facebookStory?.ok ? 'LIVE' : `Failed (${res.facebookStory?.error || 'error'})`}\n` +
        `- Instagram Story: ${res.instagramStory?.ok ? 'LIVE' : `Failed (${res.instagramStory?.error || 'error'})`}\n` +
        `- Sent to your WhatsApp for 1-tap Forward -> My Status!`,
    };
  }

  // 3. VIEW LIVE RATES
  if (lower === 'rates' || lower === 'prices') {
    const r = await loadLivePricingRates();
    const wp = resolveWallPanelRates(r);
    return {
      replyText:
        `Live SilaPrecast Rates:\n` +
        `- Flat Beams: KES ${r.beamFlatRate}/m | Blocks: KES ${r.blockFlatRate} | Margin: ${r.flatProfitMarginPercentage ?? r.profitMarginPercentage}%\n` +
        `- T-Beams: KES ${r.beamTbeamRate}/m | Blocks: KES ${r.blockTbeamRate} | Margin: ${r.tbeamProfitMarginPercentage ?? r.profitMarginPercentage}%\n` +
        `- Wall Panels: KES ${wp.ratePerMetre}/m (2.7m = KES ${wp.price27m}, 3.0m = KES ${wp.price30m}) | H-Columns: KES ${wp.hColumnRate.toLocaleString()} | C-Channels (2m): KES ${wp.cChannelRate.toLocaleString()}`,
    };
  }

  // 4. UPDATE LIVE RATE / MARGIN
  const setMatch = cmd.match(/^set\s+(flat|tbeam|flatblock|tbeamblock|wall|hcolumn|cchannel|flatmargin|tbeammargin|wallmargin)\s+(\d+(?:\.\d+)?)$/i);
  if (setMatch) {
    const fieldKeyMap: Record<string, { field: string; label: string; unit: string }> = {
      flat: { field: 'beamFlatRate', label: 'Flat Beam Rate', unit: 'KES/m' },
      tbeam: { field: 'beamTbeamRate', label: 'T-Beam Rate', unit: 'KES/m' },
      flatblock: { field: 'blockFlatRate', label: 'Flat Block Rate', unit: 'KES/pc' },
      tbeamblock: { field: 'blockTbeamRate', label: 'T-Beam Block Rate', unit: 'KES/pc' },
      wall: { field: 'wallPanelRate', label: 'Wall Panel Rate', unit: 'KES/m' },
      hcolumn: { field: 'hColumnRate', label: 'H-Column Rate (Perimeter)', unit: 'KES/pc' },
      cchannel: { field: 'cChannelRate', label: 'C-Channel Rate (House 2m)', unit: 'KES/pc' },
      flatmargin: { field: 'flatProfitMarginPercentage', label: 'Flat Beam Margin', unit: '%' },
      tbeammargin: { field: 'tbeamProfitMarginPercentage', label: 'T-Beam Margin', unit: '%' },
      wallmargin: { field: 'wallPanelProfitMarginPercentage', label: 'Wall Panel Margin', unit: '%' },
    };
    const meta = fieldKeyMap[setMatch[1].toLowerCase()];
    const val = Number(setMatch[2]);
    const db = getServerDb();
    await setDoc(
      doc(db, 'settings', 'pricing'),
      {
        [meta.field]: val,
        lastChangeSummary: `${meta.label}: ${val} ${meta.unit} (via WhatsApp Boss Mode)`,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return {
      replyText: `Updated ${meta.label} to ${val} ${meta.unit}. Website, PDF quotes, and WhatsApp AI are now synced.`,
    };
  }

  // 5. PAUSE / UNPAUSE AI ON A THREAD
  const pauseMatch = cmd.match(/^(pause|unpause|resume)\s+(\S+)$/i);
  if (pauseMatch) {
    const isPause = pauseMatch[1].toLowerCase() === 'pause';
    const targetPhone = normalizePhone(pauseMatch[2]);
    if (!targetPhone) return { replyText: `Invalid phone number: ${pauseMatch[2]}` };
    await upsertWhatsAppThread(targetPhone, { aiPaused: isPause });
    return {
      replyText: `AI ${isPause ? 'PAUSED' : 'RESUMED'} on chat ${targetPhone}.`,
    };
  }

  // 6. DIRECT REPLY TO A CLIENT: #admin reply 0722123456 Message text...
  const replyMatch = cmd.match(/^reply\s+(\S+)\s+([\s\S]+)$/i);
  if (replyMatch) {
    const targetPhone = normalizePhone(replyMatch[1]);
    const msgBody = replyMatch[2].trim();
    if (!targetPhone || !msgBody) {
      return { replyText: `Usage: #admin reply 0722123456 Your message here` };
    }
    const sendRes = await sendOutboundWhatsAppText(targetPhone, msgBody, settings.fromNumber);
    if (!sendRes.ok) {
      return { replyText: `Could not send to ${targetPhone}: ${sendRes.error}` };
    }
    const now = Date.now();
    await appendWhatsAppMessage(targetPhone, {
      externalId: sendRes.messageId,
      direction: 'outbound',
      sender: 'admin',
      text: msgBody,
      timestampMs: now,
      deliveryProvider: sendRes.provider,
    });
    await upsertWhatsAppThread(targetPhone, {
      lastMessageText: msgBody,
      lastMessageDirection: 'outbound',
      lastMessageAt: now,
      needsHumanReview: false,
      skipReason: null,
      unreadCount: 0,
    });
    return { replyText: `Sent to ${targetPhone}: "${msgBody}"` };
  }

  // 7. QUICK QUOTE PDF: #admin quote 150 flat [0722123456] [Juja]
  const quoteMatch = cmd.match(/^quote\s+(\d+(?:\.\d+)?)\s+(flat|tbeam|t-beam)(?:\s+(.*))?$/i);
  if (quoteMatch) {
    const areaSqm = Number(quoteMatch[1]);
    const beamType: 'flat' | 'tbeam' = quoteMatch[2].toLowerCase().startsWith('t') ? 'tbeam' : 'flat';
    const rest = (quoteMatch[3] || '').trim().split(/\s+/).filter(Boolean);
    let targetPhone = bossPhone;
    let location = '';
    if (rest.length > 0 && /^(?:\+?254|0[17]|KE\.)/i.test(rest[0])) {
      targetPhone = normalizePhone(rest[0]) || bossPhone;
      location = rest.slice(1).join(' ');
    } else {
      location = rest.join(' ');
    }

    const rates = await loadLivePricingRates();
    const saved = await createAndSaveWhatsAppQuote({
      phone: targetPhone,
      clientName: targetPhone === bossPhone ? 'SilaPrecast Client' : `+${targetPhone}`,
      location,
      beamType,
      areaSqm,
      rates,
      isSimulation: false,
      leadSource: 'whatsapp_boss_mode',
    });

    if (targetPhone !== bossPhone) {
      const clientMsg = `Here is the quote for ${saved.totalArea.toFixed(1)} m²${location ? ` in ${location}` : ''} (${beamType === 'tbeam' ? 'T-beams' : 'flat beams'}). Have a look and let us know if you'd like to proceed so we can schedule a technician site visit.`;
      const txtRes = await sendOutboundWhatsAppText(targetPhone, clientMsg, settings.fromNumber);
      const docRes = await sendOutboundWhatsAppDocument({
        toPhone: targetPhone,
        pdfUrl: saved.pdfUrl,
        filename: saved.pdfFilename,
        caption: `Here is your quote (${saved.invoiceNumber})`,
        fromNumberOverride: settings.fromNumber,
      });
      return {
        replyText: txtRes.ok && docRes.ok
          ? `Quote ${saved.invoiceNumber} (${saved.totalArea.toFixed(1)} m² ${beamType}, KES ${saved.grandTotal.toLocaleString('en-KE')}) sent directly to ${targetPhone}.`
          : `Quote ${saved.invoiceNumber} saved, but delivery to ${targetPhone} failed (${txtRes.error || docRes.error}). Sending PDF to you instead:`,
        ...(txtRes.ok && docRes.ok
          ? {}
          : { pdfAttachment: { pdfUrl: saved.pdfUrl, filename: saved.pdfFilename, caption: `Quote ${saved.invoiceNumber}` } }),
      };
    }

    return {
      replyText: `Generated ${beamType === 'tbeam' ? 'T-Beam' : 'Flat Beam'} quote ${saved.invoiceNumber} for ${saved.totalArea.toFixed(1)} m²${location ? ` (${location})` : ''}: KES ${saved.grandTotal.toLocaleString('en-KE')} (${saved.totalBeamsM.toFixed(1)}m beams, ${saved.totalBlocks} blocks).`,
      pdfAttachment: {
        pdfUrl: saved.pdfUrl,
        filename: saved.pdfFilename,
        caption: `Quote ${saved.invoiceNumber}`,
      },
    };
  }

  // 8. NATURAL LANGUAGE BOSS ASSISTANT VIA GROQ ($0/mo)
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  if (groqKey) {
    try {
      const [threads, rates] = await Promise.all([listWhatsAppThreads(20), loadLivePricingRates()]);
      const snapshot = threads
        .slice(0, 12)
        .map(
          (t) =>
            `- ${t.clientName} (${t.phone}, loc=${t.location || 'n/a'}, dir=${t.lastMessageDirection}, paused=${t.aiPaused}, quote=${t.latestQuote?.invoiceNumber || 'none'}): "${(t.lastMessageText || '').slice(0, 80)}"`
        )
        .join('\n');

      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          temperature: 0.2,
          max_tokens: 350,
          messages: [
            {
              role: 'system',
              content:
                `You are Simon Maina's private 24/7 SilaPrecast operations assistant on WhatsApp. Reply concisely in plain English (no markdown asterisks, max 4 short lines).\n` +
                `LIVE RATES: Flat=${rates.beamFlatRate}/m (margin ${rates.flatProfitMarginPercentage ?? 15}%), T-Beam=${rates.beamTbeamRate}/m (margin ${rates.tbeamProfitMarginPercentage ?? 0}%), WallPanels=${rates.wallPanelRate ?? 900}/m.\n` +
                `RECENT WHATSAPP THREADS:\n${snapshot}\n` +
                `If Simon asks for code edits or deployments, remind him to start with "#dev ..." so it routes to his Antigravity PC Agent.`,
            },
            { role: 'user', content: cmd },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = String(data?.choices?.[0]?.message?.content || '')
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .trim();
        if (text) return { replyText: text };
      }
    } catch {
      // fall through
    }
  }

  return {
    replyText: `Command not recognized. Send "#admin help" for available 24/7 commands, or start with "#dev ..." to send a coding task to your Antigravity PC Agent.`,
  };
}
