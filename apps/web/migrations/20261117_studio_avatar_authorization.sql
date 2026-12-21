-- Stage only until upload, revoke and worker authorization use this contract.
CREATE TABLE IF NOT EXISTS studio_avatar_authorization (
  asset_id uuid PRIMARY KEY,
  notebook_id uuid NOT NULL,
  owner_id text NOT NULL,
  asset_version integer NOT NULL CHECK (asset_version > 0),
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  revoked_at timestamptz
);

CREATE TABLE IF NOT EXISTS studio_avatar_inference_start (
  output_id uuid PRIMARY KEY,
  asset_id uuid NOT NULL REFERENCES studio_avatar_authorization(asset_id),
  asset_version integer NOT NULL,
  sha256 text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- The caller must bind these arguments to a verified signed job. Call after
-- acquiring the GPU lock. A duplicate output, including after crash, fails
-- closed. Recovery requires a fresh output ID and fresh authorization.
CREATE OR REPLACE FUNCTION studio_claim_avatar_inference(
  p_output uuid, p_asset uuid, p_notebook uuid, p_owner text,
  p_version integer, p_sha256 text
) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE
  current_asset studio_avatar_authorization%ROWTYPE;
  claimed uuid;
BEGIN
  SELECT * INTO current_asset FROM studio_avatar_authorization
    WHERE asset_id = p_asset FOR UPDATE;
  IF NOT FOUND OR current_asset.revoked_at IS NOT NULL
    OR current_asset.notebook_id IS DISTINCT FROM p_notebook
    OR current_asset.owner_id IS DISTINCT FROM p_owner
    OR current_asset.asset_version IS DISTINCT FROM p_version
    OR current_asset.sha256 IS DISTINCT FROM p_sha256 THEN
    RETURN false;
  END IF;
  INSERT INTO studio_avatar_inference_start(output_id, asset_id, asset_version, sha256)
    VALUES (p_output, p_asset, p_version, p_sha256)
    ON CONFLICT (output_id) DO NOTHING RETURNING output_id INTO claimed;
  RETURN claimed IS NOT NULL;
END;
$$;

CREATE OR REPLACE FUNCTION studio_revoke_avatar_authorization(
  p_asset uuid, p_notebook uuid, p_owner text
) RETURNS boolean LANGUAGE sql AS $$
  WITH revoked AS (
    UPDATE studio_avatar_authorization SET revoked_at = clock_timestamp()
    WHERE asset_id = p_asset AND notebook_id = p_notebook AND owner_id = p_owner
      AND revoked_at IS NULL
    RETURNING asset_id
  )
  SELECT EXISTS(SELECT 1 FROM revoked);
$$;
