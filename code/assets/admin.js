// AANGAN Admin OS (Phase 3) — vanilla JS over /api/v2/admin/*.
// The whole surface stays behind the Phase-1 auth: if the API answers 403
// (ADMIN_ENABLED off) this page shows the switched-off notice, exactly like
// the public site does. Tokens live in sessionStorage only.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rsP = p => 'Rs ' + (Number(p) / 100).toLocaleString('en-IN');
const fmtD = t => t ? new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
let ADMIN = null, SECTION = 'dashboard';

const api = async (path, opts = {}) => {
  const r = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sessionStorage.getItem('aangan_admin') || ''), ...(opts.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; e.code = j.error && j.error.code; throw e; }
  return j;
};
const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body || {}) });

function offPage(msg) {
  $('#app').innerHTML = `<div class="panel" style="max-width:560px;margin:60px auto;text-align:center">
    <h1>Admin is switched off</h1><p>${esc(msg || 'The admin area is disabled. It opens only when ADMIN_ENABLED is set and the founder has created admin accounts through the secure setup — never a shared test code.')}</p>
    <p><a class="btn ghost" href="/">Back to the shop</a></p></div>`;
}
function loginPage(err) {
  $('#app').innerHTML = `<div class="panel" style="max-width:460px;margin:60px auto">
    <h1 style="text-align:center">AANGAN Admin</h1>
    ${err ? `<div class="err">${esc(err)}</div>` : ''}
    <label class="f">Email</label><input id="em" type="text" autocomplete="username">
    <label class="f">Password</label><input id="pw" type="password" autocomplete="current-password">
    <p style="margin-top:16px"><button class="btn" style="width:100%" onclick="doLogin()">Sign in</button></p></div>`;
}
window.doLogin = async () => {
  try {
    const r = await fetch('/api/v2/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('#em').value.trim(), password: $('#pw').value }) });
    const j = await r.json();
    if (!r.ok) { if (r.status === 403) return offPage(); throw new Error((j.error && j.error.message) || 'Login failed'); }
    sessionStorage.setItem('aangan_admin', j.token); ADMIN = j.admin; shell();
  } catch (e) { loginPage(e.message); }
};
window.signOut = async () => { try { await post('/api/v2/admin/logout'); } catch (_) {} sessionStorage.removeItem('aangan_admin'); location.reload(); };

const SECTIONS = [['dashboard', 'Dashboard'], ['orders', 'Orders'], ['catalogue', 'Catalogue & Inventory'], ['customers', 'Customers'], ['offers', 'Points & Offers'], ['announcements', 'Announcements'], ['creators', 'Creators'], ['tickets', 'Support Tickets'], ['whatsapp', 'WhatsApp'], ['auditlog', 'Audit Log'], ['settings', 'Settings']];
function shell() {
  $('#app').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap">
    <h1 style="margin:0">AANGAN Admin</h1><p style="margin:0">${esc(ADMIN.name)} · <span class="tag">${esc(ADMIN.role)}</span> <a href="#" onclick="signOut();return false">Sign out</a></p></div>
    <div class="adminnav">${SECTIONS.map(([k, n]) => `<button class="${SECTION === k ? 'on' : ''}" onclick="go('${k}')">${n}</button>`).join('')}</div>
    <div id="sec"><p>Loading…</p></div>`;
  render();
}
window.go = k => { SECTION = k; shell(); };
async function render() {
  try { await ({ dashboard: vDashboard, orders: vOrders, catalogue: vCatalogue, customers: vCustomers, offers: vOffers, announcements: vAnnouncements, creators: vCreators, tickets: vTickets, whatsapp: vWhatsapp, auditlog: vAuditLog, settings: vSettings })[SECTION](); }
  catch (e) { if (e.status === 401) { sessionStorage.removeItem('aangan_admin'); loginPage('Session expired — sign in again.'); } else if (e.status === 403) offPage(); else $('#sec').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
}

// ---------------- Dashboard ----------------
async function vDashboard() {
  const d = await api('/api/v2/admin/dashboard');
  const low = d.low_stock.length ? `<div class="adm-wrap"><table class="adm"><tr><th>SKU</th><th>Design</th><th>Available</th><th>Threshold</th></tr>${d.low_stock.map(x => `<tr><td>${esc(x.sku)}</td><td>${esc(x.creative_name)}</td><td>${x.available}</td><td>${x.low_stock_threshold}</td></tr>`).join('')}</table></div>` : '<p>Nothing at or below its threshold.</p>';
  const vendorPending = (d.vendor_pending || []).length ? `<div class="panel" style="margin-top:14px"><h3>Vendor confirmation baki hai (${d.vendor_pending.length})</h3>
    <p style="font-size:.88rem;color:var(--muted)">In orders ka payment tabhi verify hoga jab vendor confirm kare. Order kholkar "Vendor confirmed" dabayein.</p>
    ${d.vendor_pending.map(o => `<p style="font-size:.9rem"><b>${esc(o.order_number)}</b> · ${esc(o.customer_name_snapshot)} · ${esc(o.phone_snapshot)} · ${rsP(o.total_paise)} · ${fmtD(o.created_at)} <button class="btn small" onclick="goOrder('${o.id}')">Open</button></p>`).join('')}</div>` : '';
  const refundsPending = (d.refunds_pending || []).length ? `<div class="panel" style="margin-top:14px"><h3>Refund paisa bhejna baki hai (${d.refunds_pending.length})</h3>
    ${d.refunds_pending.map(r => `<p style="font-size:.9rem"><b>${esc(r.order_number)}</b> · ${rsP(r.amount_paise)} · ${esc(r.scope)}${r.status === 'failed' ? ' · <b style="color:var(--danger)">FAILED — dobara bhejein</b>' : ''} · ${fmtD(r.initiated_at)} <button class="btn small" onclick="goOrder('${r.order_id}')">Open</button></p>`).join('')}</div>` : '';
  const stale = (d.stale_shipped || []).length ? `<div class="panel" style="margin-top:14px"><h3>5 din se raste me hai — delivered nahi hua (${d.stale_shipped.length})</h3>
    ${d.stale_shipped.map(o => `<p style="font-size:.9rem"><b>${esc(o.order_number)}</b> · ${esc(o.customer_name_snapshot)} · ${esc(o.phone_snapshot)} · ${esc(o.carrier || '')} ${esc(o.tracking_ref || '')} · dispatched ${fmtD(o.dispatched_at)} <button class="btn small" onclick="goOrder('${o.id}')">Open</button></p>`).join('')}</div>` : '';
  $('#sec').innerHTML = `
  <div class="kpi">
    <div class="panel"><span>Today's orders</span><br><b>${d.today.orders}</b></div>
    <div class="panel"><span>Collected today (paid)</span><br><b>${esc(d.today.collected.display)}</b><br><span style="font-size:.85rem;color:var(--muted)">Booked (incl. unpaid): ${esc(d.today.revenue.display)}</span></div>
    <div class="panel"><span>Pending payments</span><br><b>${d.pending.payments}</b></div>
    <div class="panel"><span>Pending QC</span><br><b>${d.pending.qc}</b></div>
    <div class="panel"><span>Ready to dispatch</span><br><b>${d.pending.dispatch}</b></div>
    <div class="panel"><span>Open support tickets</span><br><b>${d.open_tickets ?? 0}</b></div>
    <div class="panel"><span>WhatsApp failures</span><br><b>${d.whatsapp_failures}</b></div>
    <div class="panel"><span>Messages waiting (queued)</span><br><b>${d.whatsapp_queued ?? 0}</b><br><span style="font-size:.85rem;color:var(--muted)">${d.whatsapp_sender_configured ? 'Sender connected' : 'Sender not connected yet — jobs wait here, none are dropped'}</span></div>
    <div class="panel"><span>Last automatic sweep</span><br><b style="font-size:1rem">${d.last_sweep_at ? fmtD(d.last_sweep_at) : 'never'}</b><br><span style="font-size:.85rem;color:var(--muted)">${d.vendor_mode ? 'Vendor stock mode' : 'Counted stock mode'}</span><br><button class="btn small" style="margin-top:8px" onclick="runSweep(this)">Run sweep now</button> <span id="sweepmsg" style="font-size:.85rem"></span></div>
  </div>
  ${vendorPending}${refundsPending}${stale}
  <div class="panel" style="margin-top:14px"><h3>Mitti Points liability</h3>
    <p>Outstanding: <b>${d.points_liability.points} points (${esc(d.points_liability.display)})</b> · Pause line: Rs ${d.points_liability.pause_line_rs} · Issuance ${d.points_liability.issuance_paused ? '<b>PAUSED</b>' : 'running'}${d.points_liability.over_line ? ' — <b>over the line: the sweeper pauses issuance automatically.</b>' : ''}</p>
    <p style="font-size:.88rem;color:var(--muted)">ROLLING-5 live window: ${d.rolling5_live.window_orders} completed orders · goods Rs ${d.rolling5_live.sumG_rs.toLocaleString('en-IN')} · offers Rs ${d.rolling5_live.sumO_rs.toLocaleString('en-IN')} · ratio ${(d.rolling5_live.ratio * 100).toFixed(2)}% (cap 5%)</p></div>
  <div class="panel" style="margin-top:14px"><h3>Low stock</h3>${low}</div>`;
}
window.goOrder = async (id) => { SECTION = 'orders'; shell(); setTimeout(() => orderDetail(id), 350); };

// ---------------- Orders ----------------
const FLOW = ['stock_reserved', 'stock_verified', 'picking', 'qc_pending', 'packed', 'dispatch_ready', 'shipped', 'out_for_delivery', 'delivered'];
async function vOrders() {
  const q = new URLSearchParams(location.hash.slice(1));
  const d = await api('/api/v2/admin/orders?limit=100' + (q.get('payment') ? '&payment=' + q.get('payment') : '') + (q.get('fulfilment') ? '&fulfilment=' + q.get('fulfilment') : '') + (q.get('q') ? '&q=' + encodeURIComponent(q.get('q')) : ''));
  $('#sec').innerHTML = `<p>${d.total} order(s). Click an order for its full record — items, QC gate, dispatch and refund all live there. <button class="btn small" onclick="downloadCsv('orders')">Orders CSV</button></p>
  <p style="display:flex;gap:8px;flex-wrap:wrap"><input id="oq" type="text" placeholder="Search order number / name / phone" value="${esc(q.get('q') || '')}" style="flex:1;min-width:200px"><button class="btn small" onclick="orderSearch()">Search</button></p>
  <div class="adm-wrap"><table class="adm"><tr><th>Order</th><th>Customer</th><th>Total</th><th>Order</th><th>Payment</th><th>Fulfilment</th><th>Placed</th></tr>
  ${d.orders.map(o => `<tr style="cursor:pointer" onclick="orderDetail('${o.id}')"><td><b>${esc(o.order_number)}</b></td><td>${esc(o.customer_name_snapshot)}<br><span style="color:var(--muted)">${esc(o.phone_snapshot)}</span></td><td>${esc(o.total.display)}</td><td>${esc(o.status_order)}</td><td>${esc(o.status_payment)}</td><td>${esc(o.status_fulfilment)}</td><td>${fmtD(o.created_at)}</td></tr>`).join('')}</table></div>
  <div id="od"></div>`;
}
window.orderSearch = () => { location.hash = 'q=' + encodeURIComponent($('#oq').value.trim()); vOrders(); };
window.orderDetail = async (id) => {
  const d = await api('/api/v2/admin/orders?id=' + id);
  const o = d.order;
  const next = FLOW[FLOW.indexOf(o.status_fulfilment) + 1];
  const items = d.items.filter(i => i.line_type !== 'set_member').map(i => `<tr><td>${esc(i.name_snapshot)}</td><td>${esc(i.line_type)}</td><td>${i.qty}</td><td>${rsP(i.unit_price_paise)}</td></tr>`).join('');
  const members = d.items.filter(i => i.line_type === 'set_member').map(i => `<span class="tag">${esc(i.name_snapshot)} (in set)</span>`).join(' ');
  const timeline = d.timeline.map(h => `<tr><td>${esc(h.axis)}</td><td>${esc(h.from_state || '—')} → <b>${esc(h.to_state)}</b></td><td>${esc(h.actor)}</td><td>${fmtD(h.created_at)}</td></tr>`).join('');
  const qc = d.qc.map(x => `<p style="font-size:.88rem">${x.passed ? '✅ Passed' : '❌ Not passed'} · ${x.photo_refs.length} photo(s) · packing evidence ${x.packing_evidence_ref ? '✓' : '—'} · by ${esc(x.checked_by)} · ${fmtD(x.checked_at)}</p>`).join('') || '<p style="font-size:.88rem">No QC recorded yet. Packing stays BLOCKED until a passed QC with at least 3 photos + packing evidence exists.</p>';
  const refunds = (d.refunds || []).map(rf => `<p style="font-size:.88rem">${rsP(rf.amount_paise)} · ${esc(rf.scope)} · <b>${esc(rf.status)}</b> · ${fmtD(rf.initiated_at)}${rf.provider_ref ? ' · ref ' + esc(rf.provider_ref) : ''}
    ${rf.status === 'initiated' ? `<input id="rfref-${rf.id}" type="text" placeholder="UPI/bank ref" style="width:150px;display:inline-block"> <button class="btn small" onclick="markRefundSent('${o.id}','${rf.id}')">Paisa bhej diya</button>` : ''}</p>`).join('');
  const cancellable = o.status_order !== 'cancelled' && ['pending', 'verification_pending'].includes(o.status_payment);
  $('#od').innerHTML = `<div class="drawer"><h3>${esc(o.order_number)} — ${esc(o.total.display)}</h3>
    <p>${esc(o.customer_name_snapshot)} · ${esc(o.phone_snapshot)} · ${esc(o.fulfilment)}${o.pincode ? ' · PIN ' + esc(o.pincode) : ''}<br>
    <span style="font-size:.88rem;color:var(--muted)">${esc((o.address_snapshot || {}).address || '')}</span></p>
    <div class="adm-wrap"><table class="adm"><tr><th>Item</th><th>Type</th><th>Qty</th><th>Unit</th></tr>${items}</table></div><p>${members}</p>
    <p style="font-size:.9rem">Goods ${esc(o.goods.display)} · Delivery ${esc(o.shipping.display)} · Savings ${esc(o.discount.display)} · Seed packets: ${o.seed_packets}${o.vendor_confirmed_at ? ` · <b>Vendor confirmed</b> ${fmtD(o.vendor_confirmed_at)} by ${esc(o.vendor_confirmed_by || '')}` : ''}</p>
    <h4>Timeline</h4><div class="adm-wrap"><table class="adm"><tr><th>Axis</th><th>Change</th><th>Actor</th><th>When</th></tr>${timeline}</table></div>
    <h4>QC</h4>${qc}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0">
      ${!o.vendor_confirmed_at && o.status_order !== 'cancelled' ? `<button class="btn small" onclick="act('${o.id}','vendor_confirm')">Vendor confirmed</button>` : ''}
      ${o.status_payment === 'pending' || o.status_payment === 'verification_pending' ? `<button class="btn small" onclick="act('${o.id}','verify_payment')">Verify payment</button>` : ''}
      ${next ? `<button class="btn small" onclick="advanceFlow('${o.id}','${next}')">${next === 'shipped' ? 'Dispatch (needs courier + tracking)' : 'Move to: ' + next.replace(/_/g, ' ')}</button>` : ''}
      ${FLOW.indexOf(o.status_fulfilment) > 0 && !['shipped', 'out_for_delivery', 'delivered'].includes(o.status_fulfilment) ? `<button class="btn small" onclick="act('${o.id}','step_back')">Ek step peeche</button>` : ''}
      ${o.status_payment === 'paid' && o.status_fulfilment === 'stock_reserved' ? `<button class="btn small" onclick="if(confirm('Confirm undo karein? Payment pending ho jayega aur points wapas ho jayenge.'))act('${o.id}','undo_confirm')">Undo confirm</button>` : ''}
      ${o.status_fulfilment === 'delivered' ? `<button class="btn small" onclick="act('${o.id}','close')">Close order</button>` : ''}
      ${cancellable ? `<button class="btn cancel-order" onclick="if(confirm('Ye order cancel karein? Customer ko points wapas mil jayenge.'))act('${o.id}','cancel')">Cancel order</button>` : ''}
      ${o.status_payment === 'paid' || o.status_payment === 'partially_refunded' ? `<button class="btn small" onclick="act('${o.id}','replacement')">Free replacement bhejo</button>` : ''}
      <button class="btn small" onclick="copyVendorMsg()">Vendor ko bhejne wala message copy karo</button>
      <button class="btn small" onclick="printInvoice()">Invoice / packing slip print</button>
    </div>
    <div class="drawer"><h4>Refund</h4>
      ${refunds || '<p style="font-size:.88rem">No refunds yet.</p>'}
      ${o.status_payment === 'paid' || o.status_payment === 'partially_refunded' ? `<p style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label>Amount Rs (blank = full remaining) <input id="rfamt" type="number" min="1" style="width:130px"></label><button class="btn small" onclick="refundFlow('${o.id}')">Initiate refund</button></p>` : ''}
    </div>
    <div class="drawer"><h4>Address / phone correction (dispatch se pehle)</h4>
      <label class="f">Address</label><textarea id="edAddr" rows="2">${esc((o.address_snapshot || {}).address || '')}</textarea>
      <label class="f">Pincode</label><input id="edPin" type="text" value="${esc(o.pincode || '')}" style="width:120px">
      <label class="f">Phone</label><input id="edPhone" type="text" value="${esc(o.phone_snapshot || '')}" style="width:160px">
      <p style="margin-top:8px"><button class="btn small" onclick="saveAddress('${o.id}')">Save correction</button></p></div>
    <div class="drawer"><h4>Tracking correction</h4>
      <p style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label>Courier <input id="trCarrier" type="text" style="width:150px"></label><label>Tracking ref <input id="trRef" type="text" style="width:180px"></label><button class="btn small" onclick="saveTracking('${o.id}')">Save tracking</button></p></div>
    <div class="drawer"><h4>Record QC (before packing)</h4>
      <label class="f">Photos of the exact pieces (at least 3)</label><input type="file" id="qcf" accept="image/*" multiple>
      <label class="f">Packing evidence photo</label><input type="file" id="qcp" accept="image/*">
      <label style="display:block;margin:8px 0"><input type="checkbox" id="qcpass" checked> QC passed</label>
      <button class="btn small" onclick="submitQc('${o.id}')">Save QC record</button> <span id="qcmsg"></span></div>
    <div id="amsg"></div></div>`;
  window._orderId = id;
  window._orderDetail = d;
};
window.markRefundSent = (orderId, refundId) => act(orderId, 'refund_mark_sent', { refundId, status: 'processed', providerRef: ($('#rfref-' + refundId) || {}).value || '' });
// Phase-3 admin: printable invoice / packing slip from the loaded order
// detail (real order data only; seller/GSTIN lines appear only when the
// founder has filled them in Settings — nothing invented).
window.printInvoice = async () => {
  const d = window._orderDetail; if (!d) return;
  const o = d.order;
  let S = {};
  try { S = await api('/api/v2/admin/site-settings'); } catch (_) {}
  const rows = d.items.filter(i => i.line_type !== 'set_member').map(i =>
    `<tr><td>${esc(i.name_snapshot)}</td><td>${i.qty}</td><td>${rsP(i.unit_price_paise)}</td><td>${rsP(i.unit_price_paise * i.qty)}</td></tr>`).join('');
  const members = d.items.filter(i => i.line_type === 'set_member').map(i => esc(i.name_snapshot)).join(', ');
  const sellerLines = [S.seller_name, S.seller_address, S.seller_gstin ? 'GSTIN: ' + S.seller_gstin : ''].filter(Boolean).map(esc).join('<br>');
  const w = window.open('', '_blank');
  if (!w) { alert('Print window blocked — allow pop-ups for this site.'); return; }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${esc(o.order_number)}</title>
  <style>body{font-family:system-ui,sans-serif;color:#111;margin:32px}table{width:100%;border-collapse:collapse;margin:16px 0}td,th{border:1px solid #999;padding:8px;text-align:left}h1{font-size:22px;margin:0 0 4px}.muted{color:#555;font-size:13px}</style></head><body>
  <h1>AANGAN — Invoice</h1>
  ${sellerLines ? `<p class="muted">${sellerLines}</p>` : ''}
  <p><b>Order:</b> ${esc(o.order_number)} · ${fmtD(o.created_at)}<br>
  <b>Customer:</b> ${esc(o.customer_name_snapshot)} · ${esc(o.phone_snapshot)}<br>
  <b>Address:</b> ${esc((o.address_snapshot || {}).address || '')}${o.pincode ? ' — ' + esc(o.pincode) : ''}<br>
  <b>Delivery:</b> ${esc(o.fulfilment)}</p>
  <table><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Amount</th></tr>${rows}</table>
  ${members ? `<p class="muted">In set: ${members}</p>` : ''}
  <p>Goods: ${esc(o.goods.display)} · Delivery: ${esc(o.shipping.display)} · Savings: ${esc(o.discount.display)}<br>
  <b>Total: ${esc(o.total.display)}</b> (inclusive of all taxes)</p>
  <p class="muted">Pot only — plant, soil, saucer and stand are not included. Packed in a double box. Broken in transit? Free replacement first — see Returns.</p>
  <script>window.onload=function(){window.print()}<\/script></body></html>`);
  w.document.close();
};
window.runSweep = async (btn) => {
  if (btn) btn.disabled = true;
  try {
    const r = await post('/api/v2/admin/sweep-run', {});
    const el = $('#sweepmsg'); if (el) el.textContent = 'Sweep done ✓';
    setTimeout(() => vDashboard(), 600);
  } catch (e) { const el = $('#sweepmsg'); if (el) el.textContent = e.message; if (btn) btn.disabled = false; }
};
window.downloadCsv = async (kind) => {
  try {
    const r = await fetch('/api/v2/admin/export?kind=' + kind, { headers: { Authorization: 'Bearer ' + sessionStorage.getItem('aangan_admin') } });
    if (!r.ok) throw new Error('Export failed (' + r.status + ')');
    const blob = await r.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'aangan-' + kind + '.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (e) { alert(e.message); }
};
async function vAuditLog() {
  const q = new URLSearchParams(location.hash.slice(1));
  const d = await api('/api/v2/admin/audit-log?limit=100' + (q.get('entity') ? '&entity=' + encodeURIComponent(q.get('entity')) : '') + (q.get('action') ? '&action=' + encodeURIComponent(q.get('action')) : ''));
  $('#sec').innerHTML = `<p>Har admin action ka record — kaun, kab, kya badla. Latest ${d.count} rows.</p>
  <p style="display:flex;gap:8px;flex-wrap:wrap"><input id="alEntity" type="text" placeholder="Entity (orders, products…)" value="${esc(q.get('entity') || '')}" style="flex:1;min-width:160px"><input id="alAction" type="text" placeholder="Action search" value="${esc(q.get('action') || '')}" style="flex:1;min-width:160px"><button class="btn small" onclick="auditSearch()">Search</button></p>
  <div class="adm-wrap"><table class="adm"><tr><th>When</th><th>Who</th><th>Action</th><th>Entity</th><th>Detail</th></tr>
  ${d.rows.map(r => `<tr><td>${fmtD(r.created_at)}</td><td>${esc(r.actor_name || r.actor_type)}</td><td><b>${esc(r.action)}</b></td><td>${esc(r.entity)}${r.entity_id ? '<br><span style="color:var(--muted);font-size:.8rem">' + esc(String(r.entity_id).slice(0, 18)) + '</span>' : ''}</td><td style="font-size:.8rem;max-width:280px;overflow:hidden;text-overflow:ellipsis">${esc(r.new_value ? JSON.stringify(r.new_value).slice(0, 140) : '')}</td></tr>`).join('')}</table></div>`;
}
window.auditSearch = () => { location.hash = 'entity=' + encodeURIComponent($('#alEntity').value.trim()) + '&action=' + encodeURIComponent($('#alAction').value.trim()); vAuditLog(); };
window.saveAddress = (id) => act(id, 'address_edit', { address: $('#edAddr').value, pincode: $('#edPin').value, phone: $('#edPhone').value });
window.saveTracking = (id) => act(id, 'tracking_edit', { carrier: $('#trCarrier').value, trackingRef: $('#trRef').value });
window.copyVendorMsg = async () => {
  const d = window._orderDetail; if (!d) return;
  const o = d.order;
  const lines = d.items.filter(i => i.line_type !== 'set_member').map(i => `- ${i.name_snapshot} x ${i.qty}`).join('\n');
  const members = d.items.filter(i => i.line_type === 'set_member').map(i => `- ${i.name_snapshot} (set me)`).join('\n');
  const msg = `AANGAN order ${o.order_number}\n${lines}${members ? '\n' + members : ''}\nCustomer: ${o.customer_name_snapshot}, ${o.phone_snapshot}\nAddress: ${(o.address_snapshot || {}).address || ''} ${o.pincode || ''}\nTotal: ${o.total.display} (prepaid — payment AANGAN lega)\nPlease confirm availability + dispatch date.`;
  try { await navigator.clipboard.writeText(msg); alert('Message copy ho gaya — vendor ko WhatsApp par paste karke bhejein.'); }
  catch (_) {
    // R8 fix: no prompt() — show the message in a selectable box so the
    // owner can long-press → Copy on the phone.
    const box = $('#amsg');
    if (box) {
      box.innerHTML = `<div class="panel" style="margin-top:10px"><p style="font-size:.9rem">Copy nahi ho paya — neeche wale box ko long-press karke copy karein:</p><textarea readonly rows="8" style="width:100%" onclick="this.select()">${esc(msg)}</textarea></div>`;
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
};
const fileToDataUrl = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
// Complete-edit fix (O10): shrink phone photos in the browser before upload
// (max 1200px, JPEG) so the database does not bloat with 8MB originals.
const fileToSmallDataUrl = async (f) => {
  try {
    const url = URL.createObjectURL(f);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
    if (scale >= 1 && f.size < 700000) { URL.revokeObjectURL(url); return fileToDataUrl(f); }
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    return c.toDataURL('image/jpeg', 0.82);
  } catch (_) { return fileToDataUrl(f); }
};
window.submitQc = async (id) => {
  try {
    const photos = [];
    for (const f of $('#qcf').files) photos.push((await post('/api/v2/admin/uploads', { dataUrl: await fileToSmallDataUrl(f) })).ref);
    let pack = null;
    if ($('#qcp').files[0]) pack = (await post('/api/v2/admin/uploads', { dataUrl: await fileToSmallDataUrl($('#qcp').files[0]) })).ref;
    await post('/api/v2/admin/order-action', { orderId: id, action: 'submit_qc', photoRefs: photos, packingEvidenceRef: pack, passed: $('#qcpass').checked });
    $('#qcmsg').textContent = 'QC saved ✓'; orderDetail(id);
  } catch (e) { $('#qcmsg').textContent = e.message; }
};
window.act = async (id, action, extra = {}) => {
  try { await post('/api/v2/admin/order-action', { orderId: id, action, ...extra }); orderDetail(id); }
  catch (e) { $('#amsg').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
};
window.advanceFlow = (id, to) => {
  if (to === 'shipped') {
    // Courier + tracking come from the inline fields in the drawer (no popups).
    const carrier = ($('#trCarrier') || {}).value || '';
    const tracking = ($('#trRef') || {}).value || '';
    if (!carrier.trim() || !tracking.trim()) { $('#amsg').innerHTML = '<div class="err">Dispatch ke liye neeche "Tracking correction" me courier + tracking ref bharein, phir Dispatch dabayein.</div>'; return; }
    act(id, 'advance', { toState: to, carrier: carrier.trim(), trackingRef: tracking.trim() });
  } else act(id, 'advance', { toState: to });
};
window.refundFlow = (id) => {
  const amt = Number(($('#rfamt') || {}).value);
  if (amt > 0) act(id, 'refund', { scope: 'partial', amountRs: amt });
  else if (confirm('Full refund initiate karein? (baki poori rakam)')) act(id, 'refund', { scope: 'full' });
};

// ---------------- Catalogue & inventory ----------------
async function vCatalogue() {
  const d = await api('/api/v2/admin/products');
  window._prods = d.products;
  const cats = [...new Map(d.products.map(p => [p.category_slug, p.category || p.category_slug])).entries()];
  $('#sec').innerHTML = `<p>${d.products.length} products. Publication / Availability / Image approval are the live storefront controls — every change is logged with your name. Stock changes ONLY through the movement form (a reason is compulsory). Price edit + photo add: product kholkar.</p>
  <p style="display:flex;gap:8px;flex-wrap:wrap"><input id="pq" type="text" placeholder="Search design / SKU / PID" style="flex:1;min-width:200px" oninput="filterProds()"></p>
  <div class="adm-wrap"><table class="adm"><tr><th>PID</th><th>Design (SKU internal)</th><th>Price</th><th>Publication</th><th>Availability</th><th>Images</th><th>Stock (on hand / reserved / avail)</th><th></th></tr>
  ${d.products.map(p => `<tr data-search="${esc((p.creative_name + ' ' + p.sku + ' ' + p.public_pid).toLowerCase())}"><td>${esc(p.public_pid)}</td><td><b>${esc(p.creative_name)}</b><br><span style="color:var(--muted)">${esc(p.sku)}</span></td><td>${esc(p.price.display)}</td>
    <td><select onchange="ctl('${p.id}','publication_status',this.value)">${['draft', 'under_review', 'published', 'hidden'].map(v => `<option ${v === p.publication_status ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
    <td><select onchange="ctl('${p.id}','availability_status',this.value)">${['in_stock', 'out_of_stock', 'temp_unavailable'].map(v => `<option ${v === p.availability_status ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
    <td><select onchange="ctl('${p.id}','image_approval',this.value)">${['pending_review', 'approved'].map(v => `<option ${v === p.image_approval ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
    <td>${p.on_hand ?? 0} / ${p.reserved ?? 0} / <b>${p.available ?? 0}</b></td>
    <td><button class="btn small" onclick="prodDetail('${p.id}')">Open</button></td></tr>`).join('')}</table></div><div id="pd"></div>
  <div class="panel" style="margin-top:16px"><h3>Naya design jodein (draft me banega)</h3>
    <label class="f">Naam (English)</label><input id="npName" type="text">
    <label class="f">Naam (Hindi, optional)</label><input id="npNameHi" type="text">
    <label class="f">Price Rs</label><input id="npPrice" type="number" min="1">
    <label class="f">Category</label><select id="npCat">${cats.map(([s, n]) => `<option value="${esc(s)}">${esc(n)}</option>`).join('')}</select>
    <label class="f">Size as printed (e.g. 21*14 CM)</label><input id="npSize" type="text">
    <label class="f">Colour</label><input id="npColour" type="text">
    <label class="f">Kind</label><select id="npKind"><option value="pot">pot</option><option value="vase">vase</option></select>
    <label class="f">Spaces</label><p>${['living', 'balcony', 'bedroom', 'desk', 'shelf', 'dining', 'gifting', 'bathroom'].map(s => `<label style="margin-right:10px"><input type="checkbox" class="npSpace" value="${s}"> ${s}</label>`).join('')}</p>
    <p style="margin-top:10px"><button class="btn small" onclick="createProduct()">Design banayein</button> <span id="npmsg"></span></p></div>`;
}
window.filterProds = () => {
  const q = $('#pq').value.trim().toLowerCase();
  document.querySelectorAll('tr[data-search]').forEach(tr => { tr.style.display = !q || tr.dataset.search.includes(q) ? '' : 'none'; });
};
window.createProduct = async () => {
  try {
    const spaces = [...document.querySelectorAll('.npSpace:checked')].map(x => x.value);
    const r = await post('/api/v2/admin/products', { action: 'create', name: $('#npName').value.trim(), nameHi: $('#npNameHi').value.trim(), priceRs: Number($('#npPrice').value), categorySlug: $('#npCat').value, sizePrinted: $('#npSize').value.trim(), colour: $('#npColour').value.trim(), kind: $('#npKind').value, spaces });
    $('#npmsg').textContent = 'Ban gaya ✓ (' + ((r.product && r.product.public_pid) || '') + ') — photo jodkar publish karein.';
    vCatalogue();
  } catch (e) { $('#npmsg').textContent = e.message; }
};
window.ctl = async (id, field, value) => {
  try { await post('/api/v2/admin/product-controls', { productId: id, changes: { [field]: value } }); }
  catch (e) { alert(e.message); vCatalogue(); }
};
window.prodDetail = async (id) => {
  window._prodId = id;
  const d = await api('/api/v2/admin/products?id=' + id);
  const p = d.product;
  $('#pd').innerHTML = `<div class="drawer"><h3>${esc(p.creative_name)} · ${esc(p.sku)}</h3>
    <p style="font-size:.9rem">Size as printed: ${esc(p.size_printed)} · Category: ${esc(p.category || '')}<br>
    Stock: on hand ${p.on_hand ?? 0} · reserved ${p.reserved ?? 0} · damaged ${p.damaged ?? 0} · available <b>${p.available ?? 0}</b> · low-stock threshold ${p.low_stock_threshold ?? 0}</p>
    <h4>Price (owner only — reason compulsory, MRP apne aap sync)</h4>
    <p style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label>Price Rs <input id="pePrice" type="number" min="1" value="${Math.round(Number(p.price_paise) / 100)}" style="width:110px"></label>
    <label style="flex:1">Reason <input id="peReason" type="text" placeholder="e.g. founder approved new price" style="width:100%"></label>
    <button class="btn small" onclick="savePrice('${p.id}')">Save price</button> <span id="pemsg"></span></p>
    <h4>Photo jodein</h4>
    <p style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label>Photo file <input id="piFile" type="file" accept="image/*"></label>
    <label>Label <input id="piLabel" type="text" placeholder="Front view" style="width:140px"></label>
    <button class="btn small" onclick="addPhoto('${p.id}')">Photo jodein</button> <span id="pimsg"></span></p>
    <p style="font-size:.85rem;color:var(--muted)">Nayi photo "pending_review" me jati hai — upar Images list se Approve karne par hi site par dikhegi.</p>
    <h4>Stock movement (ledger — never a silent edit)</h4>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end">
      <label>Kind <select id="mvk"><option>received</option><option>damaged</option><option>adjustment</option></select></label>
      <label>Qty <input id="mvq" type="number" value="1" style="width:80px"></label>
      <label style="flex:1">Reason <input id="mvr" type="text" placeholder="e.g. founder physical count 14 Nov" style="width:100%"></label>
      <button class="btn small" onclick="doAdjust('${esc(p.sku)}')">Record movement</button></div>
    <p style="font-size:.88rem">Low-stock threshold: <input id="thr" type="number" value="${p.low_stock_threshold ?? 0}" style="width:70px"> <button class="btn small" onclick="doThreshold('${esc(p.sku)}')">Save</button> <span id="mvmsg"></span></p>
    <h4>Images (storefront shows approved only)</h4>
    ${d.images.map(im => `<p style="font-size:.88rem">${esc(im.slot)} · ${esc(im.file_ref)} · <b>${esc(im.officer_status || 'pending_review')}</b>
      <button class="btn small" onclick="imgCtl('${im.id}','approved')">Approve</button>
      <button class="btn small" onclick="imgCtl('${im.id}','pending_review')">Pending</button>
      <button class="btn small" onclick="imgCtl('${im.id}','rejected')">Reject</button></p>`).join('') || '<p>No images.</p>'}
    <h4>Change log (named actor)</h4>
    ${d.change_log.length ? d.change_log.map(l => `<p style="font-size:.88rem">${fmtD(l.created_at)} · <b>${esc(l.actor_name)}</b> · ${esc(l.action)} · ${esc(JSON.stringify(l.old_value))} → ${esc(JSON.stringify(l.new_value))}</p>`).join('') : '<p style="font-size:.88rem">No control changes recorded yet.</p>'}
  </div>`;
};
window.imgCtl = async (imageId, officer_status) => { try { await post('/api/v2/admin/product-controls', { imageId, officer_status }); if (window._prodId) prodDetail(window._prodId); } catch (e) { alert(e.message); } };
window.savePrice = async (id) => {
  try {
    const r = await post('/api/v2/admin/products', { action: 'price', productId: id, priceRs: Number($('#pePrice').value), reason: $('#peReason').value.trim() });
    $('#pemsg').textContent = 'Saved ✓ ' + (r.price && r.price.display ? r.price.display : '');
    vCatalogue();
  } catch (e) { $('#pemsg').textContent = e.message; }
};
window.addPhoto = async (id) => {
  try {
    const f = $('#piFile').files[0]; if (!f) { $('#pimsg').textContent = 'Pehle photo chunein.'; return; }
    const dataUrl = await fileToSmallDataUrl(f);
    await post('/api/v2/admin/products', { action: 'image', productId: id, dataUrl, label: $('#piLabel').value.trim() || 'Front view' });
    $('#pimsg').textContent = 'Photo jud gayi ✓ — Approve karne par site par dikhegi.';
    prodDetail(id);
  } catch (e) { $('#pimsg').textContent = e.message; }
};
window.doAdjust = async (sku) => {
  try { await post('/api/v2/admin/inventory', { action: 'adjust', sku, kind: $('#mvk').value, qty: Number($('#mvq').value), reason: $('#mvr').value }); $('#mvmsg').textContent = 'Recorded ✓'; vCatalogue(); }
  catch (e) { $('#mvmsg').textContent = e.message; }
};
window.doThreshold = async (sku) => {
  try { await post('/api/v2/admin/inventory', { action: 'threshold', sku, threshold: Number($('#thr').value) }); $('#mvmsg').textContent = 'Saved ✓'; }
  catch (e) { $('#mvmsg').textContent = e.message; }
};

// ---------------- Customers ----------------
async function vCustomers() {
  const d = await api('/api/v2/admin/customers');
  $('#sec').innerHTML = `<p style="display:flex;gap:8px;flex-wrap:wrap"><input id="cq" type="text" placeholder="Search name / phone" style="flex:1;min-width:200px" oninput="filterCusts()"><button class="btn small" onclick="downloadCsv('customers')">Customers CSV</button></p>
  <div class="adm-wrap"><table class="adm"><tr><th>Name</th><th>Phone</th><th>Orders</th><th>Points (avail / locked)</th><th>Since</th><th></th></tr>
  ${d.customers.map(c => `<tr data-search="${esc(((c.name || '') + ' ' + (c.phone || '')).toLowerCase())}"><td>${esc(c.name || '—')}</td><td>${esc(c.phone || '')}</td><td>${c.orders_count}</td><td>${c.available_points} / ${c.locked_points}</td><td>${fmtD(c.created_at)}</td><td><button class="btn small" onclick="custDetail('${c.id}')">Open</button></td></tr>`).join('')}</table></div><div id="cd"></div>`;
}
window.filterCusts = () => {
  const q = $('#cq').value.trim().toLowerCase();
  document.querySelectorAll('tr[data-search]').forEach(tr => { tr.style.display = !q || tr.dataset.search.includes(q) ? '' : 'none'; });
};
window.custDetail = async (id) => {
  const d = await api('/api/v2/admin/customers?id=' + id);
  const c = d.customer;
  $('#cd').innerHTML = `<div class="drawer"><h3>${esc(c.name || 'Customer')} · ${esc(c.phone || '')}</h3>
    <p style="font-size:.9rem">Referral code: <b>${esc(d.referral_code || '—')}</b> · Creator: ${d.creator ? esc(d.creator.status) : 'not applied'}</p>
    <h4>Points correction (reason compulsory)</h4>
    <p style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label>Points (+/-) <input id="adjPts" type="number" style="width:100px"></label>
    <label style="flex:1">Reason <input id="adjReason" type="text" placeholder="e.g. goodwill — late delivery" style="width:100%"></label>
    <button class="btn small" onclick="adjustPoints('${c.id}')">Apply</button> <span id="adjmsg"></span></p>
    <h4>Orders</h4>${d.orders.map(o => `<p style="font-size:.88rem">${esc(o.order_number)} · ${rsP(o.total_paise)} · ${esc(o.status_payment)} / ${esc(o.status_fulfilment)} · ${fmtD(o.created_at)}</p>`).join('') || '<p>None.</p>'}
    <h4>Points ledger</h4>${d.points_ledger.map(l => `<p style="font-size:.88rem">${esc(l.type)} · ${l.points > 0 ? '+' : ''}${l.points} · ${esc(l.status)} · ${fmtD(l.created_at)}</p>`).join('') || '<p>None.</p>'}
    <h4>Referrals</h4>${d.referrals.map(r => `<p style="font-size:.88rem">${r.referrer_customer_id === c.id ? 'As referrer' : 'As referee'} · ${esc(r.status)} · ${fmtD(r.created_at)}</p>`).join('') || '<p>None.</p>'}</div>`;
};

window.adjustPoints = async (customerId) => {
  try {
    const r = await post('/api/v2/admin/customers', { action: 'adjust_points', customerId, points: Number($('#adjPts').value), reason: $('#adjReason').value.trim() });
    $('#adjmsg').textContent = 'Done ✓ — ab redeemable: ' + r.redeemable;
    custDetail(customerId);
  } catch (e) { $('#adjmsg').textContent = e.message; }
};

// ---------------- Points & offers ----------------
async function vOffers() {
  const d = await api('/api/v2/admin/offers');
  const sw = (key, label) => { const s = d.pauses[key] || {}; return `<p>${label}: <b>${s.paused ? 'PAUSED' : 'running'}</b>${s.reason ? ` — ${esc(s.reason)}` : ''} <button class="btn small" onclick="flipPause('${key}',${!s.paused})">${s.paused ? 'Resume' : 'Pause'}</button></p>`; };
  $('#sec').innerHTML = `<div class="panel"><h3>Liability &amp; caps (config ${esc(d.config_version)})</h3>
    <p>Outstanding points liability: <b>${d.liability.points} points = Rs ${d.liability.rs.toLocaleString('en-IN')}</b> · pause line Rs ${d.liability.pause_line_rs} ${d.liability.over_line ? '· <b>OVER LINE</b>' : ''}</p>
    <p style="font-size:.9rem">Per-order caps: single Rs ${d.caps.single_offer_cap_rs} · set of 3 Rs ${d.caps.set_of_3_offer_cap_rs} · set of 4 ${d.caps.set_of_4_offer_cap_rs == null ? '<b>unset (founder decision pending — set-of-4 orders get no offer headroom)</b>' : 'Rs ' + d.caps.set_of_4_offer_cap_rs} · set of 5 Rs ${d.caps.set_of_5_offer_cap_rs}. Points redeem: min goods Rs ${d.caps.points_min_goods_to_redeem}, effective cap = lower of 50 points and 10% of goods.</p>
    <p style="font-size:.9rem">ROLLING-5: ${esc(d.rolling5.rule)} — live: ${d.rolling5.window_orders} orders, goods Rs ${d.rolling5.sumG_rs.toLocaleString('en-IN')}, offers Rs ${d.rolling5.sumO_rs.toLocaleString('en-IN')}, ratio ${(d.rolling5.ratio * 100).toFixed(2)}%.</p></div>
  <div class="panel" style="margin-top:14px"><h3>Pause switches</h3>
    ${sw('points_paused', 'Points issuance')}${sw('seeds_paused', 'Seed packets with Set of 5')}${sw('referral_paused', 'Referral discounts')}
    <div id="pauseForm" style="display:none;margin-top:10px;border-top:1px solid var(--line);padding-top:10px">
      <label class="f" id="pauseLabel">Reason</label>
      <input id="pauseReason" type="text" style="width:100%" placeholder="Reason likhein (audit me jayega)">
      <p style="margin-top:8px"><button class="btn small" onclick="confirmPause()">Confirm</button> <button class="btn small" onclick="document.getElementById('pauseForm').style.display='none'">Cancel</button></p>
    </div></div>
  <div class="panel" style="margin-top:14px"><h3>Recent offer decisions</h3>
    ${d.recent_offers.map(o => `<p style="font-size:.88rem">${fmtD(o.created_at)} · goods ${rsP(o.goods_paise)} · offers ${rsP(o.offer_value_paise)}${o.trimmed ? ' · <b>trimmed</b>' : ''} · ${esc(JSON.stringify((o.components || {}).steps || []))}</p>`).join('') || '<p>None yet.</p>'}</div>
  <div class="panel" style="margin-top:14px"><h3>Coupon performance</h3>
    ${(d.coupon_stats || []).length ? `<div class="adm-wrap"><table class="adm"><tr><th>Code</th><th>Times used</th><th>Discount given</th><th>Last used</th></tr>${d.coupon_stats.map(c => `<tr><td><b>${esc(c.code)}</b></td><td>${c.redemptions}</td><td>Rs ${Number(c.discount_rs).toLocaleString('en-IN')}</td><td>${fmtD(c.last_used_at)}</td></tr>`).join('')}</table></div>` : '<p>No coupon has been used yet.</p>'}</div>
  <div class="panel" style="margin-top:14px"><h3>Coupons</h3><div id="couponBox"><p>Loading…</p></div></div>`;
  loadCoupons();
}
// R19 fix: coupon create/edit raasta (pehle sirf DB se banta tha).
async function loadCoupons() {
  const box = $('#couponBox'); if (!box) return;
  try {
    const d = await api('/api/v2/admin/coupons');
    const disc = c => c.discount_rs != null ? 'Rs ' + c.discount_rs + ' off' : c.discount_percent + '% off';
    box.innerHTML = `
    <div class="adm-wrap"><table class="adm"><tr><th>Code</th><th>Discount</th><th>Min goods</th><th>Used</th><th>Cap</th><th>Ends</th><th>Active</th><th></th></tr>
    ${d.coupons.map(c => `<tr><td><b>${esc(c.code)}</b></td><td>${esc(disc(c))}</td><td>Rs ${c.min_goods_rs}</td><td>${c.used_count}</td><td>${c.usage_cap == null ? '—' : c.usage_cap}</td><td>${c.ends_at ? fmtD(c.ends_at) : '—'}</td><td><b>${c.active ? 'yes' : 'no'}</b></td>
      <td><button class="btn small" onclick="couponToggle('${c.id}',${!c.active})">${c.active ? 'Deactivate' : 'Activate'}</button>
      <button class="btn small" onclick="couponEdit('${c.id}')">Edit</button></td></tr>`).join('') || '<tr><td colspan="8">No coupons yet.</td></tr>'}</table></div>
    <div id="couponForm" style="display:none;margin-top:12px;border-top:1px solid var(--line);padding-top:12px">
      <h4 id="couponFormTitle" style="margin:0 0 8px">New coupon</h4>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <label class="f">Code<input id="cpCode" type="text" style="width:100%" placeholder="e.g. WELCOME50"></label>
        <label class="f">Discount type<select id="cpType" style="width:100%"><option value="rs">Flat Rs off</option><option value="pct">Percent off</option></select></label>
        <label class="f">Discount value<input id="cpVal" type="number" min="1" style="width:100%" placeholder="50"></label>
        <label class="f">Minimum goods (Rs)<input id="cpMin" type="number" min="0" style="width:100%" value="0"></label>
        <label class="f">Usage cap (empty = no cap)<input id="cpCap" type="number" min="1" style="width:100%"></label>
        <label class="f">Ends on (empty = no end)<input id="cpEnds" type="date" style="width:100%"></label>
      </div>
      <p style="margin-top:10px"><button class="btn small" onclick="couponSave()">Save coupon</button>
      <button class="btn small" onclick="document.getElementById('couponForm').style.display='none'">Cancel</button></p>
    </div>
    <p style="margin-top:10px"><button class="btn small" onclick="couponNew()">+ New coupon</button></p>`;
    window._coupons = d.coupons;
  } catch (e) { box.innerHTML = '<p>' + esc(e.message) + '</p>'; }
}
window.couponNew = () => {
  window._couponEditId = null;
  $('#couponFormTitle').textContent = 'New coupon';
  $('#cpCode').disabled = false; $('#cpCode').value = '';
  $('#cpType').value = 'rs'; $('#cpVal').value = ''; $('#cpMin').value = '0'; $('#cpCap').value = ''; $('#cpEnds').value = '';
  $('#couponForm').style.display = 'block'; $('#cpCode').focus();
};
window.couponEdit = (id) => {
  const c = (window._coupons || []).find(x => x.id === id); if (!c) return;
  window._couponEditId = id;
  $('#couponFormTitle').textContent = 'Edit coupon ' + c.code;
  $('#cpCode').value = c.code; $('#cpCode').disabled = true;
  $('#cpType').value = c.discount_rs != null ? 'rs' : 'pct';
  $('#cpVal').value = c.discount_rs != null ? c.discount_rs : c.discount_percent;
  $('#cpMin').value = c.min_goods_rs; $('#cpCap').value = c.usage_cap == null ? '' : c.usage_cap;
  $('#cpEnds').value = c.ends_at ? new Date(c.ends_at).toISOString().slice(0, 10) : '';
  $('#couponForm').style.display = 'block';
};
window.couponSave = async () => {
  const type = $('#cpType').value;
  const body = {
    minGoodsRs: $('#cpMin').value, usageCap: $('#cpCap').value, endsAt: $('#cpEnds').value || null,
    ...(type === 'rs' ? { discountRs: $('#cpVal').value } : { discountPercent: $('#cpVal').value }),
  };
  try {
    if (window._couponEditId) await post('/api/v2/admin/coupons', { id: window._couponEditId, ...body });
    else await post('/api/v2/admin/coupons', { code: $('#cpCode').value, ...body });
    loadCoupons();
  } catch (e) { alert(e.message); }
};
window.couponToggle = async (id, active) => { try { await post('/api/v2/admin/coupons', { id, active }); loadCoupons(); } catch (e) { alert(e.message); } };
// R8 fix: inline reason form instead of prompt() (phone-friendly).
window.flipPause = (key, paused) => {
  window._pauseKey = key; window._pauseVal = paused;
  const f = $('#pauseForm'); if (!f) return;
  $('#pauseLabel').textContent = paused ? 'Pause karne ki wajah' : 'Resume karne ki wajah';
  $('#pauseReason').value = '';
  f.style.display = 'block';
  $('#pauseReason').focus();
};
window.confirmPause = async () => {
  const reason = ($('#pauseReason') || {}).value || '';
  try { await post('/api/v2/admin/offers', { key: window._pauseKey, paused: window._pauseVal, reason: reason.trim() }); vOffers(); } catch (e) { alert(e.message); }
};

// ---------------- Creators ----------------
async function vCreators() {
  const d = await api('/api/v2/admin/creators');
  $('#sec').innerHTML = `<div class="warn">${esc(d.note)}</div>
  <div class="adm-wrap" style="margin-top:12px"><table class="adm"><tr><th>Creator</th><th>Code</th><th>Status</th><th>Applied</th><th></th></tr>
  ${d.creators.map(c => `<tr><td>${esc(c.customer_name || '')}<br><span style="color:var(--muted)">${esc(c.phone || '')}</span></td><td>${esc(c.unique_code)}</td><td><b>${esc(c.status)}</b></td><td>${fmtD(c.created_at)}</td>
    <td>${['approved', 'rejected', 'suspended'].filter(s => s !== c.status).map(s => `<button class="btn small" onclick="creatorSet('${c.id}','${s}')">${s}</button>`).join(' ')}</td></tr>`).join('')}</table></div>
  <h3 style="margin-top:16px">Commission ledger</h3>
  ${d.commission.length ? `<div class="adm-wrap"><table class="adm"><tr><th>Order</th><th>Eligible revenue</th><th>Rate</th><th>Amount</th><th>Status</th></tr>${d.commission.map(x => `<tr><td>${esc(x.order_number)}</td><td>${esc(x.eligible_revenue.display)}</td><td>${x.rate_percent}%</td><td>${esc(x.amount.display)}</td><td><b>${esc(x.status)}</b></td></tr>`).join('')}</table></div>` : '<p>No commission rows yet. Rows appear here as pending_approval when referred orders complete — they are never payable until the founder approves the commission financially.</p>'}`;
}
window.creatorSet = async (creatorId, status) => { try { await post('/api/v2/admin/creators', { creatorId, status }); vCreators(); } catch (e) { alert(e.message); } };

// ---------------- WhatsApp ----------------
async function vWhatsapp() {
  const d = await api('/api/v2/admin/whatsapp');
  $('#sec').innerHTML = `<div class="warn">${esc(d.sending)}</div>
  <div class="panel" style="margin-top:12px"><h3>Configuration</h3>
    <p style="font-size:.92rem">WABA ID: ${esc(d.config.waba_id || 'not set')} · Phone number ID: ${esc(d.config.phone_number_id || 'not set')} · Display number: ${esc(d.config.display_number || 'not set')}<br>
    Env secrets (values never shown): access token ${d.config.env.access_token_set ? '✓ set' : '— not set'} · app secret ${d.config.env.app_secret_set ? '✓ set' : '— not set'} · verify token ${d.config.env.verify_token_set ? '✓ set' : '— not set'} · seller number ${d.config.env.seller_number_set ? '✓ set' : '— not set'}</p></div>
  <div class="panel" style="margin-top:14px"><h3>Templates (design pack)</h3>
    <div class="adm-wrap"><table class="adm"><tr><th>Name</th><th>Category</th><th>Language</th><th>Meta status</th></tr>
    ${d.templates.map(t => `<tr><td>${esc(t.name)}</td><td>${esc(t.category)}</td><td>${esc(t.language)}</td><td>${esc(t.status)}</td></tr>`).join('')}</table></div></div>
  <div class="panel" style="margin-top:14px"><h3>Opt-ins &amp; message queue</h3>
    <p style="font-size:.9rem">Opt-ins: ${d.optins.map(o => `${esc(o.purpose)}/${esc(o.status)}: ${o.n}`).join(' · ') || 'none yet'}<br>
    Jobs by status: ${d.job_counts.map(o => `${esc(o.status)}: ${o.n}`).join(' · ') || 'none'}</p>
    ${d.recent_jobs.map(j => `<p style="font-size:.86rem">${fmtD(j.created_at)} · ${esc(j.kind)} · ${esc(j.template_name || '')} · to ${esc(j.recipient)} · <b>${esc(j.status)}</b> · attempts ${j.attempts}</p>`).join('')}</div>`;
}

// ---------------- Support tickets ----------------
async function vTickets() {
  const d = await api('/api/v2/admin/tickets');
  $('#sec').innerHTML = `<p>${d.tickets.length} ticket(s). Customer ne Track page se complaint ki hai — har ticket ka reference number customer ko mila hai.</p>
  <div class="adm-wrap"><table class="adm"><tr><th>Ticket</th><th>Order</th><th>Customer</th><th>Category</th><th>Message</th><th>Status</th><th>Decision</th><th>SLA</th><th></th></tr>
  ${d.tickets.map(tk => `<tr><td><b>${esc(tk.ticket_number)}</b></td><td>${esc(tk.order_number || '')}</td><td>${esc(tk.customer_name || '')}<br><span style="color:var(--muted)">${esc(tk.phone || '')}</span></td><td>${esc(tk.category)}</td><td style="max-width:220px">${esc((tk.evidence && tk.evidence.message) || '')}</td>
    <td><select id="tkst-${tk.id}">${['open', 'in_progress', 'resolved', 'closed'].map(s => `<option ${s === tk.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
    <td><select id="tkdc-${tk.id}"><option value="">—</option>${['replacement', 'refund', 'exchange', 'rejected_with_reason'].map(s => `<option ${s === tk.decision ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
    <td>${fmtD(tk.sla_due)}</td>
    <td><button class="btn small" onclick="saveTicket('${tk.id}')">Save</button></td></tr>`).join('')}</table></div>
  <p id="tkmsg"></p>`;
}
window.saveTicket = async (ticketId) => {
  try {
    await post('/api/v2/admin/tickets', { ticketId, status: $('#tkst-' + ticketId).value, decision: $('#tkdc-' + ticketId).value || undefined });
    $('#tkmsg').textContent = 'Saved ✓'; vTickets();
  } catch (e) { $('#tkmsg').textContent = e.message; }
};

// ---------------- Announcements (Phase-3: 4 zones) ----------------
// Zone A bar · Zone B home poster · Zone C card badges · Zone D offer box.
// Text only (site par text ke roop me dikhta hai, HTML kabhi nahi),
// khali = hide, date range khatam = auto-band. Koi fake daava system
// khud nahi banata — badge par wahi dikhega jo yahan likha jayega.
const dtLocal = (iso) => { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return ''; const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
async function vAnnouncements() {
  const d = await api('/api/v2/admin/announcements');
  const A = d.announcements || {};
  const bar = A.bar || {}, poster = A.poster || {}, offer = A.offer_box || {}, badges = A.badges || [];
  let prodOpts = '';
  try {
    const pl = await api('/api/v2/admin/products');
    prodOpts = (pl.products || pl || []).map(p => `<option value="${esc(p.public_pid)}">${esc(p.public_pid)} — ${esc(p.creative_name)}</option>`).join('');
  } catch (_) {}
  const badgeRow = (b, i) => `<div class="badge-row" style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-top:8px">
    <label>Design <select class="bd-pid">${prodOpts}</select></label>
    <label>Badge text <input class="bd-en" type="text" maxlength="24" value="${esc(b.text_en || '')}" placeholder="e.g. New"></label>
    <label>Badge text (Hindi) <input class="bd-hi" type="text" maxlength="24" value="${esc(b.text_hi || '')}"></label>
    <label>Auto-band date <input class="bd-exp" type="datetime-local" value="${dtLocal(b.expires_at)}"></label>
    <button class="btn small" onclick="this.closest('.badge-row').remove()">Remove</button></div>`;
  $('#sec').innerHTML = `
  <div class="panel"><h3>Zone A — Upar wali patti (announcement bar)</h3>
    <label class="f">Line (English) — phone par 1 line me aaye, chhoti rakhein</label><input id="anBarEn" type="text" maxlength="160" value="${esc(bar.en || '')}">
    <label class="f">Line (Hindi)</label><input id="anBarHi" type="text" maxlength="160" value="${esc(bar.hi || '')}">
    <label class="f"><input id="anBarOn" type="checkbox" ${bar.enabled !== false ? 'checked' : ''}> Patti dikhao (on/off)</label>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
      <label>Shuru (khali = abhi se) <input id="anBarStart" type="datetime-local" value="${dtLocal(bar.starts_at)}"></label>
      <label>Band (khali = hamesha) <input id="anBarEnd" type="datetime-local" value="${dtLocal(bar.ends_at)}"></label>
    </div>
    <p style="font-size:.85rem;color:var(--muted)">Note: "Free delivery ₹1,299+" approved NAHI hai — woh line kabhi mat lagana. Sets ship-free + free replacement hi sachchi line hai.</p></div>
  <div class="panel" style="margin-top:14px"><h3>Zone B — Home poster (hero ke baad, ek hi)</h3>
    <label class="f">Title (English)</label><input id="anPoTitleEn" type="text" maxlength="80" value="${esc(poster.title_en || '')}">
    <label class="f">Title (Hindi)</label><input id="anPoTitleHi" type="text" maxlength="80" value="${esc(poster.title_hi || '')}">
    <label class="f">Text (English)</label><textarea id="anPoTextEn" rows="2" maxlength="300">${esc(poster.text_en || '')}</textarea>
    <label class="f">Text (Hindi)</label><textarea id="anPoTextHi" rows="2" maxlength="300">${esc(poster.text_hi || '')}</textarea>
    <label class="f">Photo path (e.g. /img/... — khali = bina photo)</label><input id="anPoImg" type="text" value="${esc(poster.image || '')}">
    <label class="f">Link (e.g. /shop.html — khali = link nahi)</label><input id="anPoLink" type="text" value="${esc(poster.link || '')}">
    <label class="f"><input id="anPoOn" type="checkbox" ${poster.enabled ? 'checked' : ''}> Poster dikhao (on/off)</label>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
      <label>Shuru <input id="anPoStart" type="datetime-local" value="${dtLocal(poster.starts_at)}"></label>
      <label>Band <input id="anPoEnd" type="datetime-local" value="${dtLocal(poster.ends_at)}"></label>
    </div></div>
  <div class="panel" style="margin-top:14px"><h3>Zone C — Card badge (design card par chhota label)</h3>
    <p style="font-size:.85rem;color:var(--muted)">Sirf sachcha label lagayein — jaise "New" naye design par, auto-band date ke saath. Bina saboot "Bestseller" jaisa daava mat lagana; system khud koi label nahi banata.</p>
    <div id="badgeRows">${badges.map(badgeRow).join('')}</div>
    <p style="margin-top:10px"><button class="btn small" onclick="addBadgeRow()">+ Badge jodein</button></p></div>
  <div class="panel" style="margin-top:14px"><h3>Zone D — Product page offer box</h3>
    <label class="f">Offer text (English)</label><textarea id="anOfEn" rows="2" maxlength="300">${esc(offer.text_en || '')}</textarea>
    <label class="f">Offer text (Hindi)</label><textarea id="anOfHi" rows="2" maxlength="300">${esc(offer.text_hi || '')}</textarea>
    <label class="f"><input id="anOfOn" type="checkbox" ${offer.enabled ? 'checked' : ''}> Offer box dikhao (on/off)</label>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
      <label>Shuru <input id="anOfStart" type="datetime-local" value="${dtLocal(offer.starts_at)}"></label>
      <label>Band <input id="anOfEnd" type="datetime-local" value="${dtLocal(offer.ends_at)}"></label>
    </div></div>
  <p style="margin-top:14px"><button class="btn" onclick="saveAnnouncements()">Save announcements</button> <span id="anmsg"></span></p>
  <p style="font-size:.85rem;color:var(--muted)">Sab zones ek saath save hote hain. Khali text = woh zone site par nahi dikhta. Har save audit log me likha jata hai.</p>`;
  // Pre-select each badge's product.
  document.querySelectorAll('.badge-row').forEach((row, i) => { const s = row.querySelector('.bd-pid'); if (s && badges[i]) s.value = badges[i].pid; });
  window._badgeRowHTML = badgeRow;
}
window.addBadgeRow = () => { $('#badgeRows').insertAdjacentHTML('beforeend', window._badgeRowHTML({}, 0)); };
window.saveAnnouncements = async () => {
  const dt = (id) => { const v = $(id).value; return v ? new Date(v).toISOString() : null; };
  try {
    const badges = [...document.querySelectorAll('.badge-row')].map(row => ({
      pid: row.querySelector('.bd-pid').value,
      text_en: row.querySelector('.bd-en').value.trim(),
      text_hi: row.querySelector('.bd-hi').value.trim(),
      expires_at: row.querySelector('.bd-exp').value ? new Date(row.querySelector('.bd-exp').value).toISOString() : null,
    })).filter(b => b.text_en || b.text_hi);
    await post('/api/v2/admin/announcements', {
      bar: { en: $('#anBarEn').value.trim(), hi: $('#anBarHi').value.trim(), enabled: $('#anBarOn').checked, starts_at: dt('#anBarStart'), ends_at: dt('#anBarEnd') },
      poster: { title_en: $('#anPoTitleEn').value.trim(), title_hi: $('#anPoTitleHi').value.trim(), text_en: $('#anPoTextEn').value.trim(), text_hi: $('#anPoTextHi').value.trim(), image: $('#anPoImg').value.trim(), link: $('#anPoLink').value.trim(), enabled: $('#anPoOn').checked, starts_at: dt('#anPoStart'), ends_at: dt('#anPoEnd') },
      badges,
      offer_box: { text_en: $('#anOfEn').value.trim(), text_hi: $('#anOfHi').value.trim(), enabled: $('#anOfOn').checked, starts_at: dt('#anOfStart'), ends_at: dt('#anOfEnd') },
    });
    $('#anmsg').textContent = 'Saved ✓'; vAnnouncements();
  } catch (e) { $('#anmsg').textContent = e.message; }
};

// ---------------- Settings ----------------
async function vSettings() {
  const d = await api('/api/v2/admin/config');
  const ss = await api('/api/v2/admin/site-settings').catch(() => ({ settings: {} }));
  const S = ss.settings || {};
  const c = d.active_config || {};
  const num = (v) => v == null ? '' : v;
  $('#sec').innerHTML = `<div class="panel"><h3>Business rules — versions</h3>
    <p style="font-size:.9rem">Active: <b>${esc(d.active_version)}</b> · Shipping rule: <b>${esc(c.shipping_rule)}</b>. A rule change creates a NEW version with a founder-decision reference — the active version is never edited in place. Galat version lag jaye to "Rollback" dabayein.</p>
    <div class="adm-wrap"><table class="adm"><tr><th>Version</th><th>Effective</th><th>Founder decision ref</th><th>Active</th><th></th></tr>
    ${d.versions.map(v => `<tr><td>${esc(v.version)}</td><td>${fmtD(v.effective_from)}</td><td>${esc(v.founder_decision_ref || '—')}</td><td>${v.is_active ? '✓' : ''}</td><td>${v.is_active ? '' : `<button class="btn small" onclick="rollbackCfg('${esc(v.version)}')">Rollback</button>`}</td></tr>`).join('')}</table></div></div>
  <div class="panel" style="margin-top:14px"><h3>Prices &amp; rules — simple form (owner only)</h3>
    <label class="f">Founder-decision reference (required — e.g. "Founder approved in chat, 20 Nov 2026")</label>
    <input id="cref" type="text" style="width:100%">
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:10px">
      <label>Single pot price Rs <input id="fSingle" type="number" min="1" value="${num(c.single_pot && c.single_pot.regular && c.single_pot.regular.selling_price)}"></label>
      <label>Set of 3 Rs <input id="fSet3" type="number" min="1" value="${num(c.bundles && c.bundles.set_of_3 && c.bundles.set_of_3.price)}"></label>
      <label>Set of 4 Rs <input id="fSet4" type="number" min="1" value="${num(c.bundles && c.bundles.set_of_4 && c.bundles.set_of_4.price)}"></label>
      <label>Set of 5 Rs <input id="fSet5" type="number" min="1" value="${num(c.bundles && c.bundles.set_of_5 && c.bundles.set_of_5.price)}"></label>
      <label>Local delivery / pot Rs <input id="fLocal" type="number" min="0" value="${num(c.delivery && c.delivery.local_delivery && c.delivery.local_delivery.shipping)}"></label>
      <label>India delivery / pot Rs <input id="fIndia" type="number" min="0" value="${num(c.delivery && c.delivery.pan_india_shipped && c.delivery.pan_india_shipped.shipping)}"></label>
      <label>Points per pot <input id="fEarn" type="number" min="0" value="${num(c.points && c.points.earn_per_pot)}"></label>
      <label>Max points / order <input id="fRedeemMax" type="number" min="0" value="${num(c.points && c.points.redeem_max_per_order)}"></label>
      <label>Points expiry days <input id="fExpire" type="number" min="1" value="${num(c.points && c.points.expire_days)}"></label>
      <label>Stock mode <select id="fStock"><option value="vendor" ${c.stock_mode === 'vendor' ? 'selected' : ''}>vendor</option><option value="counted" ${c.stock_mode === 'counted' ? 'selected' : ''}>counted</option></select></label>
    </div>
    <p style="margin-top:12px"><button class="btn" onclick="saveSimpleConfig()">Create + activate new version</button> <span id="cmsg"></span></p>
    <details style="margin-top:14px"><summary style="cursor:pointer;font-weight:600">Advanced: poora config JSON (dhyaan se)</summary>
    <textarea id="cjson" rows="16" style="width:100%;font-family:monospace;font-size:.8rem;margin-top:10px">${esc(JSON.stringify(c, null, 2))}</textarea>
    <p><button class="btn small" onclick="createVersion()">JSON se version banayein</button></p></details></div>
  <div class="panel" style="margin-top:14px"><h3>Mascot + seller details (site par dikhta hai)</h3>
    <label class="f">Mascot ka naam (blank = Saathi)</label><input id="ssMascot" type="text" value="${esc(S.mascot_name || '')}">
    <label class="f">Mascot greeting (English)</label><input id="ssGreetEn" type="text" value="${esc(S.mascot_greeting_en || '')}">
    <label class="f">Mascot greeting (Hindi)</label><input id="ssGreetHi" type="text" value="${esc(S.mascot_greeting_hi || '')}">
    <label class="f">Seller name (legal)</label><input id="ssSeller" type="text" value="${esc(S.seller_name || '')}">
    <label class="f">Seller address</label><input id="ssSellerAddr" type="text" value="${esc(S.seller_address || '')}">
    <label class="f">Seller GSTIN</label><input id="ssGstin" type="text" value="${esc(S.seller_gstin || '')}">
    <label class="f">Grievance officer name</label><input id="ssGrName" type="text" value="${esc(S.grievance_name || '')}">
    <label class="f">Grievance email</label><input id="ssGrEmail" type="text" value="${esc(S.grievance_email || '')}">
    <label class="f">Grievance phone</label><input id="ssGrPhone" type="text" value="${esc(S.grievance_phone || '')}">
    <label class="f">Country of origin (product page par dikhega)</label><input id="ssOrigin" type="text" value="${esc(S.country_of_origin || '')}">
    <label class="f">Marketed by (naam + pata)</label><input id="ssMarketed" type="text" value="${esc(S.marketed_by || '')}">
    <label class="f">Manufactured / packed by (naam + pata)</label><input id="ssManufactured" type="text" value="${esc(S.manufactured_by || '')}">
    <label class="f">Consumer care (email / phone)</label><input id="ssCare" type="text" value="${esc(S.consumer_care || '')}">
    <label class="f">Delivery days — pickup (e.g. Same day)</label><input id="ssDaysPickup" type="text" value="${esc(S.delivery_days_pickup || '')}">
    <label class="f">Delivery days — local</label><input id="ssDaysLocal" type="text" value="${esc(S.delivery_days_local || '')}">
    <label class="f">Delivery days — across India</label><input id="ssDaysIndia" type="text" value="${esc(S.delivery_days_india || '')}">
    <label class="f">Return address</label><input id="ssReturnAddr" type="text" value="${esc(S.return_address || '')}">
    <p style="margin-top:12px"><button class="btn" onclick="saveSiteSettings()">Save</button> <span id="ssmsg"></span></p>
    <p style="font-size:.85rem;color:var(--muted)">Seller details bharne par har page ke footer me dikhne lagenge. Khali chhodne par kuch nahi dikhta — koi jhootha naam nahi banta. Origin/manufacturer bharne par product page ki Specifications me dikhega; delivery days Shipping page par.</p></div>
  <div class="panel" style="margin-top:14px"><h3>Apna password badlein</h3>
    <label class="f">Abhi ka password</label><input id="pwCur" type="password" autocomplete="current-password">
    <label class="f">Naya password (kam se kam 10 akshar)</label><input id="pwNew" type="password" autocomplete="new-password">
    <label class="f">Naya password dobara</label><input id="pwNew2" type="password" autocomplete="new-password">
    <p style="margin-top:12px"><button class="btn" onclick="changePw()">Password badlein</button> <span id="pwmsg"></span></p>
    <p style="font-size:.85rem;color:var(--muted)">Password badalne par doosre sab devices se sign-out ho jayega. Password bhool jayein to operator script se reset hota hai (founder step) — yahan se sirf signed-in admin apna password badal sakta hai.</p></div>`;
  window._activeConfig = c;
}
window.saveSimpleConfig = async () => {
  try {
    const config = JSON.parse(JSON.stringify(window._activeConfig || {}));
    const v = (id) => { const n = Number($(id).value); return Number.isFinite(n) ? n : undefined; };
    config.single_pot = config.single_pot || {}; config.single_pot.regular = config.single_pot.regular || {};
    config.single_pot.regular.selling_price = v('#fSingle');
    config.bundles = config.bundles || {};
    config.bundles.set_of_3 = { ...(config.bundles.set_of_3 || {}), price: v('#fSet3') };
    config.bundles.set_of_4 = { ...(config.bundles.set_of_4 || {}), price: v('#fSet4') };
    config.bundles.set_of_5 = { ...(config.bundles.set_of_5 || {}), price: v('#fSet5') };
    // R8 fix: write the keys pricing actually reads
    // (delivery.local_delivery.shipping / pan_india_shipped.shipping) —
    // the old local/pan_india keys saved "successfully" and changed nothing.
    config.delivery = config.delivery || {};
    config.delivery.local_delivery = { ...(config.delivery.local_delivery || {}), shipping: v('#fLocal') };
    config.delivery.pan_india_shipped = { ...(config.delivery.pan_india_shipped || {}), shipping: v('#fIndia') };
    config.points = { ...(config.points || {}), earn_per_pot: v('#fEarn'), redeem_max_per_order: v('#fRedeemMax'), expire_days: v('#fExpire') };
    config.stock_mode = $('#fStock').value;
    const r = await post('/api/v2/admin/config', { config, founder_decision_ref: $('#cref').value.trim() });
    $('#cmsg').textContent = 'Created ' + r.version + ' ✓'; vSettings();
  } catch (e) { $('#cmsg').textContent = e.message; }
};
window.rollbackCfg = async (version) => {
  if (!confirm('Version ' + version + ' par rollback karein? Uska content nayi version bankar active hoga.')) return;
  try {
    const r = await post('/api/v2/admin/config', { action: 'rollback', version, founder_decision_ref: 'Rollback to ' + version + ' from Admin' });
    alert('Rollback ho gaya — nayi active version: ' + r.version); vSettings();
  } catch (e) { alert(e.message); }
};
window.saveSiteSettings = async () => {
  try {
    await post('/api/v2/admin/site-settings', {
      mascot_name: $('#ssMascot').value.trim(), mascot_greeting_en: $('#ssGreetEn').value.trim(), mascot_greeting_hi: $('#ssGreetHi').value.trim(),
      seller_name: $('#ssSeller').value.trim(), seller_address: $('#ssSellerAddr').value.trim(), seller_gstin: $('#ssGstin').value.trim(),
      grievance_name: $('#ssGrName').value.trim(), grievance_email: $('#ssGrEmail').value.trim(), grievance_phone: $('#ssGrPhone').value.trim(),
      country_of_origin: $('#ssOrigin').value.trim(), marketed_by: $('#ssMarketed').value.trim(), manufactured_by: $('#ssManufactured').value.trim(), consumer_care: $('#ssCare').value.trim(),
      delivery_days_pickup: $('#ssDaysPickup').value.trim(), delivery_days_local: $('#ssDaysLocal').value.trim(), delivery_days_india: $('#ssDaysIndia').value.trim(), return_address: $('#ssReturnAddr').value.trim(),
    });
    $('#ssmsg').textContent = 'Saved ✓';
  } catch (e) { $('#ssmsg').textContent = e.message; }
};
window.changePw = async () => {
  try {
    const n1 = $('#pwNew').value, n2 = $('#pwNew2').value;
    if (n1 !== n2) { $('#pwmsg').textContent = 'Dono naye password ek jaise nahi hain.'; return; }
    await post('/api/v2/admin/change-password', { currentPassword: $('#pwCur').value, newPassword: n1 });
    $('#pwCur').value = ''; $('#pwNew').value = ''; $('#pwNew2').value = '';
    $('#pwmsg').textContent = 'Password badal gaya ✓';
  } catch (e) { $('#pwmsg').textContent = e.message; }
};
window.createVersion = async () => {
  try {
    const config = JSON.parse($('#cjson').value);
    const r = await post('/api/v2/admin/config', { config, founder_decision_ref: $('#cref').value.trim() });
    $('#cmsg').textContent = 'Created ' + r.version + ' ✓'; vSettings();
  } catch (e) { $('#cmsg').textContent = e.message; }
};

// ---------------- boot ----------------
(async () => {
  const t = sessionStorage.getItem('aangan_admin');
  if (!t) { // probe: is admin even enabled?
    try { await fetch('/api/v2/admin/overview'); const r = await fetch('/api/v2/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); if (r.status === 403) return offPage(); } catch (_) {}
    return loginPage();
  }
  try { const d = await api('/api/v2/admin/dashboard'); ADMIN = { name: d.admin.name, role: d.admin.role }; shell(); }
  catch (e) { if (e.status === 403) return offPage(); sessionStorage.removeItem('aangan_admin'); loginPage(); }
})();
