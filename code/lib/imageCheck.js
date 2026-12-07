// R17 fix (BugHunter hunt-file-upload, MINOR): upload validation beyond the
// magic-byte head check. Before, a PNG magic header with a script appended
// after the image data was accepted (a "polyglot"). It was served as
// image/png + nosniff so it never executed, but the door is now shut:
//   1. the claimed MIME type must match the actual magic bytes,
//   2. the file must END where its format says it ends (PNG IEND / JPEG EOI
//      / WebP RIFF size) — nothing but zero/whitespace padding may follow,
//   3. script markers anywhere in the bytes are rejected outright.
// Used by both upload paths (admin uploads + product photo add).

const SCRIPT_MARKERS = ['<script', '<?php', '<html', '<!doctype', '<svg', 'javascript:', 'onerror=', 'onload='];

function detectType(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return 'png';
  if (buf[0] === 0xFF && buf[1] === 0xD8) return 'jpeg';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

// True when every byte from `from` to the end is NUL or whitespace padding.
function onlyPadding(buf, from) {
  for (let i = from; i < buf.length; i++) {
    const b = buf[i];
    if (b !== 0x00 && b !== 0x20 && b !== 0x09 && b !== 0x0A && b !== 0x0D) return false;
  }
  return true;
}

function endsCleanly(buf, type) {
  if (type === 'png') {
    // PNG ends with the 12-byte IEND chunk: length(4)=0 + "IEND" + CRC(4).
    const iend = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82]);
    const at = buf.lastIndexOf(iend);
    if (at < 0) return false;
    return onlyPadding(buf, at + iend.length);
  }
  if (type === 'jpeg') {
    // JPEG ends with the EOI marker FF D9.
    let at = -1;
    for (let i = buf.length - 2; i >= 0; i--) { if (buf[i] === 0xFF && buf[i + 1] === 0xD9) { at = i; break; } }
    if (at < 0) return false;
    return onlyPadding(buf, at + 2);
  }
  if (type === 'webp') {
    // RIFF size (little-endian at bytes 4..7) = file size - 8; one padding
    // byte is allowed when the chunk size is odd.
    const riffSize = buf.readUInt32LE(4);
    const expected = riffSize + 8;
    return buf.length === expected || buf.length === expected + 1;
  }
  return false;
}

// dataUrl like "data:image/png;base64,...." -> { ok, type } — ok only when
// the bytes are a real, cleanly-ending image of the CLAIMED type with no
// script markers anywhere inside.
function checkImageDataUrl(dataUrl) {
  const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(String(dataUrl || ''));
  if (!m) return { ok: false };
  let buf;
  try { buf = Buffer.from(m[2], 'base64'); } catch (_) { return { ok: false }; }
  if (!buf || buf.length < 12) return { ok: false };
  const type = detectType(buf);
  if (!type || type !== m[1]) return { ok: false };
  if (!endsCleanly(buf, type)) return { ok: false };
  const text = buf.toString('latin1').toLowerCase();
  for (const marker of SCRIPT_MARKERS) if (text.includes(marker)) return { ok: false };
  return { ok: true, type };
}

module.exports = { checkImageDataUrl, detectType };
