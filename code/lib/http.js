// Minimal HTTP helpers for Vercel-style handlers + the local test server adapter.
// Errors leave as {error:{code, message}} with customer-safe wording (foundation §8).
function send(res, status, obj) {
  const body = JSON.stringify(obj);
  if (typeof res.status === 'function') { res.status(status).json(obj); return; }
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(body);
}
// R11 fix (owner-nazar minor): business refusals written in the code (vendor
// tick missing, replacement already exists, QC gate, …) used to fall through
// to 500, so the owner only ever saw "Something went wrong" and never the
// helpful reason the code had already written. Known business codes now map
// to a 4xx status, which lets fail() show the real message. Truly unknown
// errors still stay a generic 500 (nothing internal leaks).
const STATUS_BY_CODE = {
  VALIDATION: 400, UNAVAILABLE: 400, OUT_OF_STOCK: 400,
  NOT_FOUND: 404, UNAUTHORIZED: 401, RATE_LIMITED: 429,
  VENDOR_CONFIRM_REQUIRED: 409, REPLACEMENT_EXISTS: 409,
  ALREADY_CONFIRMED: 409, NOT_CONFIRMED: 409, QC_GATE: 409,
};
// R13 fix: errors thrown with only e.status (404/403/401/429 in adminOps/auth)
// used to leave with the vague code 'ERROR'. Every error now carries a
// meaningful, consistent code — reverse of STATUS_BY_CODE where unambiguous.
const CODE_BY_STATUS = {
  400: 'VALIDATION', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN',
  404: 'NOT_FOUND', 409: 'CONFLICT', 429: 'RATE_LIMITED',
};
function fail(res, e) {
  const status = e.status || STATUS_BY_CODE[e.code] || 500;
  if (status >= 500) console.error(e);
  // R20 fix: a raw driver error carries e.code = SQLSTATE (e.g. '22P02'),
  // which used to leak into the response body on a 500. A 5xx always leaves
  // as SERVER_ERROR; internal codes never reach the caller.
  const code = status >= 500 ? 'SERVER_ERROR' : (e.code || CODE_BY_STATUS[status] || 'REQUEST_ERROR');
  send(res, status, { error: { code, message: status >= 500 ? 'Something went wrong. Please try again.' : e.message } });
}
function money(paise) { return { paise: Number(paise), display: 'Rs ' + (Number(paise) / 100).toLocaleString('en-IN') }; }
module.exports = { send, fail, money };
