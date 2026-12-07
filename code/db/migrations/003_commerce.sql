-- AANGAN v2 — Migration 003: commerce domain (carts, orders, payments, refunds, offers)
-- Foundation §5.5 + §6 (three status axes). Money is integer PAISE everywhere.
CREATE TABLE carts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES customers(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE cart_items (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id    UUID NOT NULL REFERENCES carts(id),
  product_id UUID NOT NULL REFERENCES products(id),
  qty        INT NOT NULL CHECK (qty > 0),
  UNIQUE (cart_id, product_id)
);

CREATE TYPE fulfilment_enum AS ENUM ('pickup','local','india');
CREATE TYPE order_axis_enum AS ENUM ('created','confirmed','processing','closed','on_hold','exception','cancelled');
CREATE TYPE payment_axis_enum AS ENUM ('not_initiated','pending','verification_pending','paid','failed','refunded','partially_refunded','disputed');
CREATE TYPE fulfilment_axis_enum AS ENUM ('awaiting_reservation','stock_reserved','stock_verified','picking','qc_pending','packed','dispatch_ready','shipped','out_for_delivery','delivered','return_received','closed');

CREATE TABLE orders (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number          TEXT NOT NULL UNIQUE,
  idempotency_key       TEXT NOT NULL UNIQUE,
  customer_id           UUID REFERENCES customers(id),
  customer_name_snapshot TEXT NOT NULL,
  phone_snapshot        TEXT NOT NULL,
  address_snapshot      JSONB,
  fulfilment            fulfilment_enum NOT NULL,
  pincode               TEXT,
  goods_paise           BIGINT NOT NULL CHECK (goods_paise >= 0),
  shipping_paise        BIGINT NOT NULL CHECK (shipping_paise >= 0),
  discount_paise        BIGINT NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  total_paise           BIGINT NOT NULL CHECK (total_paise >= 0),
  offer_value_paise     BIGINT NOT NULL DEFAULT 0,        -- the ROLLING-5 "O"
  seed_packets          INT NOT NULL DEFAULT 0,
  seed_value_status     TEXT NOT NULL DEFAULT 'unpriced' CHECK (seed_value_status IN ('priced','unpriced')),
  status_order          order_axis_enum NOT NULL DEFAULT 'created',
  status_payment        payment_axis_enum NOT NULL DEFAULT 'not_initiated',
  status_fulfilment     fulfilment_axis_enum NOT NULL DEFAULT 'awaiting_reservation',
  source                TEXT NOT NULL DEFAULT 'website',  -- website | legacy_device_order
  test_mode             BOOLEAN NOT NULL DEFAULT false,
  config_version        TEXT NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (total_paise = goods_paise - discount_paise + shipping_paise)
);

CREATE TYPE order_line_type AS ENUM ('single','set_member','set_price_line','addon','per_set');
CREATE TABLE order_items (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id            UUID NOT NULL REFERENCES orders(id),
  product_id          UUID REFERENCES products(id),
  sku_snapshot        TEXT NOT NULL,
  name_snapshot       TEXT NOT NULL,
  qty                 INT NOT NULL CHECK (qty > 0),
  unit_price_paise    BIGINT NOT NULL CHECK (unit_price_paise >= 0),
  line_type           order_line_type NOT NULL,
  set_group           TEXT,
  component_manifest  JSONB
);

CREATE TABLE order_status_history (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    UUID NOT NULL REFERENCES orders(id),
  axis        TEXT NOT NULL CHECK (axis IN ('order','payment','fulfilment')),
  from_state  TEXT,
  to_state    TEXT NOT NULL,
  actor       TEXT NOT NULL,
  reason      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         UUID NOT NULL REFERENCES orders(id),
  method           TEXT NOT NULL CHECK (method IN ('upi_manual','gateway')),
  provider         TEXT,
  provider_txn_ref TEXT,
  amount_paise     BIGINT NOT NULL CHECK (amount_paise >= 0),
  status           payment_axis_enum NOT NULL DEFAULT 'pending',
  verified_by      TEXT,
  verified_at      TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE refunds (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         UUID NOT NULL REFERENCES orders(id),
  amount_paise     BIGINT NOT NULL CHECK (amount_paise >= 0),
  scope            TEXT NOT NULL CHECK (scope IN ('full','partial')),
  item_allocation  JSONB,                                 -- per-item shares for ROLLING-5 maths
  status           TEXT NOT NULL DEFAULT 'initiated' CHECK (status IN ('initiated','processed','failed')),
  initiated_by     TEXT NOT NULL,
  initiated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  provider_ref     TEXT
);

CREATE TABLE shipping_calculations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      UUID NOT NULL REFERENCES orders(id),
  rule_version  TEXT NOT NULL,
  shipping_rule TEXT NOT NULL,                            -- SHIPPING_RULE flag value at pricing time
  fulfilment    fulfilment_enum NOT NULL,
  units_charged INT NOT NULL,
  per_pot_paise BIGINT NOT NULL,
  total_paise   BIGINT NOT NULL,
  label_shown   TEXT
);

CREATE TABLE offers_ledger (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id              UUID NOT NULL UNIQUE REFERENCES orders(id),
  goods_paise           BIGINT NOT NULL,                  -- G
  offer_value_paise     BIGINT NOT NULL,                  -- O (final, after caps + trim)
  components            JSONB NOT NULL,                   -- {points, coupon, referral, seed, gift} + statuses
  allowance_at_checkout BIGINT NOT NULL,                  -- A at checkout time
  trimmed               BOOLEAN NOT NULL DEFAULT false,
  window_snapshot       JSONB,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE coupons (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code          TEXT NOT NULL UNIQUE,
  discount_paise BIGINT CHECK (discount_paise IS NULL OR discount_paise >= 0),
  discount_percent NUMERIC CHECK (discount_percent IS NULL OR discount_percent >= 0),
  min_goods_paise BIGINT NOT NULL DEFAULT 0,
  starts_at     TIMESTAMPTZ,
  ends_at       TIMESTAMPTZ,
  usage_cap     INT,
  used_count    INT NOT NULL DEFAULT 0,
  active        BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Late FKs for inventory tables created in migration 002
ALTER TABLE stock_movements    ADD CONSTRAINT stock_movements_order_fk    FOREIGN KEY (order_id) REFERENCES orders(id);
ALTER TABLE stock_reservations ADD CONSTRAINT stock_reservations_order_fk FOREIGN KEY (order_id) REFERENCES orders(id);
CREATE INDEX stock_reservations_order_idx ON stock_reservations (order_id);
CREATE INDEX order_items_order_idx ON order_items (order_id);
CREATE INDEX orders_phone_idx ON orders (phone_snapshot);
