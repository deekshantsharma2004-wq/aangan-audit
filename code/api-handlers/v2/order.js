// POST /api/v2/order — runs the full §7.1 transaction (reserve + caps + ROLLING-5 + ledgers).
const orders = require('../../lib/orders');
const customerAuth = require('../../lib/customerAuth');
const rateLimit = require('../../lib/rateLimit');
const emailLib = require('../../lib/email');
const { send, fail, money } = require('../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const b = req.body || {};
    // Complete-edit fix (S-01/N-06): order placement is rate-limited so a
    // script cannot flood the admin queue with fake pending orders.
    const rlIp = await rateLimit.hit('order_ip:' + (req.ip || 'unknown'), { max: 60, windowSec: 3600, lockSec: 3600 });
    const phoneKey = String(b.phone || '').replace(/\D/g, '').slice(-10);
    const rlPhone = phoneKey ? await rateLimit.hit('order_phone:' + phoneKey, { max: 10, windowSec: 3600, lockSec: 3600 }) : { allowed: true };
    if (!rlIp.allowed || !rlPhone.allowed) { rateLimit.tooMany(res, 3600, 'Bahut zyada order tries ho gayi hain. Thodi der baad phir try karein.'); return; }
    // Complete-edit fix (B-01): points/referral need a signed-in session for
    // the same customer — the session id travels into placeOrder, which
    // zeroes those offers for guests.
    const sessionCust = await customerAuth.optionalCustomer(req);
    const { order, applied, offerResult, duplicate, sessionBlocked } = await orders.placeOrder({ ...b, sessionCustomerId: sessionCust ? sessionCust.id : null });
    // R10 fix: a successfully placed order clears this phone's order-try
    // counter — only failed/invalid tries accumulate toward the lock, so a
    // real customer ordering several times in an hour is never locked out.
    // The per-IP counter still counts everything (anti-flood).
    if (phoneKey) await rateLimit.reset('order_phone:' + phoneKey);
    // Transactional email (env-gated, inert until RESEND_API_KEY is set):
    // fire-and-forget, only when an email address is known. Never blocks
    // or fails the order — WhatsApp stays the primary channel.
    try {
      const toEmail = (sessionCust && sessionCust.email) || (typeof b.email === 'string' ? b.email : '');
      if (toEmail && !duplicate) {
        emailLib.orderConfirmationEmail({
          to: toEmail,
          orderNumber: order.order_number,
          totalRs: Math.round(Number(order.total_paise || 0) / 100),
        }).catch(() => {});
      }
    } catch (_) {}
    const wa = process.env.WHATSAPP_NUMBER || '';
    send(res, 200, {
      order_number: order.order_number, duplicate: !!duplicate,
      status: { order: order.status_order, payment: order.status_payment, fulfilment: order.status_fulfilment },
      goods: money(order.goods_paise), shipping: money(order.shipping_paise),
      discount: money(order.discount_paise), total: money(order.total_paise),
      seedPackets: order.seed_packets,
      offers: applied ? {
        applied: { pointsRs: applied.points, couponRs: applied.coupon, referralRs: applied.referral },
        trimmed: offerResult.trimmed,
        note: offerResult.trimmed
          ? 'Offer limit for this period applied: part of your offers was used. The rest of your points stay in your balance.'
          : (sessionBlocked ? 'Mitti Points use karne ke liye pehle sign in karein — is order par points nahi lage.' : undefined),
      } : undefined,
      payment: 'Prepaid — pay after we confirm your order with you on call. We do not offer cash on delivery.',
      whatsappUrl: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(`Namaste AANGAN, my order number is ${order.order_number}. Total Rs ${Number(order.total_paise) / 100}. Please confirm so I can pay.`)}` : null,
    });
  } catch (e) { fail(res, e); }
};
