// POST /api/v2/webhooks/payment — gateway webhook (gateway era only; no gateway exists
// until founder KYC — this endpoint is the verified structure, config-driven).
// Signature on RAW body -> inbox FIRST (receipt != processing) -> state-machine-checked
// processing; duplicates deduped by provider event ID; misfits recorded, never forced.
const wh = require('../../../lib/webhooks');
const orders = require('../../../lib/orders');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
  const raw = req.rawBody || JSON.stringify(req.body || {});
  const secret = process.env.PAYMENT_WEBHOOK_SECRET || '';
  const sig = (req.headers && (req.headers['x-webhook-signature'] || req.headers['X-Webhook-Signature'])) || '';
  const valid = secret ? wh.hmacValid(secret, raw, sig) : false;
  let payload = {}; try { payload = JSON.parse(raw); } catch (_) {}
  const eventId = payload.event_id || payload.id || ('pay-' + require('crypto').createHash('sha256').update(raw).digest('hex').slice(0, 24));
  const rec = await wh.ingest({ provider: 'payment', eventId, rawBody: raw, signatureValid: valid });
  if (rec.duplicate) { send(res, 200, { received: true, duplicate: true }); return; }
  if (!valid) { send(res, 200, { received: true, signature: 'rejected' }); return; }
  // Complete-edit fix (L-04): processing is awaited, not fire-and-forget —
  // a serverless instance can freeze right after responding and the event
  // would sit in 'received' forever. (The webhook-replay sweeper is the
  // backstop for anything that still slips through.)
  await wh.processPayment(rec.id, payload, orders.verifyPayment).catch(() => {});
  send(res, 200, { received: true });
  } catch (e) { fail(res, e); } // R16: DB-down must leave as clean 500 JSON, not FUNCTION_INVOCATION_FAILED
};
