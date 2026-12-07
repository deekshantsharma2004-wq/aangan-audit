// /api/v2/webhooks/whatsapp — Meta WhatsApp Cloud API webhook (structure only).
// GET: verification challenge. POST: signature on RAW body -> inbox FIRST -> process async.
// Inbound messages NEVER execute sensitive actions (foundation §8.3).
const wh = require('../../../lib/webhooks');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    const q = req.query || {};
    if (q['hub.mode'] === 'subscribe' && q['hub.verify_token'] && q['hub.verify_token'] === process.env.WA_VERIFY_TOKEN) {
      if (typeof res.status === 'function') { res.status(200).send(String(q['hub.challenge'])); } else { res.writeHead(200); res.end(String(q['hub.challenge'])); }
    } else send(res, 403, { error: { code: 'VERIFY', message: 'Verification failed.' } });
    return;
  }
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
  const raw = req.rawBody || JSON.stringify(req.body || {});
  const secret = process.env.WHATSAPP_APP_SECRET || '';
  const sig = (req.headers && (req.headers['x-hub-signature-256'] || req.headers['X-Hub-Signature-256'])) || '';
  const valid = secret ? wh.hmacValid(secret, raw, sig) : false; // no secret configured -> never "valid"
  let payload = {}; try { payload = JSON.parse(raw); } catch (_) {}
  const eventId = wh.metaEventId(payload);
  const rec = await wh.ingest({ provider: 'meta', eventId, rawBody: raw, signatureValid: valid });
  if (rec.duplicate) { send(res, 200, { received: true, duplicate: true }); return; }
  if (!valid) { send(res, 200, { received: true, signature: 'rejected' }); return; } // stored as rejected_bad_signature
  // Complete-edit fix (L-04): await processing (see payment webhook note).
  await wh.processMeta(rec.id, payload).catch(() => {});
  send(res, 200, { received: true });
  } catch (e) { fail(res, e); } // R16: DB-down must leave as clean 500 JSON, not FUNCTION_INVOCATION_FAILED
};
