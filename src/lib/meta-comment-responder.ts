/**
 * @fileoverview Automated Facebook & Instagram Ad Comment Responder for SilaPrecast & EcoSlabs.
 *
 * - Scans comments on all active/recent Facebook Ads (dark posts via `effective_object_story_id`),
 *   organic Facebook Page posts, and Instagram posts.
 * - Also supports real-time instant replies via `/api/meta/webhook` (`feed` -> `comment`).
 * - Replies naturally in English or Kenyan Swahili/Sheng (matching the commenter),
 *   obeys all SilaPrecast facts (Ruiru-only yard behind Rubis, nationwide delivery,
 *   Flat Beams up to 6.0m, T-Beams zero formwork up to 4.2m single / doubled above 4.2m,
 *   Precast Wall Panels), keeps public comments zero-price, and drives leads straight to
 *   WhatsApp (+254 185 218 251) for an instant official PDF quote.
 * - Tracks every replied comment ID in Firestore (`sales_activities/fb_cmt_<id>`) so
 *   Sila AI NEVER double-replies to the same comment.
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import {
  getLiveMetaConfig,
  getMetaAccessToken,
  resolvePageAccessToken,
} from './meta-server';
import { normalizeAdAccountId } from './meta-config';

const GRAPH_BASE = 'https://graph.facebook.com/v22.0';

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAFGP49gapYCyHkJhyqKhQXKy8gxs_KLT0',
  authDomain: 'si-latech.firebaseapp.com',
  projectId: 'si-latech',
};

function getServerDb() {
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  return getFirestore(app);
}

const SPAM_REGEX =
  /\b(forex|crypto|bitcoin|usdt|binary\s*option|betting|aviator|odibets|sportpesa|sugar\s*mummy|witch\s*doctor|mganga|spell\s*caster|loan\s*approved|dm\s*for\s*profits|earn\s*\$|whatsapp\s*me\s*on\s*\+?(?!254185218251)\d{9,}|https?:\/\/(?!silaprecast\.co\.ke))/i;

const SWAHILI_HINT_REGEX =
  /\b(bei|ngapi|wapi|mko|mnaleta|mnauza|nataka|naomba|habari|sasa|niaje|mambo|karibu|kujenga|nyumba|ghorofa|stima|mbao|fundi|hapo|huku|pesa|shilingi|tuma|namba|kazi|sawa|asante|tafadhali|ndugu)\b/i;

export interface MetaCommentItem {
  platform: 'facebook' | 'instagram';
  commentId: string;
  postId: string;
  sourceLabel: string;
  authorId?: string;
  authorName?: string;
  message: string;
  createdTime?: string;
  existingReplyCount?: number;
}

export interface CommentReplyAction {
  platform: 'facebook' | 'instagram';
  commentId: string;
  sourceLabel: string;
  authorName: string;
  commentText: string;
  action: 'replied' | 'would_reply' | 'skipped_already_replied' | 'skipped_self' | 'skipped_spam' | 'error';
  replyText?: string;
  replyId?: string;
  error?: string;
}

export interface MetaCommentsScanResult {
  ok: boolean;
  dryRun: boolean;
  postsScanned: number;
  commentsInspected: number;
  repliedCount: number;
  skippedCount: number;
  permissionError?: string;
  actions: CommentReplyAction[];
}

function sanitizeDocId(raw: string): string {
  return `fb_cmt_${String(raw || '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120)}`;
}

async function hasAlreadyReplied(commentId: string): Promise<boolean> {
  try {
    const db = getServerDb();
    const snap = await getDoc(doc(db, 'sales_activities', sanitizeDocId(commentId)));
    return snap.exists();
  } catch {
    return false;
  }
}

async function markCommentHandled(args: {
  comment: MetaCommentItem;
  replyText?: string;
  replyId?: string;
  status: 'replied' | 'spam_ignored';
}): Promise<void> {
  try {
    const db = getServerDb();
    const now = Date.now();
    await setDoc(
      doc(db, 'sales_activities', sanitizeDocId(args.comment.commentId)),
      {
        channel: 'meta_comment_reply',
        platform: args.comment.platform,
        commentId: args.comment.commentId,
        postId: args.comment.postId,
        sourceLabel: args.comment.sourceLabel,
        authorId: args.comment.authorId || '',
        authorName: args.comment.authorName || '',
        commentText: args.comment.message.slice(0, 500),
        replyText: args.replyText || '',
        replyId: args.replyId || '',
        status: args.status,
        createdAtMs: now,
        updatedAtMs: now,
      },
      { merge: true }
    );
  } catch {
    // non-fatal
  }
}

/**
 * Generates a short, warm, conversion-focused public comment reply in English or Swahili
 * (zero public prices — drives the lead directly into WhatsApp +254 185 218 251).
 */
