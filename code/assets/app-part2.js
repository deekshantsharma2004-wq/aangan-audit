// Aangan app part 2 of 2 — loaded right after app.js (same global scope).
// Split 2026-12-02 only so each file stays under the deploy route's per-file size limit; logic unchanged.
function getLang() {
  // Founder order 2026-12-02: the site stays in English — the language
  // toggle is removed. Hindi data (DB fields + I18N below) is KEPT, not
  // deleted; the site simply always renders in English now.
  return 'en';
}
function setLang(l) {
  // Complete-edit fix (C5): keep whatever the customer typed at checkout —
  // switching language reloads the page, but the form comes back filled.
  try {
    const draft = {};
    for (const id of ['nm', 'ph', 'pin', 'ad', 'pts', 'refcode', 'coupon']) { const el = document.getElementById(id); if (el) draft[id] = el.value; }
    const f = document.querySelector('input[name="f"]:checked'); if (f) draft.f = f.value;
    if (Object.keys(draft).length) sessionStorage.setItem('aangan_checkout_draft', JSON.stringify(draft));
  } catch (_) {}
  localStorage.setItem('aangan_lang', l); location.reload();
}
const LANG = getLang();
const t = (k) => (I18N[LANG] && I18N[LANG][k]) || I18N.en[k] || k;
const tSpace = (slug) => (I18N[LANG].spaces && I18N[LANG].spaces[slug]) || I18N.en.spaces[slug] || slug;
// Product fields: Hindi variants when the language is Hindi, English otherwise.
const pField = (p, enKey, hiKey) => (LANG === 'hi' && p[hiKey]) ? p[hiKey] : (p[enKey] || '');
const pName = (p) => pField(p, 'name', 'nameHi');
const pColour = (p) => pField(p, 'colour', 'colourHi');
const pIncluded = (p) => pField(p, 'included', 'includedHi');
const pNotIncluded = (p) => pField(p, 'notIncluded', 'notIncludedHi') || (LANG === 'hi' ? 'पौधा, मिट्टी, तश्तरी, स्टैंड और ट्रे शामिल नहीं हैं — तस्वीरों में दिखने वाली हरी या लकड़ी की चीज़ें केवल सजावट हैं।' : NOT_INCLUDED_FALLBACK);
const pUseLine = (p) => pField(p, 'useLine', 'useLineHi');
const pCategory = (p) => pField(p, 'category', 'categoryHi');
const imgLabel = (label) => (I18N[LANG].imageLabel && I18N[LANG].imageLabel[label]) || label || '';
const statusName = (s) => (I18N[LANG].statusNames && I18N[LANG].statusNames[s]) || s;
const statusHelp = (s) => (I18N[LANG].statusHelp && I18N[LANG].statusHelp[s]) || '';

// ---------- Motion helpers (amicro.dev / reactbits.dev techniques, vanilla) ----------
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// SplitText technique: split a headline into words that rise + unblur with stagger.
function splitText(el) {
  if (!el || reducedMotion()) return;
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map((w, i) => `<span class="split-word" style="transition-delay:${i * 45}ms">${esc(w)}</span>`).join(' ');
  requestAnimationFrame(() => el.classList.add('split-in'));
}
// BlurText + ScrollReveal: one IntersectionObserver drives .blur-in and .reveal.
function initReveal(root = document) {
  const els = root.querySelectorAll('.blur-in:not(.in), .reveal:not(.in)');
  if (reducedMotion() || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en, i) => {
      if (en.isIntersecting) {
        const el = en.target;
        el.style.transitionDelay = ((Array.from(el.parentElement.children).indexOf(el) % 6) * 60) + 'ms';
        el.classList.add('in'); io.unobserve(el);
      }
    });
  }, { threshold: 0.12 });
  els.forEach(e => io.observe(e));
  // Safety-net: nothing may stay invisible if the observer misses an element.
  setTimeout(() => { root.querySelectorAll('.blur-in:not(.in), .reveal:not(.in)').forEach(e => e.classList.add('in')); }, 2500);
}
// Toast (namethatui pattern).
function toast(msg) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg; el.classList.add('show');
  clearTimeout(el._h); el._h = setTimeout(() => el.classList.remove('show'), 1800);
}
// Pulse-dots loader (amicro.dev pattern) + skeleton shimmer for grids.
const pulseDots = () => `<div class="pulse-dots" role="status" aria-label="Loading"><span></span><span></span><span></span></div>`;
const skeletonGrid = (n = 8) => `<div class="skel-grid" aria-hidden="true">${Array.from({ length: n }, () =>
  `<div class="skel"><div class="ph shimmer"></div><div class="bd"><div class="line shimmer"></div><div class="line short shimmer"></div><div class="line shimmer"></div></div></div>`).join('')}</div>`;

// ---------- Catalogue (new contract: rupee numbers, ordered image array, spaces) ----------
// Accepts both the new shape (price: number, images: [{slot,label,file}]) and the older
// shape (price: {paise}, images: {slot: {file}}) so the storefront never breaks mid-upgrade.
function normPrice(v) { if (v == null) return null; return (typeof v === 'object') ? (v.paise != null ? v.paise / 100 : null) : Number(v); }
// Rebuild 2026-12-04: the catalogue's "Scale view" diagram prints an
// internal model number inside the image. Model numbers must never reach
// a customer surface, so scale-diagram images are dropped here — every
// gallery, thumb strip and lightbox downstream stays clean.
const isScaleDiagram = x => x && (x.label === 'Scale view' || /\/scale-/.test(String(x.file || '')));
// Listing audit 2026-12-05: the size diagram has ONE home — the "Size —
// please check" block under the gallery. The same diagram also sat as a
// gallery slide (with its thumb hidden), so customers met it twice. Drop
// the slide here; the size-check block stays the single diagram surface.
const isSizeDiagram = x => x && (x.label === 'Size diagram' || /\/size-/.test(String(x.file || '')));
// Fix D4 (2026-12-04): "first photo = empty pot" rule. Visual audit of all
// 88 first photos found 16 where the first photo has a plant in the pot.
// For the 13 below, the same product's gallery already contains a real
// empty-pot photo — it is promoted to first place here (frontend only,
// catalogue data untouched). The other 3 (Touch of Mitti, Night Mandala,
// Olive Earth) have no empty-pot photo anywhere in their gallery, so
// nothing is invented for them — they wait for a real photo.
const FIRST_EMPTY_PHOTO = {
  p001: 'g-3053-6.webp', p033: 'g-3030-4.webp', p038: 'g-3052-2.webp',
  p040: 'g-3081b-5.webp', p041: 'g-3058-6.webp', p044: 'g-3074a-6.webp',
  p045: 'g-3075-4.webp', p046: 'g-3054-5.webp', p049: 'g-3044-4.webp',
  p050: 'g-3067-5.webp', p052: 'g-3059-5.webp', p054: 'g-3074b-6.webp',
  p070: 'g-3078c-5.webp',
};
function normImages(p) {
  const im = p.images;
  if (Array.isArray(im)) {
    const out = im.filter(x => x && x.file && !isScaleDiagram(x) && !isSizeDiagram(x)).map(x => ({ slot: x.slot || '', label: x.label || '', file: x.file, width: x.width || 0, height: x.height || 0 }));
    const want = p && FIRST_EMPTY_PHOTO[p.pid];
    if (want && out.length > 1) {
      const i = out.findIndex(x => x.file.endsWith('/' + want));
      if (i > 0) out.unshift(out.splice(i, 1)[0]);
    }
    return out;
  }
  if (im && typeof im === 'object') {
    const order = ['hero', 'living', 'balcony', 'detail', 'related'];
    return Object.entries(im).sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
      .map(([slot, v]) => ({ slot, label: (v && v.label) || '', file: (typeof v === 'string' ? v : (v && v.file) || '') })).filter(x => x.file && !isScaleDiagram(x) && !isSizeDiagram(x));
  }
  return [];
}
function normProduct(p) {
  return {
    pid: p.pid, slug: p.slug, name: p.name, nameHi: p.nameHi || '',
    subtitle: p.subtitle || '', subtitleHi: p.subtitleHi || '',
    price: normPrice(p.price), mrp: normPrice(p.mrp),
    perSet: !!p.perSet, sizePrinted: p.sizePrinted || '', sizeDisplay: p.sizeDisplay || '', colour: p.colour || '', colourHi: p.colourHi || '',
    description: p.description || '', descriptionHi: p.descriptionHi || '',
    note: p.note || '', noteHi: p.noteHi || '',
    included: p.included || '', includedHi: p.includedHi || '', notIncluded: p.notIncluded || '', notIncludedHi: p.notIncludedHi || '',
    availability: p.availability, setEligible: p.setEligible, trayWarning: p.trayWarning,
    useLine: p.useLine || '', useLineHi: p.useLineHi || '', kind: p.kind || 'pot',
    category: p.category, categoryHi: p.categoryHi || '', categorySlug: p.categorySlug,
    spaces: Array.isArray(p.spaces) ? p.spaces.filter(s => SPACES.includes(s)) : [],
    badge: p.badge || null, setCount: p.setCount != null ? Number(p.setCount) : null,
    images: normImages(p),
    setComponents: p.setComponents || null, sizeLabelled: p.sizeLabelled || null,
    sizeDiagram: p.sizeDiagram || null, scaleDiagram: null, // never rendered (model number inside)
    sizeDiagramDims: p.sizeDiagramDims || null, scaleDiagramDims: p.scaleDiagramDims || null,
  };
}
async function loadProducts() {
  if (PRODUCTS.length) return PRODUCTS;
  // Complete-edit fix (C6): a failed catalogue load now throws, so pages can
  // show an honest error + retry instead of an eternal skeleton.
  const r = await fetch('/api/v2/catalog');
  if (!r.ok) throw new Error('catalog ' + r.status);
  const j = await r.json();
  CATEGORIES = j.categories || [];
  PRICING = j.pricing || null;
  PRODUCTS = (j.products || []).map(normProduct);
  BY_SLUG = Object.fromEntries(PRODUCTS.map(p => [p.slug, p]));
  BY_PID = Object.fromEntries(PRODUCTS.map(p => [p.pid, p]));
  return PRODUCTS;
}
function catalogErrorHTML() {
  // Visual premium round 2026-12-06: honest error, premium presentation —
  // full-width state card, Saathi in the arch frame (his cream-baked asset
  // never shows a box edge), text never wraps around the mascot.
  return `<div class="state-card is-error" role="alert"><span class="sc-frame"><img src="/img/brand/mascot-surprised.webp" alt="" width="400" height="480" decoding="async"></span><p class="sc-title">${esc(t('catalogErrorTitle'))}</p><p>${esc(t('catalogError'))}</p><span class="sc-actions"><button class="btn small" onclick="location.reload()">${esc(t('catalogRetry'))}</button></span></div>`;
}

