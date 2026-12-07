-- AANGAN v2 — Migration 010 (2026-11-30 complete product edit):
-- rate limiting, vendor-confirmation stamp on orders, replacement-order link,
-- and a hard one-check-in-per-day wall at the DB level.

CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT PRIMARY KEY,
  count        INT NOT NULL DEFAULT 0,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_until TIMESTAMPTZ
);

-- Vendor confirmation: in vendor stock mode the admin must record that the
-- vendor/manufacturer said YES for this order before payment is verified
-- (the tick is enforced in verifyPayment when config requires it).
ALTER TABLE orders ADD COLUMN IF NOT EXISTS vendor_confirmed_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS vendor_confirmed_by TEXT;

-- Free-replacement orders link back to the order they replace.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS replacement_of UUID REFERENCES orders(id);

-- One check-in award per customer per IST day, enforced by the database
-- (the advisory lock in lib/checkin.js makes the common path race-free;
-- this index is the backstop).
CREATE UNIQUE INDEX IF NOT EXISTS idx_points_checkin_day
  ON points_ledger (customer_id, ((created_at AT TIME ZONE 'Asia/Kolkata')::date))
  WHERE type = 'earn_checkin';

-- Admin customer list must not count expired-but-unswept points as available
-- (complete-edit fix: the old view overstated balances until the sweeper ran).
CREATE OR REPLACE VIEW points_balances AS
  SELECT customer_id,
         COALESCE(SUM(points) FILTER (WHERE status = 'available' AND (points < 0 OR expires_at IS NULL OR expires_at > now())), 0) AS available_points,
         COALESCE(SUM(points) FILTER (WHERE status = 'locked'), 0) AS locked_points
    FROM points_ledger GROUP BY customer_id;
