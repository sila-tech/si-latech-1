/**
 * @fileoverview Local Antigravity WhatsApp Bridge (run on Simon's Windows PC).
 *
 * Polls `https://silaprecast.co.ke/api/agent-commands?status=pending` every 30 seconds.
 * When Simon texts `#dev <task>` from his authorized WhatsApp number, this bridge
 * spawns a local Antigravity conversation (via ConversationService/CreateConversation)
 * with instructions to solve the task and POST the reply straight back to Simon's WhatsApp!
 *
 * Run inside an Antigravity terminal (where ANTIGRAVITY_LS_ADDRESS & ANTIGRAVITY_CSRF_TOKEN are set):
 *   npx tsx scripts/antigravity-whatsapp-bridge.ts
 */

const BASE_URL = process.env.SILAPRECAST_URL || 'https://silaprecast.co.ke';
const ADMIN_AUTH = process.env.SILAPRECAST_ADMIN_AUTH || 'U2lsYTQ5Mjc=';
const POLL_MS = Number(process.env.BRIDGE_POLL_MS || 30000);

async function pollOnce() {
  try {
    const res = await fetch(`${BASE_URL}/api/agent-commands?status=pending`, {
      headers: { 'x-admin-auth': ADMIN_AUTH },
    });
    if (!res.ok) return;
    const data = await res.json();
    const commands = Array.isArray(data?.commands) ? data.commands : [];
    if (commands.length === 0) return;

    const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
    const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
    const projectId = process.env.ANTIGRAVITY_PROJECT_ID;

    for (const item of commands) {
      console.log(`[Bridge] Picked up #dev command ${item.id}: "${item.command}"`);

      // Mark as running so it won't be picked up twice
      await fetch(`${BASE_URL}/api/agent-commands`, {
        method: 'POST',
        headers: { 'x-admin-auth': ADMIN_AUTH, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, status: 'running' }),
      });

      if (!lsAddr || !csrf) {
        console.warn('[Bridge] ANTIGRAVITY_LS_ADDRESS / ANTIGRAVITY_CSRF_TOKEN not set in this shell.');
        continue;
      }

      const promptText =
        `Simon sent you this remote WhatsApp #dev request (command ID: ${item.id}):\n\n` +
        `"${item.command}"\n\n` +
        `Please complete this task in workspace "c:\\Users\\Admin\\Downloads\\si-latech 1". ` +
        `When finished, send a concise plain-English WhatsApp reply back to Simon by running:\n` +
        `POST ${BASE_URL}/api/agent-commands with header "x-admin-auth: ${ADMIN_AUTH}" and JSON body ` +
        `{"id": "${item.id}", "status": "done", "replyText": "<your concise summary for Simon>"}.`;

      const createBody: Record<string, any> = {
        title: `WhatsApp #dev: ${String(item.command || '').slice(0, 40)}`,
        tags: ['whatsapp-dev'],
        prompt: [{ text: promptText }],
      };
      if (projectId) createBody.projectId = projectId;

      const agRes = await fetch(`http://${lsAddr}/product.v1.ConversationService/CreateConversation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-antigravity-csrf-token': csrf,
        },
        body: JSON.stringify(createBody),
      });
      console.log(`[Bridge] Spawned Antigravity conversation -> HTTP ${agRes.status}`);
    }
  } catch (err: any) {
    console.error('[Bridge] Poll error:', err?.message || err);
  }
}

console.log(`[SilaPrecast Antigravity WhatsApp Bridge] Watching ${BASE_URL} every ${POLL_MS / 1000}s...`);
pollOnce();
setInterval(pollOnce, POLL_MS);