// ---------- session ----------
const session = {
  token() { return localStorage.getItem('aangan_session') || ''; },
  set(tok) { tok ? localStorage.setItem('aangan_session', tok) : localStorage.removeItem('aangan_session'); },
  headers() { const tok = this.token(); return tok ? { Authorization: 'Bearer ' + tok } : {}; },
  async api(path, opts = {}) {
    const r = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', ...this.headers(), ...(opts.headers || {}) } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error((j.error && j.error.message) || 'Something went wrong. Please try again.');
      e.status = r.status; e.code = (j.error && j.error.code) || '';
      throw e;
    }
    return j;
  },
};

// ---------- bag (device-local mirror + server sync when signed in) ----------
// R9 fix (bag merge-max resurrection): the old pull merged server+local
// with Math.max per design, so an item removed (or qty reduced) on this
// device came BACK if the page reloaded before the 400ms debounced sync
// landed. A dirty flag marks "this device changed the bag since the last
// successful sync".
// R10 fix (two-device last-write-wins): a clean device used to REPLACE its
// bag with the server copy, and a dirty device pushed its whole bag over
// the server copy — so two devices editing at once silently lost each
// other's additions. Now pull MERGES: union of server + local (max qty per
// design when clean; local qty wins for shared designs while dirty, so a
// same-device reduction still sticks), and designs removed on this device
// are kept as tombstones until the next successful sync so a removal is
// never resurrected by the other device's copy.
let syncTimer = null;
const bagDirty = {
  get() { return localStorage.getItem('aangan_cart_dirty') === '1'; },
  set(v) { v ? localStorage.setItem('aangan_cart_dirty', '1') : localStorage.removeItem('aangan_cart_dirty'); },
};
const bagRemoved = {
  get() { try { return JSON.parse(localStorage.getItem('aangan_cart_removed') || '[]'); } catch { return []; } },
  set(v) { v.length ? localStorage.setItem('aangan_cart_removed', JSON.stringify(v)) : localStorage.removeItem('aangan_cart_removed'); },
  add(pids) { const s = new Set(this.get()); for (const p of pids) s.add(p); this.set([...s]); },
  drop(pid) { this.set(this.get().filter(p => p !== pid)); },
};
function bagJson(items) {
  return JSON.stringify(items.filter(i => i.qty > 0).map(i => ({ pid: i.pid, qty: Math.min(50, i.qty) })).sort((a, b) => (a.pid < b.pid ? -1 : 1)));
}
function mergeBags(serverItems) {
  const local = cart.get();
  const removed = new Set(bagRemoved.get());
  const dirty = bagDirty.get();
  const merged = {};
  for (const it of serverItems || []) if (it.qty > 0) merged[it.pid] = Math.min(50, it.qty);
  for (const [pid, qty] of Object.entries(local)) {
    if (qty <= 0) continue;
    // Dirty: this device's qty is the truth for shared designs (a reduction
    // made here must not be undone by the other device's older copy).
    // Clean: take the larger qty so neither device's addition is lost.
    merged[pid] = dirty ? Math.min(50, qty) : Math.min(50, Math.max(merged[pid] || 0, qty));
  }
  for (const pid of removed) delete merged[pid];
  return merged;
}
function syncBagToServer(retried) {
  if (!session.token()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    const sent = JSON.stringify(cart.items());
    session.api('/api/v2/cart', { method: 'POST', body: JSON.stringify({ items: cart.items() }) })
      .then(() => { if (JSON.stringify(cart.items()) === sent) { bagDirty.set(false); bagRemoved.set([]); } })
      .catch(() => { if (!retried) setTimeout(() => syncBagToServer(true), 3000); else toast(t('bagSyncNote')); });
  }, 400);
}
async function pullServerBag() {
  if (!session.token()) return;
  try {
    const v = await session.api('/api/v2/cart');
    const merged = mergeBags(v.items);
    localStorage.setItem('aangan_cart', JSON.stringify(merged)); updateBagCount();
    if (bagJson(Object.entries(merged).map(([pid, qty]) => ({ pid, qty }))) !== bagJson(v.items || [])) {
      bagDirty.set(true); syncBagToServer(); // merged bag differs from server — push it up
    } else { bagDirty.set(false); bagRemoved.set([]); }
  } catch (_) { if (bagDirty.get()) syncBagToServer(); }
}
// Phase 1 M9 fix (2026-12-05): every qty read from storage is sanitised —
// integer, clamped 1..50. A tampered localStorage (qty 500) used to render
// 500 in the UI and leave totals stuck on "…" (server rejected the price
// call). Server cap stays 99 (lib/cart.js); the UI never sends above 50.
const MAX_QTY_UI = 50;
function cleanQty(q) { const n = Math.floor(Number(q)); return (Number.isFinite(n) && n >= 1) ? Math.min(MAX_QTY_UI, n) : 0; }
const cart = {
  get() { try { const v = JSON.parse(localStorage.getItem('aangan_cart') || '{}'); if (!v || typeof v !== 'object' || Array.isArray(v)) return {}; const out = {}; for (const [pid, q] of Object.entries(v)) { const n = cleanQty(q); if (n > 0) out[pid] = n; } return out; } catch { return {}; } },
  set(c) {
    const old = this.get();
    bagRemoved.add(Object.keys(old).filter(pid => old[pid] > 0 && !(c[pid] > 0)));
    localStorage.setItem('aangan_cart', JSON.stringify(c)); bagDirty.set(true); updateBagCount(); syncBagToServer();
  },
  add(pid, qty = 1) { const c = this.get(); c[pid] = Math.min(MAX_QTY_UI, (c[pid] || 0) + qty); bagRemoved.drop(pid); this.set(c); },
  count() { return Object.values(this.get()).reduce((a, b) => a + b, 0); },
  items() { return Object.entries(this.get()).filter(([, q]) => q > 0).map(([pid, qty]) => ({ pid, qty })); },
  clear() { bagRemoved.add(Object.keys(this.get())); localStorage.removeItem('aangan_cart'); bagDirty.set(true); updateBagCount(); syncBagToServer(); }
};
function updateBagCount() {
  const n = cart.count();
  document.querySelectorAll('#bagCount,.bag-count').forEach(b => b.textContent = n || '');
}

