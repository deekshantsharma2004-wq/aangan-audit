// Server-side cart for signed-in customers (carts/cart_items). Guests keep a
// device-local bag, but EVERY price still comes from /api/v2/price — the cart
// never carries prices of its own, only pid + qty.
const { query, withTx } = require('./db');

async function getOrCreateCart(client, customerId) {
  const ex = await client.query('SELECT * FROM carts WHERE customer_id = $1 ORDER BY created_at ASC LIMIT 1', [customerId]);
  if (ex.rows.length) return ex.rows[0];
  return (await client.query('INSERT INTO carts (customer_id) VALUES ($1) RETURNING *', [customerId])).rows[0];
}

async function cartView(client, customerId) {
  const cart = await getOrCreateCart(client, customerId);
  const items = (await client.query(
    `SELECT p.public_pid AS pid, p.slug, p.creative_name AS name, ci.qty, p.availability_status
       FROM cart_items ci JOIN products p ON p.id = ci.product_id
      WHERE ci.cart_id = $1 ORDER BY p.public_pid`, [cart.id])).rows;
  return { cartId: cart.id, items };
}

// Validate + normalise an incoming [{pid, qty}] list against the live catalogue:
// only Published products may enter a bag (any availability — an out-of-stock item
// is shown honestly in the bag and rejected at order time, exactly as the
// storefront card shows it cannot be added; here we keep it visible but flagged).
async function normaliseItems(client, items) {
  const out = [];
  const dropped = [];
  const byProduct = new Map();
  // Complete-edit fix (B-21): unknown/unpublished pids are REPORTED back
  // instead of silently shrinking the customer's bag; list length is capped.
  // R9: duplicate pids in one list are folded (qty summed, capped at 99) —
  // before, setCart hit the UNIQUE (cart_id, product_id) constraint and
  // 500'd on a doubled entry.
  for (const it of (Array.isArray(items) ? items : []).slice(0, 50)) {
    // R11: strict quantities — garbage (2.7, "3abc") is dropped, never truncated into a real qty.
    const qn = (typeof it.qty === 'string' && /^\d+$/.test(it.qty.trim())) ? Number(it.qty) : it.qty;
    const qty = (Number.isInteger(qn) && qn >= 1 && qn <= 99) ? qn : 0;
    if (!qty) continue;
    const p = (await client.query("SELECT id FROM products WHERE public_pid = $1 AND publication_status = 'published'", [it.pid])).rows[0];
    if (p) byProduct.set(p.id, Math.min(99, (byProduct.get(p.id) || 0) + qty)); else dropped.push(it.pid);
  }
  for (const [product_id, qty] of byProduct) out.push({ product_id, qty });
  return { items: out, dropped };
}

async function setCart(customerId, items) {
  return withTx(async (client) => {
    const cart = await getOrCreateCart(client, customerId);
    const { items: norm, dropped } = await normaliseItems(client, items);
    await client.query('DELETE FROM cart_items WHERE cart_id = $1', [cart.id]);
    for (const n of norm) await client.query('INSERT INTO cart_items (cart_id, product_id, qty) VALUES ($1,$2,$3)', [cart.id, n.product_id, n.qty]);
    await client.query('UPDATE carts SET updated_at = now() WHERE id = $1', [cart.id]);
    const view = await cartView(client, customerId);
    return { ...view, dropped };
  });
}

async function mergeCart(customerId, items) {
  return withTx(async (client) => {
    const cart = await getOrCreateCart(client, customerId);
    const { items: norm, dropped } = await normaliseItems(client, items);
    for (const n of norm) await client.query(
      `INSERT INTO cart_items (cart_id, product_id, qty) VALUES ($1,$2,$3)
       ON CONFLICT (cart_id, product_id) DO UPDATE SET qty = LEAST(99, cart_items.qty + EXCLUDED.qty)`,
      [cart.id, n.product_id, n.qty]);
    await client.query('UPDATE carts SET updated_at = now() WHERE id = $1', [cart.id]);
    const view = await cartView(client, customerId);
    return { ...view, dropped };
  });
}

module.exports = { getOrCreateCart, cartView, setCart, mergeCart };
