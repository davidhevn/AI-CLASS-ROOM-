-- Atomic version for Studio jobs. Legacy draft claim is not used here.
ALTER TABLE studio_avatar_inference_start
  ADD COLUMN IF NOT EXISTS claim_id uuid NOT NULL DEFAULT gen_random_uuid();

CREATE OR REPLACE FUNCTION studio_claim_bound_avatar(
  p_output uuid, p_asset uuid, p_version integer, p_sha256 text
) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  current_asset studio_avatar_authorization%ROWTYPE;
  bound_job studio_outputs%ROWTYPE;
  result uuid;
BEGIN
  SELECT * INTO current_asset FROM studio_avatar_authorization
    WHERE asset_id = p_asset FOR UPDATE;
  IF NOT FOUND OR current_asset.revoked_at IS NOT NULL
     OR current_asset.asset_version IS DISTINCT FROM p_version
     OR current_asset.sha256 IS DISTINCT FROM p_sha256 THEN
    RETURN NULL;
  END IF;

  SELECT o.* INTO bound_job
    FROM studio_outputs o
    JOIN notebooks n ON n.id = o.notebook_id
    WHERE o.id = p_output AND o.notebook_id = current_asset.notebook_id
      AND n.user_id = current_asset.owner_id
      AND o.status = 'generating' AND o.kind = 'video-lecture'
    FOR UPDATE OF o;
  IF NOT FOUND OR
     (bound_job.content #>> '{render,avatarAssetId}') IS DISTINCT FROM p_asset::text OR
     (bound_job.content #>> '{render,avatarVersion}') IS DISTINCT FROM p_version::text OR
     (bound_job.content #>> '{render,avatarSha256}') IS DISTINCT FROM p_sha256 THEN
    RETURN NULL;
  END IF;

  INSERT INTO studio_avatar_inference_start(output_id, asset_id, asset_version, sha256)
    VALUES (p_output, p_asset, p_version, p_sha256)
    ON CONFLICT (output_id) DO NOTHING RETURNING claim_id INTO result;
  RETURN result;
END;
$$;
