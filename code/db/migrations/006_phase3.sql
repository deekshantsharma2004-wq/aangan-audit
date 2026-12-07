-- AANGAN v2 — Migration 006 (Phase 3): product display fields, image approval backfill,
-- customer sessions + login codes, ops pause switches, admin uploads.
-- Locked rules honoured: per-image officer approval gates what the storefront may show;
-- pause switches are data (ops_state), never code edits; uploads are QC evidence refs.

-- ---------- Product display fields (seeded from products.json public record) ----------
ALTER TABLE products ADD COLUMN IF NOT EXISTS tray_warning BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS use_line TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS kind TEXT;

-- ---------- Per-image approval: the seeded 315 images are the Officer-cleared
-- versions of record (base sweep + M3 verdicts), so they are approved; any NEW
-- image row starts pending_review and stays invisible on the storefront until approved.
ALTER TABLE product_images ALTER COLUMN officer_status SET DEFAULT 'pending_review';
UPDATE product_images SET officer_status = 'approved' WHERE officer_status IS NULL;

-- ---------- Customer sessions + one-time login codes (phone sign-in) ----------
CREATE TABLE IF NOT EXISTS customer_sessions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash   TEXT NOT NULL UNIQUE,                      -- only the hash is stored; revocable
  customer_id  UUID NOT NULL REFERENCES customers(id),
  expires_at   TIMESTAMPTZ NOT NULL,
  ip           TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS customer_sessions_customer_idx ON customer_sessions (customer_id);

CREATE TABLE IF NOT EXISTS customer_login_codes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone       TEXT NOT NULL,
  code_hash   TEXT NOT NULL,                              -- SHA-256 of the code; the code itself is never stored
  expires_at  TIMESTAMPTZ NOT NULL,
  attempts    INT NOT NULL DEFAULT 0,
  consumed_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customer_login_codes_phone_idx ON customer_login_codes (phone, created_at DESC);

-- ---------- Ops pause switches (locked triggers, foundation §4.7) ----------
-- value shape: {"paused": bool, "reason": text, "by": actor, "at": iso, "auto": bool}
CREATE TABLE IF NOT EXISTS ops_state (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO ops_state (key, value, updated_by) VALUES
  ('points_paused',   '{"paused": false}'::jsonb, 'system'),
  ('seeds_paused',    '{"paused": false}'::jsonb, 'system'),
  ('referral_paused', '{"paused": false}'::jsonb, 'system')
ON CONFLICT (key) DO NOTHING;

-- ---------- Admin uploads (QC photos / packing evidence, local era) ----------
-- In production these refs become object-storage keys; the qc_records contract
-- (photo_refs TEXT[]) is unchanged.
CREATE TABLE IF NOT EXISTS admin_uploads (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  data_url   TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
