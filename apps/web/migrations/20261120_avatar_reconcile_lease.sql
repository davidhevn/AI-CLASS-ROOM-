-- Additive, QA first. Scheduler leases survive process restarts.
ALTER TABLE studio_avatar_execution_journal
  ADD COLUMN IF NOT EXISTS reconcile_lease_id uuid,
  ADD COLUMN IF NOT EXISTS reconcile_lease_until timestamptz,
  ADD COLUMN IF NOT EXISTS reconcile_attempts integer NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS studio_avatar_reconcile_due
  ON studio_avatar_execution_journal (reconcile_lease_until, heartbeat_at);
