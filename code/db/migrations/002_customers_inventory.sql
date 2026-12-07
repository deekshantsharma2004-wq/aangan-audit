-- AANGAN v2 — Migration 002: customers + consent, inventory ledger + reservations
-- Foundation §5.3–§5.4
CREATE TABLE customers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone       TEXT UNIQUE,                                -- normalised 10-digit
  name        TEXT,
  email       TEXT,
  created_via TEXT NOT NULL DEFAULT 'checkout',
  status      TEXT NOT NULL DEFAULT 'active',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE customer_addresses (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id  UUID NOT NULL REFERENCES customers(id),
  label        TEXT,
  address_text TEXT NOT NULL,
  pincode      TEXT NOT NULL,
  is_default   BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE consent_records (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id),
  channel     TEXT NOT NULL,                              -- whatsapp / email / marketing
  purpose     TEXT NOT NULL,                              -- transactional / support / marketing
  granted     BOOLEAN NOT NULL,
  source      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Inventory ----------
CREATE TABLE inventory (
  sku                     TEXT PRIMARY KEY REFERENCES products(sku),
  on_hand                 INT NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved                INT NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  damaged                 INT NOT NULL DEFAULT 0 CHECK (damaged >= 0),
  available               INT GENERATED ALWAYS AS (on_hand - reserved - damaged) STORED,
  low_stock_threshold     INT NOT NULL DEFAULT 0,
  last_physical_count_at  TIMESTAMPTZ,
  last_physical_count_qty INT,
  CHECK (reserved + damaged <= on_hand)
);

CREATE TYPE stock_movement_type AS ENUM
  ('received','reserved','released','deducted','damaged','adjustment','returned','gift_reserved','gift_given');
CREATE TABLE stock_movements (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku        TEXT NOT NULL REFERENCES products(sku),
  type       stock_movement_type NOT NULL,
  qty_delta  INT NOT NULL,
  order_id   UUID,                                        -- FK added in migration 003 (orders not yet created)
  actor      TEXT NOT NULL,                               -- named actor, always
  reason     TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  -- APPEND-ONLY: no UPDATE/DELETE path in application code
);

CREATE TYPE reservation_status_enum AS ENUM ('active','consumed','released','expired');
CREATE TABLE stock_reservations (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   UUID NOT NULL,                               -- FK added in migration 003
  sku        TEXT NOT NULL REFERENCES products(sku),
  qty        INT NOT NULL CHECK (qty > 0),
  expires_at TIMESTAMPTZ NOT NULL,
  status     reservation_status_enum NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
