// Transactional email — env-gated, inert until the founder connects a provider.
// Connect & Go: set RESEND_API_KEY + EMAIL_FROM in Vercel env (founder step,
// secure route only — never in code/chat) and order emails start flowing with
// no code change. Without the key every call is a safe no-op.
// Provider: Resend (free tier 3,000 emails/month, 100/day — resend.com/pricing,
// verified 2026-12-05). The founder may swap providers by changing only this file.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function configured() {
  return !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

async function sendEmail({ to, subject, text }) {
  if (!configured()) return { sent: false, reason: 'not_configured' };
  const addr = String(to || '').trim().toLowerCase();
  if (!EMAIL_RE.test(addr)) return { sent: false, reason: 'invalid_address' };
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + process.env.RESEND_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [addr], subject: String(subject || '').slice(0, 200), text: String(text || '').slice(0, 5000) }),
    });
    if (!r.ok) return { sent: false, reason: 'provider_' + r.status };
    return { sent: true };
  } catch (_) {
    return { sent: false, reason: 'network' };
  }
}

// Order confirmation email. Fire-and-forget from the order handler; never
// throws into the order flow. WhatsApp remains the primary channel.
async function orderConfirmationEmail({ to, orderNumber, totalRs }) {
  return sendEmail({
    to,
    subject: 'Your AANGAN order ' + orderNumber + ' is placed',
    text: [
      'Thank you for your order.',
      '',
      'Order number: ' + orderNumber,
      'Total: Rs ' + totalRs,
      '',
      'We will confirm payment details with you before dispatch — no online payment is taken on this site yet.',
      'You can track your order on the Track page with your order number and mobile number.',
      '',
      'AANGAN — Apna Aangan, Apni Mitti.',
      'Pot only — plant, soil, saucer and stand are not included.',
    ].join('\n'),
  });
}

module.exports = { configured, sendEmail, orderConfirmationEmail };
