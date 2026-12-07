-- AANGAN v2 — Migration 005: Admin/security + retention (points, referrals, creators, gifts)
-- Foundation §5.8–§5.10
CREATE TYPE admin_role_enum AS ENUM ('owner','super_admin','operations','orders','inventory','support','marketing','finance','content','auditor_readonly');
CREATE TABLE admin_users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,                            -- bcrypt; set via secure setup flow only. NO shared PIN anywhere.
  role          admin_role_enum NOT NULL DEFAULT 'auditor_readonly',
  mfa_secret    TEXT,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
  last_login    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE admin_sessions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash   TEXT NOT NULL UNIQUE,                      -- only the hash is stored; revocable
  admin_id     UUID NOT NULL REFERENCES admin_users(id),
  expires_at   TIMESTAMPTZ NOT NULL,
  ip           TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at   TIMESTAMPTZ
);

CREATE TABLE audit_log (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('admin','customer','system')),
  actor_id   UUID,
  actor_name TEXT NOT NULL,
  action     TEXT NOT NULL,
  entity     TEXT NOT NULL,
  entity_id  TEXT,
  old_value  JSONB,
  new_value  JSONB,
  ip         TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  -- APPEND-ONLY
);

-- ---------- Retention ----------
CREATE TYPE points_type_enum AS ENUM ('earn_purchase','earn_checkin','earn_streak','earn_referral','earn_creator','redeem','expire','void_refund','adjust');
CREATE TYPE points_status_enum AS ENUM ('locked','available','redeemed','expired','voided');
CREATE TABLE points_ledger (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id),
  type        points_type_enum NOT NULL,
  points      INT NOT NULL,                               -- signed
  order_id    UUID REFERENCES orders(id),
  unlock_at   TIMESTAMPTZ,
  expires_at  TIMESTAMPTZ,
  status      points_status_enum NOT NULL DEFAULT 'available',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
  -- APPEND-ONLY; balance is a computed view, never a stored editable number
);

-- Ledger model: earn rows are positive (locked -> available); redeem/expire/void rows are
-- negative entries or forward status transitions. Balance = plain SUM by status bucket.
CREATE VIEW points_balances AS
  SELECT customer_id,
         COALESCE(SUM(points) FILTER (WHERE status = 'available'), 0) AS available_points,
         COALESCE(SUM(points) FILTER (WHERE status = 'locked'), 0) AS locked_points
    FROM points_ledger GROUP BY customer_id;

CREATE TYPE referral_status_enum AS ENUM ('attributed','discount_applied','delivered','points_issued','void');
CREATE TABLE referrals (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_customer_id UUID NOT NULL REFERENCES customers(id),
  referee_customer_id  UUID REFERENCES customers(id),
  code                 TEXT NOT NULL,
  order_id             UUID REFERENCES orders(id),
  status               referral_status_enum NOT NULL DEFAULT 'attributed',
  fraud_flags          JSONB NOT NULL DEFAULT '{}'::jsonb,  -- same phone/address/UPI/card/device
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- a customer's personal referral code lookup lives on creators-style code; referral codes are per-customer:
CREATE TABLE referral_codes (
  customer_id UUID PRIMARY KEY REFERENCES customers(id),
  code        TEXT NOT NULL UNIQUE
);

CREATE TYPE creator_status_enum AS ENUM ('applied','approved','rejected','suspended');
CREATE TABLE creators (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id),
  status      creator_status_enum NOT NULL DEFAULT 'applied',
  unique_code TEXT NOT NULL UNIQUE,
  unique_link TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE commission_ledger (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id            UUID NOT NULL REFERENCES creators(id),
  order_id              UUID NOT NULL REFERENCES orders(id),
  eligible_revenue_paise BIGINT NOT NULL,
  rate_percent          NUMERIC NOT NULL DEFAULT 6.00,
  amount_paise          BIGINT NOT NULL,
  status                TEXT NOT NULL DEFAULT 'pending_approval'
                        CHECK (status IN ('pending_approval','approved_payable','reversed')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
  -- rows are BORN pending_approval; NO payout table exists until founder financial approval
);

CREATE TABLE campaign_gifts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        UUID NOT NULL REFERENCES orders(id),
  gift_sku        TEXT NOT NULL REFERENCES products(sku),
  approved_by     TEXT NOT NULL,                          -- named admin; Rs 1,799+ rule enforced at creation
  stock_movement_id UUID REFERENCES stock_movements(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