export async function composeAdCommentReply(comment: MetaCommentItem): Promise<string> {
  const firstName = (comment.authorName || '').trim().split(/\s+/)[0] || '';
  const greet = firstName && /^[A-Za-z]{2,18}$/.test(firstName) ? `Hi ${firstName}! ` : 'Hi! ';
  const msg = comment.message.trim();
  const isSwahili = SWAHILI_HINT_REGEX.test(msg);

  // Try Groq LLM first for natural context-aware replies
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  if (groqKey) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          reasoning_effort: 'low',
          temperature: 0.35,
          max_tokens: 180,
          messages: [
            {
              role: 'system',
              content:
                'You are the friendly social media assistant for SilaPrecast & EcoSlabs in Kenya. ' +
                'Write a short, warm PUBLIC reply (max 2 sentences, under 240 characters) to a comment on our Facebook/Instagram Ad.\n' +
                'STRICT BUSINESS FACTS:\n' +
                '- We have ONLY ONE factory yard: Ruiru, behind Rubis Petrol Station (NO other branches anywhere in Kenya), and we deliver nationwide across Kenya.\n' +
                '- Products: Prestressed Flat Beams (spans up to 6m, save up to 40%), Prestressed Inverted T-Beams (zero timber formwork, single up to 4.2m / doubled above 4.2m, save up to 30%), Hollow Pots/Blocks, and Precast Wall Panels.\n' +
                '- NEVER mention specific KES prices in public comments — instead invite them to tap the WhatsApp button or message +254 185 218 251 with their house plan or slab dimensions for a free instant PDF quote.\n' +
                '- Match the commenter language (natural Kenyan Swahili/English if they wrote in Swahili, clear English if English).\n' +
                '- Output ONLY the reply text, no quotes or hashtags.',
            },
            {
              role: 'user',
              content: `Ad/Post: ${comment.sourceLabel}\nCommenter: ${firstName || 'Customer'}\nComment: "${msg}"`,
            },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        let reply = String(data?.choices?.[0]?.message?.content || '')
          .replace(/^["']|["']$/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        // Safety guard: never leak KES prices or fake branches
        if (reply && reply.length >= 15 && !/\bkes\s*\d|ksh\s*\d|\d{3,}\s*\/m/i.test(reply)) {
          return reply.slice(0, 320);
        }
      }
    } catch {
      // fall through cleanly to deterministic reply
    }
  }

  // Deterministic high-converting fallback
  const lower = msg.toLowerCase();
  if (/where|location|wapi|mko\s*wapi|branch|office|yard/i.test(lower)) {
    return isSwahili
      ? `${greet}Factory yard yetu iko Ruiru, nyuma ya Rubis Petrol Station, na tunasafirisha Kenya nzima. Tutumie plan au vipimo vyako WhatsApp +254 185 218 251 upate quotation ya bure!`
      : `${greet}Our factory yard is in Ruiru, behind Rubis Petrol Station, and we deliver nationwide across Kenya. Tap WhatsApp or message +254 185 218 251 with your plan or slab size for a free instant quote!`;
  }
  if (/deliver|transport|meru|embu|makueni|wote|nanyuki|isiolo|murang|nakuru|kisumu|mombasa|eldoret|machakos|nyeri/i.test(lower)) {
    return isSwahili
      ? `${greet}Ndiyo, tunatengeneza Ruiru na kusafirisha Kenya nzima hadi site yako! Tutumie plan au vipimo vyako WhatsApp +254 185 218 251 upate quote ya haraka.`
      : `${greet}Yes, we manufacture at our Ruiru yard and deliver straight to your site nationwide across Kenya! Send your plan or slab dimensions on WhatsApp +254 185 218 251 for a free instant PDF quote.`;
  }
  if (/wall\s*panel|fence|perimeter/i.test(lower)) {
    return isSwahili
      ? `${greet}Tuko na Precast Wall Panels za nyumba na perimeter wall/fence. Tutumie vipimo vyako WhatsApp +254 185 218 251 upate quotation ya bure!`
      : `${greet}We supply Precast Wall Panels for both house walling and perimeter fences from our Ruiru yard. Message us your wall length or plot size on WhatsApp +254 185 218 251 for a free instant quote!`;
  }
  if (/price|cost|how\s*much|bei|ngapi|quote|quotation|interested|info|details|number|contact/i.test(lower)) {
    return isSwahili
      ? `${greet}Asante kwa kuwasiliana na SilaPrecast & EcoSlabs! Bonyeza button ya WhatsApp au tutumie vipimo/plan yako kwa +254 185 218 251 upate PDF quote ya bure papo hapo.`
      : `${greet}Thanks for reaching out to SilaPrecast & EcoSlabs! Tap the WhatsApp button or send your house plan/slab size to +254 185 218 251 for a free instant PDF quote (Factory Yard: Ruiru, nationwide delivery).`;
  }
  return isSwahili
    ? `${greet}Asante sana! Kwa maelezo zaidi au quotation ya bure ya Flat Beams na T-Beams, tutumie ujumbe WhatsApp +254 185 218 251.`
    : `${greet}Thank you for your interest in SilaPrecast & EcoSlabs! Message us on WhatsApp +254 185 218 251 with your plan or slab dimensions for a free instant PDF quote.`;
}

