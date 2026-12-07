-- AANGAN v2 — Migration 007 (Phase 3): message jobs can be DROPPED by the freshness
-- sweeper (stale queued jobs are marked dropped, never sent late — design pack §1.5/§6).
-- Kept in its own file: ALTER TYPE ... ADD VALUE must not share a transaction with
-- statements that use the new value.
ALTER TYPE message_status_enum ADD VALUE IF NOT EXISTS 'dropped';
