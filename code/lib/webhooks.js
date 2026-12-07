// Webhook ingestion — structure only, config-driven, NO real credentials in Phase 1.
// Rules (foundation §8.3): raw body preserved verbatim; signature verified against the
// RAW body with the provider secret from env; the event is written to webhook_inbox
// FIRST (receipt is a separate fact from processing); UNIQUE(provider, event_id) is
// the dedupe wall; an event that doesn't fit the current state machine is recorded
// and flagged, never forced; an inbound message NEVER executes a sensitive action.
const crypto = require('crypto');
const { query, withTx } = require('./db');

function hmacValid(secret, rawBody, signatureHex) {
  if (!secret || !signatureHex) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(signatureHex).replace(/^sha256=/, ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function ingest({ provider, eventId, rawBody, signatureValid }) {
  try {
    const r = await query(
      'INSERT INTO webhook_inbox (provider, event_id, raw_body, signature_valid, processing_status) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [provider, eventId, rawBody, signatureValid, signatureValid ? 'received' : 'rejected_bad_signature']);
    return { id: r.rows[0].id, duplicate: false, signatureValid };
  } catch (e) {
    if (e.code === '23505') { // unique (provider, event_id)
      await query("UPDATE webhook_inbox SET processing_status = CASE WHEN processing_status = 'received' THEN 'duplicate' ELSE processing_status END WHERE provider = $1 AND event_id = $2", [provider, eventId]);
      return { duplicate: true, signatureValid };
    }
    throw e;
  }
}

async function markProcessed(id, status, note) {
  await query('UPDATE webhook_inbox SET processing_status = $2, processed_at = now(), processing_note = $3 WHERE id = $1', [id, status, note || null]);
}

// Meta WhatsApp: event id from the first message/status object; processing records the
// delivery status or files an inbound message as a support artefact — never an action.
function metaEventId(payload) {
  try {
    const v = payload.entry[0].changes[0].value;
    if (v.messages && v.messages[0]) return v.messages[0].id;
    if (v.statuses && v.statuses[0]) return v.statuses[0].id + ':' + v.statuses[0].status;
  } catch (_) {}
  return 'meta-' + crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 24);
}
async function processMeta(id, payload) {
  try {
    const v = payload.entry[0].changes[0].value;
    if (v.statuses && v.statuses[0]) {
      const s = v.statuses[0];
      await query('UPDATE message_jobs SET status = $2 WHERE provider_msg_id = $1', [s.id, s.status === 'read' ? 'read' : s.status === 'delivered' ? 'delivered' : 'sent']);
      await markProcessed(id, 'processed', 'delivery status ' + s.status);
    } else if (v.messages && v.messages[0]) {
      await markProcessed(id, 'processed', 'inbound message recorded; no action executed (Admin-auth required for actions)');
    } else await markProcessed(id, 'processed', 'unrecognised meta event shape recorded');
  } catch (e) { await markProcessed(id, 'failed', String(e.message || e)); }
}

// Payment gateway (era starts only after founder KYC): payment.captured may verify a
// payment ONLY when signature is valid, the order exists, the amount matches, and the
// payment axis is in a state that accepts it. Anything else is recorded + flagged.
async function processPayment(id, payload, verifyPaymentFn) {
  try {
    const ev = payload.event || payload.type;
    const orderNumber = payload.payload && payload.payload.payment && payload.payload.payment.entity
      ? (payload.payload.payment.entity.notes && payload.payload.payment.entity.notes.order_number) : payload.order_number;
    const amount = payload.amount_paise || (payload.payload && payload.payload.payment && payload.payload.payment.entity.amount);
    // Complete-edit fix (B-09): ONLY a captured payment may verify an order.
    // 'payment.authorized' means the money is merely held, not received; and
    // a payload without an amount must never verify anything.
    if (ev !== 'payment.captured') { await markProcessed(id, 'processed', 'event recorded (not a capture): ' + ev); return; }
    const r = await query('SELECT * FROM orders WHERE order_number = $1', [orderNumber || '']);
    const o = r.rows[0];
    if (!o) { await markProcessed(id, 'failed', 'order not found — recorded, not forced'); return; }
    if (amount == null) { await markProcessed(id, 'failed', 'amount missing — recorded, not forced'); return; }
    if (Number(amount) !== Number(o.total_paise)) { await markProcessed(id, 'failed', 'amount mismatch — recorded, not forced'); return; }
    if (!['pending', 'verification_pending'].includes(o.status_payment)) { await markProcessed(id, 'failed', 'payment axis state ' + o.status_payment + ' does not accept capture — recorded, not forced'); return; }
    await verifyPaymentFn(o.id, 'webhook:payment', { providerTxnRef: payload.payment_id || payload.id || null });
    await markProcessed(id, 'processed', 'payment verified via signed webhook');
  } catch (e) { await markProcessed(id, 'failed', String(e.message || e)); }
}

module.exports = { hmacValid, ingest, markProcessed, metaEventId, processMeta, processPayment };