async function postFacebookCommentReply(
  commentId: string,
  message: string,
  pageToken: string
): Promise<{ ok: boolean; replyId?: string; error?: string }> {
  const body = new URLSearchParams({
    message,
    access_token: pageToken,
  });
  const res = await fetch(`${GRAPH_BASE}/${encodeURIComponent(commentId)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.error || !data?.id) {
    return {
      ok: false,
      error: data?.error?.message || `FB reply HTTP ${res.status}`,
    };
  }
  return { ok: true, replyId: String(data.id) };
}

async function postInstagramCommentReply(
  commentId: string,
  message: string,
  accessToken: string
): Promise<{ ok: boolean; replyId?: string; error?: string }> {
  const body = new URLSearchParams({
    message,
    access_token: accessToken,
  });
  const res = await fetch(`${GRAPH_BASE}/${encodeURIComponent(commentId)}/replies`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.error || !data?.id) {
    return {
      ok: false,
      error: data?.error?.message || `IG reply HTTP ${res.status}`,
    };
  }
  return { ok: true, replyId: String(data.id) };
}

/**
 * Handles a single real-time Facebook Page comment pushed by `/api/meta/webhook`.
 */
export async function handleRealtimeFacebookComment(args: {
  commentId: string;
  postId: string;
  authorId?: string;
  authorName?: string;
  message: string;
}): Promise<CommentReplyAction> {
  const token = getMetaAccessToken();
  const config = await getLiveMetaConfig();
  const comment: MetaCommentItem = {
    platform: 'facebook',
    commentId: args.commentId,
    postId: args.postId,
    sourceLabel: 'Facebook Page / Ad Post',
    authorId: args.authorId,
    authorName: args.authorName,
    message: args.message,
  };

  if (!token) {
    return {
      platform: 'facebook',
      commentId: args.commentId,
      sourceLabel: comment.sourceLabel,
      authorName: args.authorName || '',
      commentText: args.message,
      action: 'error',
      error: 'Missing META_ACCESS_TOKEN',
    };
  }
  if (args.authorId && args.authorId === config.pageId) {
    return {
      platform: 'facebook',
      commentId: args.commentId,
      sourceLabel: comment.sourceLabel,
      authorName: args.authorName || '',
      commentText: args.message,
      action: 'skipped_self',
    };
  }
  if (SPAM_REGEX.test(args.message)) {
    await markCommentHandled({ comment, status: 'spam_ignored' });
    return {
      platform: 'facebook',
      commentId: args.commentId,
      sourceLabel: comment.sourceLabel,
      authorName: args.authorName || '',
      commentText: args.message,
      action: 'skipped_spam',
    };
  }
  if (await hasAlreadyReplied(args.commentId)) {
    return {
      platform: 'facebook',
      commentId: args.commentId,
      sourceLabel: comment.sourceLabel,
      authorName: args.authorName || '',
      commentText: args.message,
      action: 'skipped_already_replied',
    };
  }

  const { pageToken } = await resolvePageAccessToken(config.pageId, token);
  const replyText = await composeAdCommentReply(comment);
  const postRes = await postFacebookCommentReply(args.commentId, replyText, pageToken);
  if (!postRes.ok) {
    return {
      platform: 'facebook',
      commentId: args.commentId,
      sourceLabel: comment.sourceLabel,
      authorName: args.authorName || '',
      commentText: args.message,
      action: 'error',
      replyText,
      error: postRes.error,
    };
  }

  await markCommentHandled({
    comment,
    replyText,
    replyId: postRes.replyId,
    status: 'replied',
  });

  return {
    platform: 'facebook',
    commentId: args.commentId,
    sourceLabel: comment.sourceLabel,
    authorName: args.authorName || '',
    commentText: args.message,
    action: 'replied',
    replyText,
    replyId: postRes.replyId,
  };
}

/**
 * Scans all active/recent Facebook Ads, recent Page posts, and recent Instagram posts,
 * replying cleanly to every unanswered customer comment (never double-replies).
 */
export async function scanAndReplyMetaComments(options?: {
  dryRun?: boolean;
  maxReplies?: number;
}): Promise<MetaCommentsScanResult> {
  const dryRun = Boolean(options?.dryRun);
  const maxReplies = options?.maxReplies ?? 15;
  const token = getMetaAccessToken();
  if (!token) {
    return {
      ok: false,
      dryRun,
      postsScanned: 0,
      commentsInspected: 0,
      repliedCount: 0,
      skippedCount: 0,
      permissionError: 'META_ACCESS_TOKEN is not configured.',
      actions: [],
    };
  }

  const config = await getLiveMetaConfig();
  const { pageToken, igId } = await resolvePageAccessToken(config.pageId, token);
  const actId = normalizeAdAccountId(config.adAccountId);

  // 1. Collect unique Facebook post / ad story IDs (Active & recent Ads + Page posts)
  const fbStories = new Map<string, string>();
  try {
    const adsUrl = `${GRAPH_BASE}/${actId}/ads?fields=id,name,effective_status,creative{effective_object_story_id}&limit=15&access_token=${encodeURIComponent(token)}`;
    const adsRes = await fetch(adsUrl);
    const adsData = await adsRes.json().catch(() => ({}));
    for (const ad of adsData?.data || []) {
      const sid = String(ad?.creative?.effective_object_story_id || '').trim();
      if (sid && !fbStories.has(sid)) {
        fbStories.set(sid, `FB Ad: ${ad.name || ad.id}`);
      }
    }
  } catch {
    // non-fatal
  }

  try {
    const postsUrl = `${GRAPH_BASE}/${config.pageId}/published_posts?fields=id,message&limit=8&access_token=${encodeURIComponent(pageToken)}`;
    const postsRes = await fetch(postsUrl);
    const postsData = await postsRes.json().catch(() => ({}));
    for (const p of postsData?.data || []) {
      const pid = String(p?.id || '').trim();
      if (pid && !fbStories.has(pid)) {
        fbStories.set(pid, `FB Page Post: ${String(p.message || pid).slice(0, 40)}`);
      }
    }
  } catch {
    // non-fatal
  }

  const actions: CommentReplyAction[] = [];
  let commentsInspected = 0;
  let repliedCount = 0;
  let skippedCount = 0;
  let permissionError: string | undefined;
  let postsScanned = 0;

  // 2. Scan comments on each Facebook Ad / Post
  for (const [storyId, label] of fbStories.entries()) {
    postsScanned++;
    const cUrl = `${GRAPH_BASE}/${encodeURIComponent(storyId)}/comments?fields=id,from,message,created_time,comments.limit(10){id,from}&filter=toplevel&order=reverse_chronological&limit=25&access_token=${encodeURIComponent(pageToken)}`;
    const cRes = await fetch(cUrl);
    const cData = await cRes.json().catch(() => ({}));

    if (!cRes.ok || cData?.error) {
      const errMsg = String(cData?.error?.message || `HTTP ${cRes.status}`);
      if (/Missing Permissions|#200|pages_read_user_content|pages_manage_engagement/i.test(errMsg)) {
        permissionError = errMsg;
        break;
      }
      continue;
    }

    for (const raw of cData?.data || []) {
      const commentId = String(raw?.id || '').trim();
      const message = String(raw?.message || '').trim();
      if (!commentId || !message) continue;
      commentsInspected++;

      const authorId = String(raw?.from?.id || '');
      const authorName = String(raw?.from?.name || 'Customer');

      if (authorId && authorId === config.pageId) {
        skippedCount++;
        continue;
      }

      // Check if Page already replied directly on Facebook
      const childReplies: any[] = Array.isArray(raw?.comments?.data) ? raw.comments.data : [];
      const pageAlreadyRepliedOnFb = childReplies.some(
        (r) => String(r?.from?.id || '') === config.pageId
      );
      if (pageAlreadyRepliedOnFb || (await hasAlreadyReplied(commentId))) {
        skippedCount++;
        actions.push({
          platform: 'facebook',
          commentId,
          sourceLabel: label,
          authorName,
          commentText: message,
          action: 'skipped_already_replied',
        });
        continue;
      }

      const item: MetaCommentItem = {
        platform: 'facebook',
        commentId,
        postId: storyId,
        sourceLabel: label,
        authorId,
        authorName,
        message,
        createdTime: raw?.created_time,
      };

      if (SPAM_REGEX.test(message)) {
        skippedCount++;
        if (!dryRun) await markCommentHandled({ comment: item, status: 'spam_ignored' });
        actions.push({
          platform: 'facebook',
          commentId,
          sourceLabel: label,
          authorName,
          commentText: message,
          action: 'skipped_spam',
        });
        continue;
      }

      if (repliedCount >= maxReplies) break;

      const replyText = await composeAdCommentReply(item);
      if (dryRun) {
        repliedCount++;
        actions.push({
          platform: 'facebook',
          commentId,
          sourceLabel: label,
          authorName,
          commentText: message,
          action: 'would_reply',
          replyText,
        });
        continue;
      }

      const pubRes = await postFacebookCommentReply(commentId, replyText, pageToken);
      if (pubRes.ok) {
        repliedCount++;
        await markCommentHandled({
          comment: item,
          replyText,
          replyId: pubRes.replyId,
          status: 'replied',
        });
        actions.push({
          platform: 'facebook',
          commentId,
          sourceLabel: label,
          authorName,
          commentText: message,
          action: 'replied',
          replyText,
          replyId: pubRes.replyId,
        });
      } else {
        actions.push({
          platform: 'facebook',
          commentId,
          sourceLabel: label,
          authorName,
          commentText: message,
          action: 'error',
          replyText,
          error: pubRes.error,
        });
      }
    }
  }

  // 3. Scan Instagram comments if Instagram Business Account & permission are active
  const instagramAccountId = igId || config.instagramAccountId;
  if (instagramAccountId && !permissionError && repliedCount < maxReplies) {
    try {
      const igMediaRes = await fetch(
        `${GRAPH_BASE}/${instagramAccountId}/media?fields=id,caption&limit=8&access_token=${encodeURIComponent(token)}`
      );
      const igMediaData = await igMediaRes.json().catch(() => ({}));
      for (const m of igMediaData?.data || []) {
        if (repliedCount >= maxReplies) break;
        const mid = String(m?.id || '');
        if (!mid) continue;
        postsScanned++;
        const igCRes = await fetch(
          `${GRAPH_BASE}/${mid}/comments?fields=id,text,username,timestamp,replies{id,username}&limit=15&access_token=${encodeURIComponent(token)}`
        );
        const igCData = await igCRes.json().catch(() => ({}));
        if (!igCRes.ok || igCData?.error) break;

        for (const raw of igCData?.data || []) {
          const cid = String(raw?.id || '');
          const text = String(raw?.text || '').trim();
          const uname = String(raw?.username || '');
          if (!cid || !text) continue;
          commentsInspected++;
          if (/^silaprecast$/i.test(uname)) {
            skippedCount++;
            continue;
          }
          const igReplies: any[] = Array.isArray(raw?.replies?.data) ? raw.replies.data : [];
          if (
            igReplies.some((r) => /^silaprecast$/i.test(String(r?.username || ''))) ||
            (await hasAlreadyReplied(cid))
          ) {
            skippedCount++;
            continue;
          }
          const item: MetaCommentItem = {
            platform: 'instagram',
            commentId: cid,
            postId: mid,
            sourceLabel: `IG Post: ${String(m.caption || mid).slice(0, 40)}`,
            authorName: uname,
            message: text,
            createdTime: raw?.timestamp,
          };
          if (SPAM_REGEX.test(text)) {
            skippedCount++;
            if (!dryRun) await markCommentHandled({ comment: item, status: 'spam_ignored' });
            continue;
          }
          if (repliedCount >= maxReplies) break;
          const replyText = await composeAdCommentReply(item);
          if (dryRun) {
            repliedCount++;
            actions.push({
              platform: 'instagram',
              commentId: cid,
              sourceLabel: item.sourceLabel,
              authorName: uname,
              commentText: text,
              action: 'would_reply',
              replyText,
            });
            continue;
          }
          const igPub = await postInstagramCommentReply(cid, replyText, token);
          if (igPub.ok) {
            repliedCount++;
            await markCommentHandled({
              comment: item,
              replyText,
              replyId: igPub.replyId,
              status: 'replied',
            });
            actions.push({
              platform: 'instagram',
              commentId: cid,
              sourceLabel: item.sourceLabel,
              authorName: uname,
              commentText: text,
              action: 'replied',
              replyText,
              replyId: igPub.replyId,
            });
          }
        }
      }
    } catch {
      // non-fatal if IG comments scope not granted yet
    }
  }

  return {
    ok: !permissionError,
    dryRun,
    postsScanned,
    commentsInspected,
    repliedCount,
    skippedCount,
    permissionError,
    actions,
  };
}
