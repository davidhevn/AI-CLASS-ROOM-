CREATE TABLE IF NOT EXISTS studio_avatar_execution_journal (
  output_id uuid PRIMARY KEY REFERENCES studio_avatar_inference_start(output_id),
  claim_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  worker_execution_id uuid,
  state text NOT NULL CHECK (state IN ('CLAIMED','RUNNING','SUCCEEDED','FAILED','UNKNOWN','RECONCILIATION_REQUIRED')),
  started_at timestamptz NOT NULL,
  heartbeat_at timestamptz,
  subprocess_pid integer,
  subprocess_exit_code integer,
  artifact_key text,
  artifact_sha256 text CHECK (artifact_sha256 ~ '^[0-9a-f]{64}$'),
  terminal_at timestamptz,
  error_code text
);
