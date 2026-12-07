-- AANGAN v2 — Migration 001: extensions, versioned business config, catalogue domain
-- Foundation: FULLSTACK_UPGRADE_ARCHITECTURE_2026-11-13.md §5.1–§5.2
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- Business config (versioned, never edited in place) ----------
CREATE TABLE business_config (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version       TEXT NOT NULL,
  config        JSONB NOT NULL,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  founder_decision_ref TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (version)
);
CREATE UNIQUE INDEX business_config_one_active ON business_config (is_active) WHERE is_active;

-- ---------- Catalogue ----------
CREATE TABLE categories (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TYPE publication_status_enum AS ENUM ('draft','under_review','published','hidden');
CREATE TYPE availability_status_enum AS ENUM ('in_stock','out_of_stock','temp_unavailable');
CREATE TYPE image_approval_enum AS ENUM ('pending_review','approved');

CREATE TABLE products (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku                 TEXT NOT NULL UNIQUE,               -- AAN-<MODEL><VARIANT>, backend/Admin only
  public_pid          TEXT NOT NULL UNIQUE,               -- storefront pid (p001...), the only public handle
  slug                TEXT NOT NULL UNIQUE,
  model_id            TEXT NOT NULL,                      -- internal supplier model, never customer-facing
  variant             TEXT NOT NULL DEFAULT '',
  creative_name       TEXT NOT NULL,
  price_paise         BIGINT NOT NULL CHECK (price_paise >= 0),
  mrp_paise           BIGINT CHECK (mrp_paise IS NULL OR mrp_paise >= 0),
  per_set             BOOLEAN NOT NULL DEFAULT false,
  set_components      JSONB,                              -- PER SET: exactly 2 {sku, size_printed}
  size_printed        TEXT NOT NULL,                      -- verbatim, direction never reinterpreted
  size_height_cm      NUMERIC,
  size_dia_cm         NUMERIC,
  colour_text         TEXT,
  description         TEXT,
  included_text       TEXT,
  not_included_text   TEXT,
  publication_status  publication_status_enum NOT NULL DEFAULT 'draft',
  availability_status availability_status_enum NOT NULL DEFAULT 'in_stock',
  image_approval      image_approval_enum NOT NULL DEFAULT 'pending_review',
  campaign_eligible   BOOLEAN NOT NULL DEFAULT false,
  set_eligible_300    BOOLEAN NOT NULL DEFAULT false,     -- true only for Rs 300 singles
  category_id         UUID REFERENCES categories(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Slot is free TEXT (hero, gallery-2, gallery-3, ...): galleries carry up to 7 images.
CREATE TABLE product_images (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id    UUID NOT NULL REFERENCES products(id),
  slot          TEXT NOT NULL,
  file_ref      TEXT NOT NULL,
  version_label TEXT,
  render_label  BOOLEAN NOT NULL DEFAULT true,
  officer_status TEXT,
  is_current    BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- exactly one current file per (product, slot)
CREATE UNIQUE INDEX product_images_one_current ON product_images (product_id, slot) WHERE is_current;

CREATE TABLE shop_the_look (
  scene_id   TEXT NOT NULL,
  product_id UUID NOT NULL REFERENCES products(id),
  PRIMARY KEY (scene_id, product_id)
);

CREATE TABLE bundles (
  code         TEXT PRIMARY KEY,                          -- SET3 / SET4 / SET5
  price_paise  BIGINT NOT NULL CHECK (price_paise >= 0),
  seed_packets INT NOT NULL DEFAULT 0
);
