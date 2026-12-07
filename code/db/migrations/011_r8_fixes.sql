-- AANGAN v2 — Migration 011 (2026-11-30 R8 fix round):
-- R8 user-test found 3 blockers that all trace back to migration 010 gaps:
--  1. lib/orders.js vendorConfirm() sets fulfilment_tasks.stage =
--     'vendor_confirmed', but the enum never got that value -> crash, and
--     vendor mode (the default) could not verify a single payment.
--  2. createReplacement() inserts a payments row with method 'replacement',
--     but the CHECK only allowed upi_manual/gateway -> crash.
-- Both fixed here at the DB level (the code was already correct).

-- 1. Vendor-confirmation stage. (ADD VALUE inside a transaction is fine on
--    PG12+ as long as the value is not USED in the same transaction —
--    migrate.js runs each file in its own transaction and this file only
--    adds the value.)
ALTER TYPE fulfilment_stage_enum ADD VALUE IF NOT EXISTS 'vendor_confirmed';

-- 2. Free-replacement orders carry a Rs 0 payments row with method
--    'replacement' (a record, not a real payment — keep it distinct from
--    upi_manual so payment reports never mix the two).
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_method_check;
ALTER TABLE payments ADD CONSTRAINT payments_method_check
  CHECK (method IN ('upi_manual', 'gateway', 'replacement'));
