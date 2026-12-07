-- AANGAN v2 — Migration 004: operations (fulfilment/QC/shipments/support) + WhatsApp/messaging
-- Foundation §5.6–§5.7
CREATE TYPE fulfilment_stage_enum AS ENUM ('stock_check','pick','qc','pack','dispatch_ready','dispatched','delivered','exception');
CREATE TABLE fulfilment_tasks (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   UUID NOT NULL REFERENCES orders(id),
  stage      fulfilment_stage_enum NOT NULL DEFAULT 'stock_check',
  assignee   TEXT,
  checklist  JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE qc_records (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id              UUID NOT NULL REFERENCES orders(id),
  photo_refs            TEXT[] NOT NULL DEFAULT '{}',     -- >= 3 required for Packed (§7.3 gate)
  packing_evidence_ref  TEXT,
  passed                BOOLEAN NOT NULL DEFAULT false,
  checked_by            TEXT NOT NULL,
  checked_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE shipments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      UUID NOT NULL REFERENCES orders(id),
  carrier       TEXT,
  tracking_ref  TEXT,
  label_ref     TEXT,
  dispatched_at TIMESTAMPTZ,
  delivered_at  TIMESTAMPTZ
);

CREATE TABLE support_tickets (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE,
  customer_id   UUID REFERENCES customers(id),
  order_id      UUID REFERENCES orders(id),
  category      TEXT NOT NULL CHECK (category IN ('damage','wrong','missing','defect','change_of_mind','other')),
  evidence      JSONB,
  status        TEXT NOT NULL DEFAULT 'open',
  decision      TEXT CHECK (decision IN ('replacement','refund','exchange','rejected_with_reason')),
  resolution    TEXT,
  sla_due       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- WhatsApp / messaging ----------
CREATE TABLE whatsapp_config (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  waba_id         TEXT,
  phone_number_id TEXT,
  display_number  TEXT,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
  -- SECRETS NEVER LIVE HERE: tokens/app secret only in env vars (founder secure entry)
);

CREATE TABLE wa_templates (
  id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name     TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('utility','marketing')),
  language TEXT NOT NULL DEFAULT 'en',
  status   TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('approved','pending','rejected')),
  body_ref TEXT
);

CREATE TABLE wa_optins (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES customers(id),
  phone       TEXT NOT NULL,
  purpose     TEXT NOT NULL CHECK (purpose IN ('transactional','support','marketing')),
  status      TEXT NOT NULL CHECK (status IN ('opted_in','opted_out')),
  source      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (phone, purpose)
);

CREATE TYPE message_status_enum AS ENUM ('created','queued','submitted','sent','delivered','read','failed','rejected');
CREATE TABLE message_jobs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind            TEXT NOT NULL CHECK (kind IN ('customer_update','internal_alert','vendor_request')),
  recipient       TEXT NOT NULL,
  template_id     UUID REFERENCES wa_templates(id),
  template_name   TEXT,
  payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
  status          message_status_enum NOT NULL DEFAULT 'created',
  attempts        INT NOT NULL DEFAULT 0,
  next_retry_at   TIMESTAMPTZ,
  provider_msg_id TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE webhook_inbox (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider          TEXT NOT NULL CHECK (provider IN ('meta','payment')),
  event_id          TEXT NOT NULL,
  raw_body          TEXT NOT NULL,                        -- preserved verbatim for signature checks
  signature_valid   BOOLEAN,
  received_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at      TIMESTAMPTZ,
  processing_status TEXT NOT NULL DEFAULT 'received'
                    CHECK (processing_status IN ('received','processed','duplicate','rejected_bad_signature','failed')),
  processing_note   TEXT,
  UNIQUE (provider, event_id)                             -- the dedupe wall
);