// Header — Option C "Search wala" (founder-locked 2026-12-02). The same
// markup is baked into every HTML page as static HTML (JS-fail safe);
// header() remains as the fallback for any page without the static block.
const SEARCH_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>';
function header() {
  // Fresh B (Kiln Arch) — founder-recommended header, premium round 2026-12-05:
  // ivory header, mascot in a kiln-arch tile, nav as soft pills, one-promise
  // strip with dismiss. Static HTML in every page carries the same markup.
  return `<div class="strip" id="announceBar" role="region" aria-label="${esc(t('stripLabel'))}"><span id="announceText">${esc(t('strip'))}</span><button type="button" class="strip-x" id="stripX" aria-label="Dismiss"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <header class="site"><div class="wrap nav">
    <a class="logo-lockup" href="/"><span class="logo-mark"><img src="/img/brand/mascot-mark.webp" alt="" width="560" height="680" decoding="async"></span><span class="logo-stack"><span class="logo">AANGAN</span><span class="tagline">Apna Aangan, Apni Mitti</span></span></a>
    <form class="hsearch" action="/shop.html" method="get" role="search">${SEARCH_SVG}<input type="search" name="q" placeholder="${esc(t('searchShort') || t('searchDesigns'))}" aria-label="${esc(t('searchDesigns'))}"></form>
    <nav>
      <a href="/shop.html">${esc(t('shopAll'))}</a><a href="/shop.html?cat=sets-of-2">${esc(t('sets'))}</a>
      <a href="/finder.html">${esc(t('finderNav'))}</a><a href="/help.html">${esc(t('help'))}</a>
      <a href="/track.html">${esc(t('track'))}</a><a href="/account.html">${esc(t('account'))}</a>
    </nav>
    <div class="right">
      <a href="/account.html" class="points-pill" id="pointsPill" style="display:none"></a>
      <a class="hdr-search" href="/shop.html" aria-label="Search">${SEARCH_SVG}</a>
      <a href="/cart.html" class="bagpill" aria-label="${esc(t('bag'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.2l2.1 11.2a1.6 1.6 0 0 0 1.6 1.3h8.3a1.6 1.6 0 0 0 1.6-1.3L20.5 8H6"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg><span class="bag-count" id="bagCount"></span></a>
    </div>
    <form class="msearch" action="/shop.html" method="get" role="search">${SEARCH_SVG}<input type="search" name="q" placeholder="${esc(t('searchShort') || t('searchDesigns'))}" aria-label="${esc(t('searchDesigns'))}"></form>
  </div></header>`;
}
function footer() {
  return `<footer class="site"><div class="wrap">
    <div class="kiln-arch"><div class="ka-mark">AANGAN</div><div class="ka-tag">Apna Aangan, Apni Mitti</div><img class="ka-mascot" src="/img/mascot/idle.webp" alt="" width="832" height="976" loading="lazy" decoding="async"></div>
    <div class="cols">
      <div><h2>${esc(t('footerShop'))}</h2><a href="/shop.html">${esc(t('allDesigns'))}</a><a href="/shop.html?cat=sets-of-2">${esc(t('sets'))}</a><a href="/shop.html?cat=black-gold">${esc(t('footerCatBG'))}</a><a href="/shop.html?cat=bottle-vases">${esc(t('footerCatBV'))}</a></div>
      <div><h2>${esc(t('footerHelp'))}</h2><a href="/track.html">${esc(t('trackYourOrder'))}</a><a href="/shipping.html">${esc(t('shipping'))}</a><a href="/returns.html">${esc(t('returns'))}</a><a href="/help.html">${esc(t('help'))}</a></div>
      <div><h2>AANGAN</h2><a href="/about.html">${esc(t('about'))}</a><a href="/terms.html">${esc(t('terms'))}</a><a href="/privacy.html">${esc(t('privacy'))}</a></div>
    </div>
    <div id="sellerBlock"></div>
    <div id="waBlock"></div>
    <div class="fine">AANGAN · India. ${esc(t('renderDisclosure'))}</div>
  </div></footer>`;
}
// Site settings (mascot name/greetings, seller + grievance details, WhatsApp
// number) come from the server — the founder fills them in from Admin. Until
// then the blocks simply do not appear (nothing invented).
async function loadSiteSettings() {
  try {
    const s = await (await fetch('/api/v2/site-settings')).json();
    window.SITE_SETTINGS = s || {};
    if (s.mascot_name) {
      const nm = $('#saathiName'); if (nm) nm.textContent = s.mascot_name;
      const fab = $('#saathiFab'); if (fab) fab.setAttribute('aria-label', s.mascot_name);
      const lbl = document.querySelector('.saathi-fab-label'); if (lbl) lbl.textContent = s.mascot_name;
    }
    // Announcement bar (Phase-3, TODO(Child B) completed): the bar line
    // comes from the announcements config (Admin > Announcements, Zone A)
    // mirrored as announcement_en/hi on this endpoint. Text only
    // (textContent — never HTML); empty = bar hidden. The static HTML
    // line stays as the no-JS / pre-fetch fallback.
    const bar = document.getElementById('announceBar');
    if (bar) {
      const ann = LANG === 'hi' ? (s.announcement_hi != null ? s.announcement_hi : s.announcement_en)
                                : (s.announcement_en != null ? s.announcement_en : s.announcement_hi);
      if (ann != null) { const tx = document.getElementById('announceText'); if (tx) tx.textContent = ann; else bar.textContent = ann; if (!String(ann).trim()) bar.style.display = 'none'; }
    }
    loadAnnouncements();
    const sb = $('#sellerBlock');
    if (sb && s.seller_name) {
      // 20-fixes round 2026-12-05: grievance email/phone render as clickable
      // mailto:/tel: links (values come only from founder-filled Admin
      // settings — no number is published until the founder adds one).
      const mail = s.grievance_email ? `<a href="mailto:${esc(s.grievance_email)}">${esc(s.grievance_email)}</a>` : '';
      const telNum = s.grievance_phone ? String(s.grievance_phone).replace(/[^\d+]/g, '') : '';
      const tel = telNum ? `<a href="tel:${esc(telNum)}">${esc(s.grievance_phone)}</a>` : '';
      const lines = [esc(s.seller_name), esc(s.seller_address), s.seller_gstin ? 'GSTIN: ' + esc(s.seller_gstin) : '',
        s.grievance_name ? (LANG === 'hi' ? 'शिकायत अधिकारी: ' : 'Grievance officer: ') + esc(s.grievance_name) : '',
        mail, tel].filter(Boolean);
      sb.innerHTML = `<div style="border-top:1px solid var(--line);padding:14px 0 4px;font-size:.88rem;color:var(--ivory-2)"><b>${esc(t('sellerDetails'))}:</b> ${lines.join(' · ')}</div>`;
    }
    const wb = $('#waBlock');
    if (wb && s.whatsapp_number) {
      const num = String(s.whatsapp_number).replace(/\D/g, '');
      wb.innerHTML = `<p style="margin:14px 0 4px"><a class="btn small green" href="https://wa.me/${num}" target="_blank" rel="noopener">${esc(t('waChat'))}</a></p>`;
    }
    // Phase-3 legal settings-ready blocks: delivery timeline + return
    // address appear only when the founder has filled them in Admin.
    const dd = $('#deliveryDays');
    if (dd && (s.delivery_days_pickup || s.delivery_days_local || s.delivery_days_india)) {
      const rows = [
        s.delivery_days_pickup ? `<p><b>Pickup:</b> ${esc(s.delivery_days_pickup)}</p>` : '',
        s.delivery_days_local ? `<p><b>Local delivery:</b> ${esc(s.delivery_days_local)}</p>` : '',
        s.delivery_days_india ? `<p><b>Delivery across India:</b> ${esc(s.delivery_days_india)}</p>` : '',
      ].join('');
      dd.innerHTML = rows;
    }
    const ra = $('#returnAddr');
    if (ra && s.return_address) ra.innerHTML = `<p><b>Return address:</b> ${esc(s.return_address)}</p>`;
  } catch (_) {}
}
// Announcements (Phase-3 zones B + D): the home poster slot and the
// product-page offer box. Both come from /api/v2/announcements (only
// live zones are returned); both render as TEXT (esc) — admin input can
// never become markup. Empty/absent = the slot stays hidden.
async function loadAnnouncements() {
  const posterEl = document.getElementById('homePoster');
  const offerEl = document.getElementById('offerBox');
  if (!posterEl && !offerEl) return;
  try {
    const a = await (await fetch('/api/v2/announcements')).json();
    window.ANNOUNCEMENTS = a || {};
    const pick = (o, enK, hiK) => (LANG === 'hi' ? (o[hiK] || o[enK]) : (o[enK] || o[hiK])) || '';
    if (posterEl && a.poster) {
      const title = pick(a.poster, 'title_en', 'title_hi');
      const text = pick(a.poster, 'text_en', 'text_hi');
      const img = a.poster.image ? `<img src="${esc(a.poster.image)}" alt="${esc(title)}" loading="lazy" decoding="async">` : '';
      const inner = `${img}${title ? `<h2>${esc(title)}</h2>` : ''}${text ? `<p>${esc(text)}</p>` : ''}`;
      posterEl.innerHTML = a.poster.link
        ? `<a class="home-poster" href="${esc(a.poster.link)}">${inner}</a>`
        : `<div class="home-poster">${inner}</div>`;
      posterEl.style.display = '';
    }
    if (offerEl && a.offer_box) {
      const text = pick(a.offer_box, 'en', 'hi');
      if (text) { offerEl.textContent = text; offerEl.style.display = ''; }
    }
  } catch (_) {}
}
// Header points pill (Phase-3): signed-in customers only, real balance
// from /api/v2/account (redeemable). Guests never see it; the cart page
// stays quiet (checkout-quiet rule) so it is hidden there. A 60s
// session cache keeps it to one account call per minute at most.
async function loadPointsPill() {
  const pill = document.getElementById('pointsPill');
  if (!pill || !session.token()) return;
  const path = location.pathname.replace(/\.html$/, '');
  if (path.endsWith('/cart')) return; // checkout-quiet
  const show = (n) => { pill.textContent = t('pointsPill')(n); pill.style.display = ''; };
  try {
    const cached = JSON.parse(sessionStorage.getItem('aangan_points_pill') || 'null');
    if (cached && Date.now() - cached.at < 60000 && cached.n != null) { show(cached.n); return; }
  } catch (_) {}
  try {
    const acc = await session.api('/api/v2/account');
    const n = acc && acc.points ? acc.points.redeemable : null;
    if (n != null) {
      try { sessionStorage.setItem('aangan_points_pill', JSON.stringify({ n, at: Date.now() })); } catch (_) {}
      show(n);
    }
  } catch (_) {}
}
// Static-page language swap: elements carrying data-hi show Hindi when LANG is Hindi.
function applyStatic(root = document) {
  root.querySelectorAll('[data-hi]').forEach(el => {
    if (LANG === 'hi') { if (!el.dataset.en) el.dataset.en = el.innerHTML; el.innerHTML = el.dataset.hi; }
    else if (el.dataset.en) el.innerHTML = el.dataset.en;
  });
}
function chrome() {
  document.documentElement.lang = LANG;
  document.documentElement.classList.add('js');
  // Phase-3 (F-03): a creator link (?creator=CODE) is remembered for the
  // session and sent with the order, so commission can accrue at confirm.
  try {
    const cc = new URLSearchParams(location.search).get('creator');
    if (cc) sessionStorage.setItem('aangan_creator', cc.trim().toUpperCase().slice(0, 40));
  } catch (_) {}
  // Rebuild 2026-12-02: header/footer are static HTML in every page now —
  // only inject them when a page does not already carry the static block.
  if (!document.querySelector('header.site')) document.body.insertAdjacentHTML('afterbegin', header());
  if (!document.querySelector('footer.site')) document.body.insertAdjacentHTML('beforeend', footer());
  // A11y polish 2026-12-05: skip-to-content link for keyboard users
  // (invisible until focus; visual identity unchanged).
  try {
    const mainEl = document.querySelector('main');
    if (mainEl && !document.querySelector('.skip-link')) {
      if (!mainEl.id) mainEl.id = 'main';
      mainEl.setAttribute('tabindex', '-1');
      const sk = document.createElement('a');
      sk.className = 'skip-link'; sk.href = '#' + mainEl.id;
      sk.textContent = LANG === 'hi' ? 'मुख्य सामग्री पर जाएँ' : 'Skip to main content';
      document.body.insertBefore(sk, document.body.firstChild);
    }
  } catch (_) {}
  // 20-fixes round 2026-12-05: dynamic copyright year in the footer fine
  // line (never hard-coded; prepended once, identity unchanged).
  try {
    const fine = document.querySelector('footer.site .fine');
    if (fine && !/©/.test(fine.textContent)) {
      fine.textContent = '© ' + new Date().getFullYear() + ' ' + fine.textContent;
    }
  } catch (_) {}
  // Redesign 2026-12-05 (founder image): menu button at the left of the
  // header on phones — opens the same nav links as a dropdown panel.
  // Desktop keeps the visible nav pills; the button is CSS-hidden there.
  try {
    const hdr = document.querySelector('header.site');
    const lockup = hdr && hdr.querySelector('.logo-lockup');
    if (hdr && lockup && !hdr.querySelector('.menu-btn')) {
      const mb = document.createElement('button');
      mb.className = 'menu-btn'; mb.type = 'button'; mb.id = 'menuBtn';
      mb.setAttribute('aria-label', 'Menu'); mb.setAttribute('aria-expanded', 'false');
      mb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
      mb.addEventListener('click', () => {
        const open = hdr.classList.toggle('nav-open');
        mb.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      lockup.parentNode.insertBefore(mb, lockup);
    }
    // Visual premium round 2026-12-06: mobile menu gets a brand row on top
    // and a quiet honest line at the bottom (CSS shows them only while the
    // phone menu is open — desktop nav untouched).
    const navEl = hdr && hdr.querySelector('.nav nav');
    if (navEl && !navEl.querySelector('.menu-brand')) {
      const brand = document.createElement('div');
      brand.className = 'menu-brand';
      brand.innerHTML = '<span class="mb-frame"><img src="/img/brand/mascot-mark.webp" alt="" width="560" height="680" decoding="async"></span><span class="mb-txt"><b>AANGAN</b><span>Apna Aangan, Apni Mitti</span></span>';
      navEl.insertBefore(brand, navEl.firstChild);
      const foot = document.createElement('div');
      foot.className = 'menu-foot';
      foot.textContent = LANG === 'hi' ? 'केवल गमला — पौधा, मिट्टी, तश्तरी और स्टैंड शामिल नहीं हैं।' : 'Pot only — plant, soil, saucer and stand are not included.';
      navEl.appendChild(foot);
    }
  } catch (_) {}
  document.body.insertAdjacentHTML('beforeend', saathiHTML());
  // Announcement strip dismiss (premium round): one promise, closable,
  // remembered for the session. Admin text still overrides via settings.
  try {
    const bar = document.getElementById('announceBar');
    if (bar && sessionStorage.getItem('aangan_strip_off') === '1') bar.style.display = 'none';
    const sx = document.getElementById('stripX');
    if (sx) sx.addEventListener('click', () => { if (bar) bar.style.display = 'none'; try { sessionStorage.setItem('aangan_strip_off', '1'); } catch (_) {} });
  } catch (_) {}
  updateBagCount();
  applyStatic();
  markActiveNav();
  initReveal();
  saathiInit();
  loadSiteSettings();
  loadPointsPill();
  initOfflineBar();
  initImgFallback();
  // Visual premium round 2026-12-06: lazy photos fade in on load instead of
  // popping over the beige frame (CSS keeps them transparent until .img-in;
  // capture-phase load listener catches every current and future image).
  try {
    const markIn = img => { if (img && img.tagName === 'IMG') img.classList.add('img-in'); };
    document.addEventListener('load', e => markIn(e.target), true);
    document.querySelectorAll('.card .ph img,.gal .main img,.home-shot img').forEach(img => { if (img.complete && img.naturalWidth) markIn(img); });
  } catch (_) {}
}
// Active page: gold underline in the header nav.
function markActiveNav() {
  const path = location.pathname.replace(/\.html$/, '') || '/';
  // R19 fix (dual active nav): the old match() stripped the query, so on
  // /shop?cat=sets-of-2 BOTH "Shop all" and "Sets of 2" lit up. A link with
  // a cat= param now matches only when the current cat equals it (the /c/
  // path form counts too); a link without one matches only with no cat.
  const curCat = new URLSearchParams(location.search).get('cat')
    || (path.startsWith('/c/') ? path.slice(3) : null);
  const match = (href) => {
    const [rawPath, rawQuery] = href.split('?');
    const h = rawPath.replace(/\.html$/, '') || '/';
    const linkCat = rawQuery ? new URLSearchParams(rawQuery).get('cat') : null;
    if (linkCat) return linkCat === curCat;
    if (h === path) return !(h === '/shop' && curCat);
    return h === '/shop' && !curCat && (path.startsWith('/p/') || path === '/product');
  };
  document.querySelectorAll('header.site nav a').forEach(a => {
    if (match(a.getAttribute('href') || '')) a.classList.add('on');
  });
}
// Offline state (S16): a clear top strip while the connection is down.
function initOfflineBar() {
  let bar = document.querySelector('.offline-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'offline-bar';
    bar.setAttribute('role', 'status');
    bar.textContent = t('offlineMsg');
    document.body.appendChild(bar);
  }
  const sync = () => bar.classList.toggle('show', !navigator.onLine);
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  sync();
}
// Image load-fail fallback (S17): a broken photo becomes a calm ivory box
// with the design name — never a browser broken-image icon. Mascot/brand
// images simply hide (decorative).
function initImgFallback() {
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!img || img.tagName !== 'IMG' || img.dataset.fbk) return;
    img.dataset.fbk = '1';
    const inPhoto = img.closest('.ph, .swiper-slide, .gal .main, .cat, .space-tile, .hero-pot');
    if (!inPhoto) { img.style.display = 'none'; return; }
    const name = img.getAttribute('alt') || '';
    const box = document.createElement('div');
    box.className = 'img-fail';
    box.textContent = (name ? name + ' — ' : '') + t('imgFail');
    img.replaceWith(box);
  }, true);
}
// Wishlist (S11) — device-local, like the guest bag.
const wish = {
  get() { try { return JSON.parse(localStorage.getItem('aangan_wishlist') || '[]'); } catch { return []; } },
  has(pid) { return this.get().includes(pid); },
  toggle(pid) {
    const list = this.get();
    const i = list.indexOf(pid);
    if (i >= 0) list.splice(i, 1); else list.push(pid);
    localStorage.setItem('aangan_wishlist', JSON.stringify(list));
    return i < 0;
  },
};
function toggleWish(pid, btn) {
  const on = wish.toggle(pid);
  if (btn) { btn.classList.toggle('on', on); btn.setAttribute('aria-label', on ? t('wishRemove') : t('wishAdd')); btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  toast(on ? t('wishAdd') : t('wishRemove'));
}
const HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C7 16.5 3.5 13.2 3.5 9.3 3.5 6.4 5.7 4.5 8.2 4.5c1.6 0 3 .8 3.8 2 .8-1.2 2.2-2 3.8-2 2.5 0 4.7 1.9 4.7 4.8 0 3.9-3.5 7.2-8.5 11.2z"/></svg>';

// Phase-3 FIX D3 (independent check): the live points config for
// explanatory copy (pointsNote / noPoints / chatPointsAns / pointsRule /
// checkinRule). Returns
// null when the config has not loaded — callers then hide the line or
// say so honestly instead of quoting hard-coded numbers that can go
// stale when config changes (earnFor below follows the same rule).
function pointsCfg() {
  const p = PRICING && PRICING.points;
  return (p && p.earnPerPot > 0 && p.expireDays > 0) ? p : null;
}

// Phase-3 points surfacing: points this product earns, from the LIVE
// config in the catalog payload (PRICING.points) — same maths as
// settlement (per-pot, capped per order; sets count their real
// components). Returns null when the number cannot be known honestly
// (config not loaded, or a set whose component count is unknown) —
// the line then simply does not appear. Never a hard-coded guess.
function earnFor(p, qty = 1) {
  const pts = PRICING && PRICING.points;
  if (!pts || !(pts.earnPerPot > 0)) return null;
  let pots;
  if (p.perSet) {
    const n = p.setCount != null ? p.setCount : (Array.isArray(p.setComponents) ? p.setComponents.length : null);
    if (!n) return null;
    pots = n * qty;
  } else pots = qty;
  const earn = Math.min(pts.earnMaxPerOrder || 50, pots * pts.earnPerPot);
  return earn > 0 ? earn : null;
}
function cardHTML(p, opts) {
  const showWish = !opts || opts.wish !== false;
  const first = p.images && p.images[0];
  const kindWord = p.kind === 'vase' ? t('kindVase') : t('kindPot');
  const img = first
    ? `<img src="${esc(first.file)}" alt="${esc(pName(p))} — ${LANG === 'hi' ? 'मिट्टी का' : 'terracotta'} ${kindWord}" loading="lazy" decoding="async"${first.width && first.height ? ` width="${first.width}" height="${first.height}"` : ''}>`
    : `<div class="nophoto">${esc(t('photosSoon'))}</div>`;
  const oos = p.availability !== 'in_stock';
  const temp = p.availability === 'temp_unavailable';
  // MRP only when it is genuinely higher than the price — never a fake discount.
  const mrp = (p.mrp && p.mrp > p.price) ? `<div class="mrp">${esc(t('mrp'))} ${rs(p.mrp)}</div>` : '';
  const wished = wish.has(p.pid);
  // Phase-3 Zone C: admin-written card badge (text only, auto-expired
  // server-side). The system never invents one.
  const badgeTxt = p.badge ? (LANG === 'hi' ? (p.badge.hi || p.badge.en) : (p.badge.en || p.badge.hi)) : '';
  // Premium elements round 2026-12-05 (audit D2/D3): card = photo, name,
  // one meta line (size · Pot only), quiet ghost Add, Fraunces price.
  // Full green pill stays on product page + checkout only. Description and points
  // live on the product page; the saver marker is small text, not a pill.
  // Cards carry no reveal — selling content is visible immediately.
  return `<div class="card"><div class="ph"><a href="/p/${p.slug}" aria-label="${esc(pName(p))}">${img}</a>${badgeTxt ? `<span class="card-badge">${esc(badgeTxt)}</span>` : ''}${showWish ? `<button class="wish-btn${wished ? ' on' : ''}" onclick="toggleWish('${p.pid}',this)" aria-label="${esc(wished ? t('wishRemove') : t('wishAdd'))}" aria-pressed="${wished}">${HEART_SVG}</button>` : ''}</div><div class="bd">
    <h3><a href="/p/${p.slug}" style="text-decoration:none;color:inherit">${esc(pName(p))}</a></h3>
    ${mrp}
    <div class="sz">${esc(fmtSize(p))} · ${esc(t('potOnlyShort'))}</div>
    ${p.setEligible ? `<div class="set-tag">${esc(t('setDesignBadge'))}</div>` : ''}
    <div class="pr"><span class="price">${rs(p.price)}${p.perSet ? ` <small>${esc(t('forSet'))}</small>` : ''}</span>
    ${oos ? `<span class="badge oos">${esc(temp ? t('tempUnavailable') : t('outOfStock'))}</span>` : `<button class="btn small ghost" onclick="addToBag('${p.pid}',this)">${esc(t('addToBag'))}</button>`}</div></div></div>`;
}
// One size formatter for card, specs and product page (R8 fix): the raw
// printed form ("SIZE-21*14 CM") must never reach the customer.
function fmtSize(p) {
  if (p.sizeDisplay) return p.sizeDisplay;
  return fmtSizeStr(p.sizePrinted);
}
// R10 fix: the same cleaning for a bare printed-size string (set components
// in specs were showing the raw "SIZE-21*14 CM" form).
function fmtSizeStr(s) {
  return String(s || '').replace(/^SIZE-?/i, '').replace(/\s*\*\s*/g, ' × ').replace(/\bCM\b/gi, 'cm').trim();
}
// Specifications block (product page) — built only from API fields, nothing invented.
function specsHTML(p) {
  let size = fmtSize(p);
  // Complete-edit fix (M2): add an inches equivalent when the printed size
  // has two numbers, so customers who think in inches can judge the size.
  const nums = String(size).match(/\d+(?:\.\d+)?/g);
  const inches = (nums && nums.length >= 2) ? t('approxInches')((Number(nums[0]) / 2.54).toFixed(1), (Number(nums[1]) / 2.54).toFixed(1)) : '';
  let pkg = t('specOnePot');
  if (p.perSet) {
    const parts = Array.isArray(p.setComponents) ? p.setComponents.map(c =>
      fmtSizeStr(typeof c === 'string' ? c : (c && (c.label || c.size_printed || c.sizePrinted)) || '')).filter(Boolean) : [];
    pkg = t('specSet') + (parts.length ? ` (${parts.join(', ')})` : '');
  }
  const row = (k, v) => v ? `<tr><td>${esc(k)}</td><td><b>${esc(v)}</b></td></tr>` : '';
  // Phase-3 Legal Metrology listing structure (Rule 6(10) pattern):
  // MRP + Net Quantity are data-driven (always true); Country of Origin /
  // Marketed by / Manufactured by / Consumer care come from site settings
  // (founder fills them) — an empty setting hides its row, never a guess.
  const S = window.SITE_SETTINGS || {};
  const mrpVal = (p.mrp && p.mrp > p.price) ? p.mrp : p.price;
  // Listing audit 2026-12-05: unlabelled catalogue sizes (direction
  // unverified) must say "as printed" wherever they appear — the specs row
  // now carries the same qualifier as the size-check block.
  const sizeLabel = p.sizeLabelled ? t('specSize') : t('sizePrinted');
  return `<h2 class="h3like">${esc(t('specs'))}</h2><table class="specs-table">` +
    `<tr><td>${esc(sizeLabel)}</td><td><b>${esc(size)}</b>${inches ? `<br><span style="font-size:.85rem;color:var(--muted);font-weight:400">${esc(inches)}</span>` : ''}</td></tr>` +
    row(t('specMaterial'), t('specMaterialVal')) +
    row(t('specColour'), pColour(p) || '') +
    row(t('specPackage'), pkg) +
    row(t('specNetQty'), p.perSet ? t('specNetQtySet') : t('specNetQtyOne')) +
    `<tr><td>${esc(t('mrp'))}<span class="spec-sub">${esc(t('specMrpSub'))}</span></td><td><b>${esc(rs(mrpVal))}</b></td></tr>` +
    row(t('specOrigin'), S.country_of_origin || '') +
    row(t('specMarketedBy'), S.marketed_by || '') +
    row(t('specManufacturedBy'), S.manufactured_by || '') +
    row(t('specConsumerCare'), S.consumer_care || '') +
    `</table><p class="note">${esc(t('specNote'))}</p>`;
}
function addToBag(pid, btn) {
  // Complete-edit fix (C12): a double-tap can no longer add twice.
  if (btn) { if (btn.disabled) return; btn.disabled = true; setTimeout(() => { btn.disabled = false; }, 700); }
  cart.add(pid, 1);
  try { const __p = BY_PID[pid]; track('add_to_cart', { pid: String(pid), qty: 1, price: __p ? Number(__p.price) : 0 }); } catch (_) {}
  toast(t('added'));
  if (btn) { const tx = btn.textContent; btn.textContent = t('added'); setTimeout(() => btn.textContent = tx, 1100); }
}
// Size diagram drawn from the printed catalogue size only — never a photograph, never invented numbers.
function sizeSVG(p) {
  if (p.sizeDiagram) return `<img src="${esc(p.sizeDiagram)}" alt="Size diagram" style="border-radius:14px;background:var(--paper);height:auto"${p.sizeDiagramDims ? ` width="${p.sizeDiagramDims[0]}" height="${p.sizeDiagramDims[1]}"` : ''}>`;
  const pots = [];
  if (p.sizeLabelled) pots.push({ h: p.sizeLabelled.heightCm, d: p.sizeLabelled.diaCm, labelled: true });
  else {
    const src = (p.setComponents && p.setComponents.length) ? p.setComponents.map(c => c.size_printed) : [p.sizePrinted];
    for (const s of src) {
      const m = String(s || '').match(/(\d+(?:\.\d+)?)\s*\*\s*(\d+(?:\.\d+)?)/);
      if (m) pots.push({ a: Number(m[1]), b: Number(m[2]), labelled: false });
    }
  }
  if (!pots.length) return `<p style="font-size:.92rem">${esc(t('sizeFallback')(p.sizePrinted))}</p>`;
  const one = (pt, x) => {
    const W = 120, top = pt.labelled ? Math.max(pt.d, 1) : Math.max(pt.a, pt.b, 1);
    const w = 34 + (top / 21) * 52, h = pt.labelled ? 40 + (pt.h / 21) * 55 : 62;
    const y = 128 - h;
    return `<g><path d="M ${x + (W - w) / 2} ${y} h ${w} l -7 ${h - 12} q -1 10 -11 10 h ${-w + 36} q -10 0 -11 -10 l -7 ${-(h - 12)} z" style="fill:var(--terra-soft);fill-opacity:.35;stroke:var(--green-2)" stroke-width="1.5"/></g>`;
  };
  const inner = pots.map((pt, i) => one(pt, 10 + i * 140)).join('');
  // R11 fix (sharma-ji): size labels used to be SVG <text> in viewBox units,
  // so the phone's 1.3x font-size setting had ZERO effect on them. Labels
  // are now HTML under the diagram at .9rem — they grow with the user's
  // font setting like every other text on the page. (R9/R10 history: labels
  // stay on two lines; at 320px they now render ~14.4px at 1x font scale.)
  const labels = pots.map(pt => {
    const full = pt.labelled ? t('heightDia')(pt.h, pt.d) : t('sizeAsPrinted')(pt.a, pt.b);
    const parts = full.split(/ · | — /);
    return `<div style="flex:1;text-align:center;font-size:.9rem;line-height:1.4;color:var(--muted);padding:0 4px">${parts.map(x => esc(x)).join('<br>')}</div>`;
  }).join('');
  return `<svg viewBox="0 0 ${20 + pots.length * 140} 140" style="width:100%;max-width:${140 + pots.length * 140}px;background:var(--ivory);border-radius:14px 14px 0 0;display:block">${inner}</svg><div style="display:flex;max-width:${140 + pots.length * 140}px;background:var(--ivory);border-radius:0 0 14px 14px;padding:2px 0 10px">${labels}</div>
  <div class="caption">${esc(t('sizeDiagramNote'))}${pots[0].labelled ? '' : ' ' + esc(t('sizeDiagramNote2'))}</div>`;
}
async function serverPrice(items, fulfilment, pincode, offers) {
  const r = await fetch('/api/v2/price', { method: 'POST', headers: { 'Content-Type': 'application/json', ...session.headers() }, body: JSON.stringify({ items, fulfilment, pincode, offers }) });
  const j = await r.json();
  if (!r.ok) throw new Error((j.error && j.error.message) || 'Could not calculate the total. Please try again.');
  return j;
}
// Normalise a money value from the price/order APIs (rupee number or {paise, display}).
function money(v) { if (v == null) return 0; return (typeof v === 'object') ? (v.paise != null ? v.paise / 100 : 0) : Number(v); }
function moneyDisp(v) { if (v && typeof v === 'object' && v.display) return String(v.display).replace(/^Rs\s?/, '₹'); return rs(money(v)); }

// ---------- customer cancel (fix round R6) ----------
async function cancelRequest(orderNumber, phone, btn) {
  if (!window.confirm(t('cancelRequestConfirm'))) return;
  if (btn) btn.disabled = true;
  try {
    const r = await fetch('/api/v2/order-cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderNumber, phone }) });
    if (!r.ok) throw new Error('cancel failed');
    toast(t('cancelDone'));
    setTimeout(() => location.reload(), 900);
  } catch (_) {
    toast(t('cancelFail'));
    if (btn) btn.disabled = false;
  }
}

// ---------- saver-set strip (fix round R6) ----------
function setStripHTML() {
  if (!PRICING) return '';
  // Premium round 2026-12-05: one panel, three rows, one CTA. Per-pot
  // figure is shown with ≈ (set price ÷ pots is not a whole rupee).
  const photos = (PRODUCTS || []).filter(p => p.setEligible && p.availability === 'in_stock' && p.images && p.images[0]);
  const rows = [[3, PRICING.set3], [4, PRICING.set4], [5, PRICING.set5]].map(([n, price]) => {
    const ph = photos.slice(0, n).map(p => `<img src="${esc(p.images[0].file)}" alt="" loading="lazy" decoding="async">`).join('');
    const per = Math.round(price / n);
    return `<div class="set-row${n === 4 ? ' mid' : ''}">${ph ? `<div class="set-photos" aria-hidden="true">${ph}</div>` : ''}<div class="set-main"><span class="set-name">${esc(t('setOfPots')(n))}</span><div class="set-per">≈ ${rs(per)} ${LANG === 'hi' ? 'प्रति गमला' : 'per pot'}${n === 5 ? ` · ${esc(t('seedPackets')(1))}` : ''}</div></div><span class="set-save">${esc(t('youSave')(rs(n * PRICING.single - price)))}</span><span class="set-price">${rs(price)}</span></div>`;
  }).join('');
  return `<div class="set-panel"><h2>${esc(t('setStripTitle')(rs(PRICING.single)))}</h2>${rows}<p class="set-cta"><a class="btn green" href="/shop.html?set=1">${esc(t('chooseSet')(3))}</a></p><p class="set-note">${esc(t('setStripNote')(rs(PRICING.single)))}</p></div>`;
}

// ---------- Saathi chat (fix round R6) ----------
// Keyword helper over the REAL catalogue + pricing (DB via /api/v2/catalog).
// No invented claims: prices come from loaded data, delivery copy matches the
// pricing engine, pot-only is stated plainly.
const SAATHI_FACES = { happy: '/img/brand/mascot-laugh.webp', normal: '/img/brand/mascot-mark.webp', sorry: '/img/brand/mascot-surprised.webp' };
const SPACE_WORDS = {
  living: ['living', 'लिविंग'], balcony: ['balcony', 'बालकनी'], bedroom: ['bedroom', 'बेडरूम'],
  desk: ['desk', 'डेस्क', 'table', 'टेबल'], shelf: ['shelf', 'शेल्फ'], dining: ['dining', 'डाइनिंग'],
  gifting: ['gift', 'गिफ्ट', 'उपहार'], bathroom: ['bathroom', 'बाथरूम'],
};
function saathiHTML() {
  // Live mascot (2026-12-02): the FAB pill is now Saathi himself — a live
  // character who walks with scroll and opens this same chat on tap.
  // id="saathiFab" is kept so site-settings name updates keep working.
  return `<div class="mascot-comp" id="saathiFab" role="button" tabindex="0" aria-label="${esc(t('chatName'))}"><span class="mc-bubble" id="mcBubble" aria-hidden="true"></span><span class="mc-zzz" aria-hidden="true">Zzz</span><span class="mc-shadow" aria-hidden="true"></span><span class="mc-stage" id="mcStage"><img id="mcIdle" class="mc-bob" src="/img/mascot/idle.webp" alt="" width="832" height="976" decoding="async"><img id="mcSleep" class="mc-sleepbob" src="/img/mascot/sleep.webp" alt="" width="832" height="976" decoding="async" style="opacity:0"></span><button class="mc-hide" id="mcHide" aria-label="Hide Saathi" title="Hide"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="mascot-mini" id="mascotMini"><button class="mm-restore" id="mmRestore" aria-label="Show Saathi" title="Show Saathi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9a8 8 0 1 1-.5 5"/><path d="M4 4v5h5"/></svg></button><button class="mm-btn" id="mmBtn" aria-label="${esc(t('chatName'))}"><img src="${SAATHI_FACES.normal}" alt="" width="560" height="680" decoding="async"></button></div>
  <div class="saathi-panel" id="saathiPanel" role="dialog" aria-label="${esc(t('chatName'))}">
    <div class="saathi-head"><img id="saathiFace" src="${SAATHI_FACES.normal}" alt="" width="40" height="40" decoding="async"><div><b id="saathiName">${esc(t('chatName'))}</b><small>${esc(t('chatSub'))}</small></div><button class="saathi-close" id="saathiClose" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="saathi-msgs" id="saathiMsgs"></div>
    <div class="saathi-chips" id="saathiChips">
      <button class="saathi-chip" data-q="${esc(t('chipPrice'))}">${esc(t('chipPrice'))}</button>
      <button class="saathi-chip" data-q="${esc(t('chipDelivery'))}">${esc(t('chipDelivery'))}</button>
      <button class="saathi-chip" data-q="${esc(t('chipSets'))}">${esc(t('chipSets'))}</button>
      <button class="saathi-chip" data-q="${esc(t('chipPoints'))}">${esc(t('chipPoints'))}</button>
      <button class="saathi-chip" data-q="${esc(t('chipFinder'))}">${esc(t('chipFinder'))}</button>
    </div>
    <div class="saathi-input"><input id="saathiText" type="text" placeholder="${esc(t('chatPlaceholder'))}" aria-label="${esc(t('chatPlaceholder'))}" autocomplete="off"><button class="btn small" id="saathiSend">${esc(t('chatSend'))}</button></div>
  </div>`;
}
function saathiInit() {
  const fab = $('#saathiFab'), panel = $('#saathiPanel');
  if (!fab || !panel) return;
  // Complete-edit fix (M6): the conversation survives page changes.
  try {
    const saved = JSON.parse(sessionStorage.getItem('aangan_saathi') || '[]');
    for (const m of saved.slice(-20)) saathiSay(m.html, null, m.mine, true);
  } catch (_) {}
  let greeted = !!$('#saathiMsgs').children.length;
  const toggleChat = () => {
    panel.classList.toggle('open');
    if (panel.classList.contains('open')) {
      if (window.__mascotWave) window.__mascotWave();
      if (!greeted) {
        greeted = true;
        const g = (window.SITE_SETTINGS && (LANG === 'hi' ? window.SITE_SETTINGS.mascot_greeting_hi : window.SITE_SETTINGS.mascot_greeting_en)) || '';
        // Mascot voice variety (2026-12-02): Saathi never greets the same
        // way twice in a row — settings greeting still wins when set.
        saathiSay(esc(g || mascotPick('greet', [t('chatHello'), t('chatHelloB'), t('chatHelloC')])), 'happy');
      }
    }
  };
  fab.addEventListener('click', toggleChat);
  fab.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleChat(); } });
  const mmBtn = $('#mmBtn'); if (mmBtn) mmBtn.addEventListener('click', toggleChat);
  // Fix D1 (2026-12-04): phones also get a Saathi button inside the
  // sticky header — always reachable, never over content. (The floating
  // companion auto-hides whenever content sits beneath it; this button
  // is the guarantee that chat is still one tap away. CSS shows it on
  // phones only.)
  const hdrRight = document.querySelector('header.site .right');
  if (hdrRight && !document.querySelector('.hdr-chat')) {
    const hb = document.createElement('button');
    hb.className = 'hdr-chat'; hb.type = 'button';
    hb.setAttribute('aria-label', t('chatName'));
    // Premium elements (audit A6): the mascot-face circle is out (Saathi
    // sticker in a third place); a quiet chat glyph keeps the D1 guarantee
    // — chat stays one tap away in the sticky header.
    hb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5z"/></svg>';
    hb.addEventListener('click', toggleChat);
    hdrRight.appendChild(hb);
  }
  $('#saathiClose').addEventListener('click', () => panel.classList.remove('open'));
  // Fix round 2026-12-02 (independent check): on phones the FAB sat over
  // the hero paragraph + CTA on the first screen. While the hero is on
  // screen, keep Saathi tucked away; he returns as soon as the hero
  // scrolls past. Pages without a hero keep him visible exactly as before.
  // Rebuild 2026-12-04: same tuck while the shelf builder (live prices)
  // is on screen — the price zone stays mascot-free.
  const tuckTargets = [document.querySelector('.hero'), document.querySelector('#shelfBuilder')].filter(Boolean);
  if (tuckTargets.length && 'IntersectionObserver' in window) {
    const tucked = new Set();
    let lastTucked = false;
    const applyTuck = () => {
      // Phase 1 H1 fix (2026-12-05): the tuck-hide was a PHONE fix (FAB over
      // the hero paragraph). On desktop it hid Saathi for the whole hero —
      // laptop customers had no visible Saathi at all (user-test OCS-9).
      // Desktop: companion stays visible; only proactive bubbles stay
      // suppressed over live prices (body.mascot-tucked, below).
      fab.classList.toggle('comp-hidden', lastTucked && window.innerWidth <= 820);
    };
    const tuckIO = new IntersectionObserver(entries => {
      for (const e of entries) { if (e.isIntersecting) tucked.add(e.target); else tucked.delete(e.target); }
      const isTucked = tucked.size > 0 && !panel.classList.contains('open');
      lastTucked = isTucked;
      applyTuck();
      // Fix D6 (2026-12-04): tucking also kills any visible bubble at
      // once and blocks new proactive bubbles (see say() in mascotInit),
      // so a greeting can never sit over the shelf builder's prices.
      document.body.classList.toggle('mascot-tucked', isTucked);
      if (isTucked) { const b = $('#mcBubble'); if (b) b.classList.remove('show'); }
    });
    tuckTargets.forEach(el => tuckIO.observe(el));
    // Crossing the phone breakpoint re-applies the tuck for the new width.
    window.addEventListener('resize', applyTuck);
  }
  const send = () => { const v = $('#saathiText').value.trim(); if (v) { $('#saathiText').value = ''; saathiAsk(v); } };
  $('#saathiSend').addEventListener('click', send);
  $('#saathiText').addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  document.querySelectorAll('.saathi-chip').forEach(c => c.addEventListener('click', () => saathiAsk(c.dataset.q)));
  mascotInit();
}
function saathiSay(html, face, mine, restore) {
  const box = $('#saathiMsgs'); if (!box) return;
  const d = document.createElement('div');
  d.className = 'saathi-msg ' + (mine ? 'me' : 'bot');
  d.innerHTML = html;
  box.appendChild(d);
  box.scrollTop = box.scrollHeight;
  if (face) { const f = $('#saathiFace'); if (f) f.src = SAATHI_FACES[face] || SAATHI_FACES.normal; }
  if (!restore) {
    try {
      const saved = JSON.parse(sessionStorage.getItem('aangan_saathi') || '[]');
      saved.push({ html, mine: !!mine });
      sessionStorage.setItem('aangan_saathi', JSON.stringify(saved.slice(-20)));
    } catch (_) {}
  }
}
function saathiLinks(list) {
  return list.map(p => `<a href="/p/${esc(p.slug)}">${esc(pName(p))}</a> (${rs(p.price)})`).join(', ');
}
async function saathiAsk(text) {
  saathiSay(esc(text), null, true);
  // Typing bubble (S04) while the answer is prepared.
  const box = $('#saathiMsgs');
  let typing = null;
  if (box && !reducedMotion()) {
    typing = document.createElement('div');
    typing.className = 'saathi-msg bot typing';
    typing.innerHTML = '<span></span><span></span><span></span>';
    box.appendChild(typing); box.scrollTop = box.scrollHeight;
  }
  let loaded = true;
  try { await loadProducts(); } catch (_) { loaded = false; }
  // Founder order 2026-12-02: the site is English-only now — Saathi also
  // answers in English. (Hindi strings remain in I18N, unused.)
  const lang = 'en';
  const a = saathiAnswer(text.toLowerCase(), lang, loaded);
  if (typing) { await new Promise(r => setTimeout(r, 350)); typing.remove(); }
  saathiSay(a.html, a.face);
}
function saathiAnswer(q, lang, loaded) {
  const tt = (k) => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
  const has = (...ws) => ws.some(w => q.includes(w));
  // R8 fix: no hardcoded fallback prices — every number Saathi quotes
  // comes from the live catalogue/config (PRICING). If it has not loaded,
  // price-bearing answers say so honestly instead of quoting stale numbers.
  const P = PRICING;
  const prices = PRODUCTS.map(p => p.price).filter(v => v > 0);
  const lo = prices.length ? Math.min(...prices) : 0, hi = prices.length ? Math.max(...prices) : 0;
  if (has('hello', 'namaste', 'नमस्ते', 'हैलो') || /(^|\s)(hi|hey)(\s|!|\.|$)/.test(q)) return { html: esc(tt('chatGreet')), face: 'happy' };
  // Complete-edit fix (C2): delivery is checked BEFORE price — "Delivery
  // charges?" used to fall into the price answer in both languages.
  if (has('delivery', 'shipping', 'ship', 'डिलीवरी', 'भेज', 'पहुँच', 'courier', 'कूरियर', 'charges', 'शुल्क')) {
    if (!P) return { html: esc(tt('chatPriceDown')), face: 'sorry' };
    return { html: esc(tt('chatDeliveryAns')(rs(P.localShipping), rs(P.indiaShipping))), face: 'normal' };
  }
  if (has('price', 'cost', 'daam', 'keemat', 'kimat', 'कीमत', 'दाम', 'कितने', 'कितना', 'rate', 'रेट')) {
    if (!loaded || !prices.length) return { html: esc(tt('chatPriceDown')), face: 'sorry' };
    return { html: esc(tt('chatPriceAns')(rs(lo), rs(hi), rs(P.set3), rs(P.set4), rs(P.set5))) + ` <a href="/shop.html">${esc(tt('shopAll'))}</a>`, face: 'normal' };
  }
  if (has('set', 'सेट', 'combo', 'कॉम्बो', 'bundle', 'saver', 'बचत')) {
    if (!P) return { html: esc(tt('chatPriceDown')), face: 'sorry' };
    return { html: esc(tt('chatSetsAns')(rs(P.single), rs(P.set3), rs(P.set4), rs(P.set5), rs(3 * P.single - P.set3), rs(4 * P.single - P.set4), rs(5 * P.single - P.set5))), face: 'happy' };
  }
  if (has('point', 'पॉइंट', 'mitti', 'मिट्टी पॉइंट', 'reward', 'club')) {
    const pc = pointsCfg();
    if (!pc) return { html: esc(tt('chatPriceDown')), face: 'sorry' };
    return { html: esc(tt('chatPointsAns')(pc)), face: 'normal' };
  }
  if (has('plant', 'पौधा', 'soil', 'saucer', 'तश्तरी', 'stand', 'स्टैंड', 'include', 'शामिल'))
    return { html: esc(tt('chatPotOnlyAns')), face: 'normal' };
  if (has('size', 'साइज़', 'आकार', 'inch', 'इंच', 'cm', 'बड़ा', 'छोटा', 'big', 'small'))
    return { html: esc(tt('chatSizeAns')), face: 'normal' };
  if (has('handi', 'हांडी')) {
    const list = PRODUCTS.filter(p => p.categorySlug === 'handi-pots').slice(0, 3);
    if (list.length) return { html: tt('chatHandiAns')(saathiLinks(list)), face: 'happy' };
  }
  if (has('finder', 'quiz', 'suggest', 'सुझाव', 'कौन सा', 'kaun sa', 'which pot', 'choose', 'चुनने', 'help me'))
    return { html: esc(tt('chatFinderAns')) + ` <a href="/finder.html">${esc(tt('finderNav'))}</a>`, face: 'happy' };
  for (const [space, words] of Object.entries(SPACE_WORDS)) {
    if (has(...words)) {
      const list = PRODUCTS.filter(p => (p.spaces || []).includes(space) && p.availability === 'in_stock').slice(0, 3);
      if (list.length) {
        const spaceName = (I18N[lang].spaces && I18N[lang].spaces[space]) || tSpace(space);
        const ans = space === 'gifting' ? tt('chatGiftAns')(saathiLinks(list)) : tt('chatSpaceAns')(spaceName, saathiLinks(list));
        return { html: ans + ` <a href="/shop.html?space=${space}">${esc(tt('finderSeeAll'))}</a>`, face: 'happy' };
      }
    }
  }
  if (has('order', 'ऑर्डर', 'कैसे', 'how to', 'how do', 'खरीद', 'track', 'ट्रैक', 'buy'))
    return { html: esc(tt('chatOrderAns')) + ` <a href="/track.html">${esc(tt('track'))}</a>`, face: 'normal' };
  return { html: esc(mascotPick('fallback', [tt('chatFallback'), tt('chatFallbackB')])) + ` <a href="/finder.html">${esc(tt('finderNav'))}</a>`, face: 'sorry' };
}

