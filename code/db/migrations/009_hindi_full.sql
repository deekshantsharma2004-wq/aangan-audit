-- AANGAN v2 — Migration 009 (2026-11-30 upgrade round): full Hindi catalogue.
-- Hindi display name (same truth-map aesthetic name, Devanagari script), Hindi colour,
-- Hindi "included" and Hindi use-line per product; Hindi category names.
ALTER TABLE products ADD COLUMN IF NOT EXISTS name_hi TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS colour_hi TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS included_hi TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS not_included_hi TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS use_line_hi TEXT;

ALTER TABLE categories ADD COLUMN IF NOT EXISTS name_hi TEXT;
