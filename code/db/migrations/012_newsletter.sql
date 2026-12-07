-- AANGAN v2 — Migration 012 (2026-12-05 complete-website round):
-- Newsletter ("Mitti letters") subscribers. Additive only.
-- Consent-first: a row exists only after the visitor ticks the consent box
-- and submits. Unsubscribe is a token link (no login needed).
CREATE TABLE newsletter_subscribers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email           TEXT NOT NULL UNIQUE,
  consent_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  unsub_token     TEXT NOT NULL UNIQUE,
  unsubscribed_at TIMESTAMPTZ,
  source          TEXT NOT NULL DEFAULT 'homepage',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX newsletter_subscribers_active_idx
  ON newsletter_subscribers (created_at) WHERE unsubscribed_at IS NULL;