// ---------- Live mascot engine (Saathi character, 2026-12-02) ----------
// Founder rules in code: (1) VARIETY — lines/reactions rotate by context,
// never the same twice in a row; (2) NO IRRITATION — proactive bubbles are
// capped (max 2/session, 60s+ apart), checkout page stays silent, the
// mascot can be hidden to a mini button, reduced-motion = still;
// (3) HONEST SALES HELP — suggestions point to the Pot Finder, saver sets
// and real help only, never fake urgency/stock/reviews; (4) SELECTIVE —
// big moments only where they belong (hero plant-grow on home, peek at
// one heading), the companion itself stays small; (5) cute, not childish.
function mascotPick(pool, lines) {
  const clean = (lines || []).filter(Boolean);
  if (!clean.length) return '';
  if (clean.length === 1) return clean[0];
  let last = -1;
  try { last = Number(sessionStorage.getItem('aangan_mascot_last_' + pool)); } catch (_) {}
  let i = Math.floor(Math.random() * clean.length);
  if (i === last) i = (i + 1) % clean.length;
  try { sessionStorage.setItem('aangan_mascot_last_' + pool, String(i)); } catch (_) {}
  return clean[i];
}
function mascotInit() {
  const comp = $('#saathiFab'), stage = $('#mcStage'), panel = $('#saathiPanel');
  if (!comp || !stage || !panel) return;
  const idle = $('#mcIdle'), sleep = $('#mcSleep');
  const bubble = $('#mcBubble'), mini = $('#mascotMini');
  const reduced = reducedMotion();
  // Visual premium round 2026-12-06: march.webm/wave.webm had a pure-black
  // background baked in (VP9, no alpha — founder saw a black box behind
  // Saathi). Videos removed; march/wave are now CSS motion classes on the
  // transparent idle webp. Same locked character, no box, less download.

  const path = location.pathname.replace(/\.html$/, '') || '/';
  const pageType = path === '/' ? 'home' : path.includes('cart') ? 'cart' : path.includes('shop') ? 'shop'
    : (path.includes('product') || path.startsWith('/p/')) ? 'product' : path.includes('finder') ? 'finder'
    : path.includes('track') ? 'track' : path.includes('account') ? 'account' : 'info';
  // Rebuild 2026-12-04: product pages are buy zones — Saathi parks small
  // and still there too (price/CTA zone stays mascot-free).
  const quiet = pageType === 'cart' || pageType === 'product'; // paisa wala pal = bilkul shaant
  // Phase-3 FIX D6: cart par Saathi chhota + kone me parked (CSS .comp-quiet
  // + onScroll pin) — scroll par text ke upar kabhi nahi chalta.
  if (quiet) comp.classList.add('comp-quiet');
  // Fix D1 (2026-12-04): on phones the companion never walks across the
  // screen and never sits over content. In buy zones (shop / product /
  // cart / finder) it parks away completely and only the small round
  // chat button stays; elsewhere it stays small in the bottom-right
  // corner (CSS) and fades while the page scrolls.
  const isPhone = () => window.innerWidth <= 820;
  const buyZone = ['shop', 'product', 'cart', 'finder'].includes(pageType);
  const demo = new URLSearchParams(location.search).get('saathi');
  const hr = new Date().getHours();
  // Fix D3 (2026-12-04): quiet pages (cart/product) get NO night state at
  // all — no sleep pose, no Zzz loop. The mascot there is fully static.
  const night = !quiet && (demo === 'night' ? true : demo === 'day' ? false : (hr >= 22 || hr < 6));
  if (night) comp.classList.add('night');

  // Hidden preference: collapsed mini button keeps chat one tap away.
  let hidden = false;
  try { hidden = localStorage.getItem('aangan_mascot_hidden') === '1'; } catch (_) {}
  // Fix D1: `parked` = phone buy-zone auto-park (not a saved preference —
  // the restore button brings Saathi back, and that choice is respected).
  let parked = isPhone() && buyZone;
  let userRestored = false;
  const applyHidden = () => {
    const off = hidden || parked;
    comp.style.display = off ? 'none' : '';
    if (mini) mini.classList.toggle('show', off);
  };
  applyHidden();
  const hideBtn = $('#mcHide');
  if (hideBtn) hideBtn.addEventListener('click', e => {
    e.stopPropagation();
    hidden = true;
    try { localStorage.setItem('aangan_mascot_hidden', '1'); } catch (_) {}
    applyHidden();
  });
  const restoreBtn = $('#mmRestore');
  if (restoreBtn) restoreBtn.addEventListener('click', () => {
    hidden = false;
    parked = false;
    userRestored = true;
    try { localStorage.removeItem('aangan_mascot_hidden'); } catch (_) {}
    applyHidden();
  });

  // Fix D1 (2026-12-04): smart auto-hide on phones. A fixed companion
  // would otherwise sit over whatever scrolls beneath it (headings,
  // qty buttons, product photos). So: whenever Saathi's (or the mini
  // button's) box intersects real content, he fades out completely and
  // stops intercepting taps; he returns the moment the corner is clear.
  // Chat is never lost — the sticky-header Saathi button (saathiInit)
  // is always there on phones.
  // Phase 1 M3 fix (2026-12-05): .card added — the card size line (.sz) and
  // pot-only line are plain divs that were NOT in this list, so the mini
  // button could sit over a card's size text on phone shop (user-test M3).
  const CONTENT_SEL = 'button, a, input, select, textarea, h1, h2, h3, h4, p, li, td, label, .price, img, .tl-step, .sprout-wrap, .card';
  function clearCheck() {
    if (panel.classList.contains('open')) {
      comp.classList.remove('comp-under'); if (mini) mini.classList.remove('comp-under'); return;
    }
    // Visual premium round 2026-12-06 (checker LOW-5): on desktop the
    // walking companion now also fades — but only over interactive
    // elements (buttons/links/inputs), so he never sits on a CTA while
    // staying visible over plain content.
    const sel = isPhone() ? CONTENT_SEL : 'button, a, input, select, textarea, .sticky-buy';
    const el = (hidden || parked) ? mini : comp;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    let blocked = false;
    for (const o of document.querySelectorAll(sel)) {
      if (o === el || el.contains(o) || o.contains(el)) continue;
      if (o.closest('header.site, .strip, .saathi-panel, .toast, .sticky-buy')) continue;
      const q = o.getBoundingClientRect();
      if (!q.width || !q.height) continue;
      const ix = Math.min(r.right, q.right) - Math.max(r.left, q.left);
      const iy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
      if (ix > 2 && iy > 2) { blocked = true; break; }
    }
    comp.classList.toggle('comp-under', blocked);
    if (mini) mini.classList.toggle('comp-under', blocked);
  }
  setInterval(clearCheck, 1200);

  // Visual premium round 2026-12-06: when the footer (with its own Saathi)
  // is on screen, the floating companion dims so two Saathis never compete.
  try {
    const foot = document.querySelector('footer.site');
    if (foot && 'IntersectionObserver' in window) {
      new IntersectionObserver(es => {
        es.forEach(e => comp.classList.toggle('comp-footer', e.isIntersecting));
      }, { threshold: 0.12 }).observe(foot);
    }
  } catch (_) {}

  let state = 'idle', dir = 1, lastY = window.scrollY || 0, stopTimer = null, bubbleTimer = null, waveTimer = null;
  const show = el => { if (el) el.style.opacity = '1'; };
  const hide = el => { if (el) el.style.opacity = '0'; };
  function setState(s) {
    if (state === s) return;
    state = s;
    [idle, sleep].forEach(hide);
    stage.classList.remove('mc-marching', 'mc-waving');
    if (s === 'idle') show(idle);
    if (s === 'sleep') show(sleep);
    if (s === 'march') { show(idle); if (!reduced) stage.classList.add('mc-marching'); }
    if (s === 'wave') { show(idle); if (!reduced) stage.classList.add('mc-waving'); }
  }
  if (night) setState('sleep');

  // Proactive bubbles: capped hard so Saathi never irritates.
  const bubbleCount = () => { try { return Number(sessionStorage.getItem('aangan_mascot_bubbles') || 0); } catch (_) { return 0; } };
  const lastBubbleAt = () => { try { return Number(sessionStorage.getItem('aangan_mascot_bubble_at') || 0); } catch (_) { return 0; } };
  function say(text, ms, proactive) {
    if (!bubble || hidden) return;
    if (proactive) {
      // Fix D6 (2026-12-04): no proactive bubble while Saathi is tucked
      // away for the hero / shelf builder — a bubble must never cover
      // live prices.
      if (quiet || night || panel.classList.contains('open') || document.body.classList.contains('mascot-tucked')) return;
      if (bubbleCount() >= 2) return;
      if (Date.now() - lastBubbleAt() < 60000) return;
      try {
        sessionStorage.setItem('aangan_mascot_bubbles', String(bubbleCount() + 1));
        sessionStorage.setItem('aangan_mascot_bubble_at', String(Date.now()));
      } catch (_) {}
    }
    bubble.textContent = text;
    bubble.classList.add('show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove('show'), ms || 3200);
  }

  function playWave() {
    if (hidden || night || reduced) return;
    setState('wave');
    clearTimeout(waveTimer);
    waveTimer = setTimeout(() => { if (state === 'wave') setState('idle'); }, 1650);
  }
  window.__mascotWave = playWave;

  // Hero plant-grow (home only): the plant on Saathi's head grows with scroll.
  const plant = document.querySelector('.grow-plant');
  if (plant && reduced) plant.style.transform = 'scale(0.9)';

  // Premium round 2026-12-05 (mascot budget): the heading peek is removed —
  // Saathi appears in at most 5 places (quiz host, care, empty states,
  // order success, 404) plus the one floating chat entry.

  let ticking = false;
  let scrollFadeTimer = null;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY || 0;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, y / max));
      if (plant && !reduced) plant.style.transform = 'scale(' + (0.55 + p * 0.57).toFixed(3) + ')';
      // Fix D1: on phones Saathi (and the mini button) fade while the
      // page is scrolling, so text and buttons underneath stay readable;
      // full opacity returns shortly after scrolling stops.
      if (isPhone() && !reduced) {
        comp.classList.add('comp-scrolling');
        if (mini) mini.classList.add('comp-scrolling');
        clearTimeout(scrollFadeTimer);
        scrollFadeTimer = setTimeout(() => {
          comp.classList.remove('comp-scrolling');
          if (mini) mini.classList.remove('comp-scrolling');
          clearCheck();
        }, 700);
      }
      clearCheck();
      if (hidden || reduced) { lastY = y; return; }
      const panelOpen = panel.classList.contains('open');
      if (night) { comp.style.transform = isPhone() ? '' : 'translateX(12px)'; lastY = y; return; }
      // Phase-3 FIX D6: checkout par walk band — kone me shaant baitha rahe.
      if (quiet) { comp.style.transform = isPhone() ? '' : 'translateX(12px)'; lastY = y; return; }
      // Fix D1: phones never walk — CSS parks Saathi small in the
      // bottom-right corner (safe-area aware), off the content.
      if (isPhone()) { comp.style.transform = ''; lastY = y; return; }
      const cw = comp.offsetWidth || 104;
      const range = Math.max(0, window.innerWidth - cw - 24);
      const x = 12 + p * range;
      const dy = y - lastY;
      if (dy > 2) dir = 1; else if (dy < -2) dir = -1;
      lastY = y;
      comp.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
      stage.style.transform = 'scaleX(' + dir + ')';
      if (bubble) {
        bubble.classList.toggle('edge-l', x < 120);
        bubble.classList.toggle('edge-r', x > window.innerWidth - cw - 120);
      }
      if (quiet || panelOpen) { if (state === 'march') setState('idle'); return; }
      if (state !== 'wave') {
        if (Math.abs(dy) > 0) setState('march');
        clearTimeout(stopTimer);
        stopTimer = setTimeout(() => { if (state === 'march') setState('idle'); }, 420);
      }
      maybeSuggest(y);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  // Fix D1: crossing the phone breakpoint re-evaluates the buy-zone park
  // (unless the visitor personally restored Saathi).
  window.addEventListener('resize', () => {
    if (!userRestored) {
      const want = isPhone() && buyZone;
      if (want !== parked) { parked = want; applyHidden(); }
    }
    clearCheck();
  });
  clearCheck();
  onScroll();

  // Desktop hover: a gentle lean toward the cursor (never on touch).
  if (window.matchMedia('(hover: hover)').matches && !reduced && !night) {
    comp.addEventListener('mousemove', e => {
      const r = comp.getBoundingClientRect();
      const rel = (e.clientX - (r.left + r.width / 2)) / r.width;
      stage.style.transform = 'scaleX(' + dir + ') rotate(' + (rel * 9).toFixed(2) + 'deg)';
    });
    comp.addEventListener('mouseleave', () => { stage.style.transform = 'scaleX(' + dir + ')'; });
  }

  // Greeting + suggestion bubbles (variety pools, honest help only).
  const firstVisit = (() => { try { return !localStorage.getItem('aangan_mascot_seen'); } catch (_) { return true; } })();
  const greetFirst = [
    'Namaste! I am Saathi — tap me if you need help choosing a pot.',
    'Hello! Saathi here, the pot who lives in this aangan. Ask me anything.',
    'Namaste! First time here? I can help you find the right pot.',
  ];
  const greetReturn = [
    'Welcome back! Good to see you again.',
    'Namaste again! Shall we find your next pot?',
    'You are back! The aangan missed you.',
  ];
  const suggestions = {
    home: ['Sets of 3, 4 or 5 pots ship free — tap me and I will show the math.', 'Not sure where to start? The Pot Finder takes 4 quick taps.'],
    shop: ['Too many choices? The Pot Finder narrows it down in 4 taps.', 'Saver sets ship free — mix any designs at the base price.'],
    product: ['Size is printed right below — check it before you order.', 'Want a second opinion? Ask me in chat.'],
    finder: ['Answer 4 quick taps — I will line up pots that fit.', 'No wrong answers here — pick what feels right.'],
    track: ['Your order number is all you need here. I can help in chat too.'],
    account: ['Your Mitti Points live here — 10 points on every pot.'],
    info: ['Questions about delivery or returns? Tap me — I know the pages.'],
  };
  let greeted = false, suggested = false;
  const pageStart = Date.now();
  setTimeout(() => {
    if (greeted || hidden) return;
    greeted = true;
    say(mascotPick('bubbleGreet', firstVisit ? greetFirst : greetReturn), 3600, true);
    try { localStorage.setItem('aangan_mascot_seen', '1'); } catch (_) {}
  }, 6000);
  function maybeSuggest(y) {
    if (suggested || quiet || night || hidden) return;
    if (Date.now() - pageStart < 25000 || y < 600) return;
    const pool = suggestions[pageType];
    if (!pool) return;
    suggested = true;
    say(mascotPick('suggest_' + pageType, pool), 4200, true);
  }
}
