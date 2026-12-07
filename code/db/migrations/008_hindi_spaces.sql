-- AANGAN v2 — Migration 008 (2026-11-30 GitHub build): Hindi catalogue fields,
-- the 8 customer spaces, image labels/order, and the set-eligibility rename
-- (base single price is Rs 450 on the provisional card, not Rs 300).
-- Also: 'cancelled' payment state for orders cancelled before payment confirm.
ALTER TYPE payment_axis_enum ADD VALUE IF NOT EXISTS 'cancelled';

ALTER TABLE products ADD COLUMN IF NOT EXISTS subtitle_en TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS subtitle_hi TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS description_hi TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS note_text TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS note_hi TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS size_display TEXT;
-- spaces: JSON array of slugs from the locked 8 (living, balcony, bedroom, desk,
-- shelf, dining, gifting, bathroom). Never any other space word.
ALTER TABLE products ADD COLUMN IF NOT EXISTS spaces JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE products RENAME COLUMN set_eligible_300 TO set_eligible_base;

ALTER TABLE product_images ADD COLUMN IF NOT EXISTS label TEXT;
ALTER TABLE product_images ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;
