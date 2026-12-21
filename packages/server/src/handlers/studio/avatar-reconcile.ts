import { sql } from "drizzle-orm";
import { z } from "zod";
import {
  getR2PresignedDownloadUrl,
  getR2PresignedPutUrl,
} from "@notebooklm/core/storage/r2";
import {
  dispatchVideoRender,
  type VideoRenderManifest,
} from "@notebooklm/core/video-renderer";
import type { PlatformAdapter } from "../../adapter";

// Called only after HMAC verification. Does not grant claims or invoke inference.
export async function sweepAvatarRecovery(
  adapter: PlatformAdapter,
): Promise<Response> {
  const renderer = adapter.env.VIDEO_RENDERER_URL;
  const secret = adapter.env.VIDEO_RENDERER_SHARED_SECRET;
  if (
    process.env.VIDEO_AVATAR_RECONCILER_ENABLED !== "true" ||
    !renderer ||
    !secret
  ) {
    return new Response(null, { status: 503 });
  }
  await adapter.db.execute(sql`
    INSERT INTO studio_avatar_execution_journal
      (output_id, claim_id, asset_id, state, started_at, error_code)
    SELECT c.output_id, c.claim_id, c.asset_id, 'RECONCILIATION_REQUIRED', c.started_at, 'WORKER_STATE_UNVERIFIED'
    FROM studio_avatar_inference_start c JOIN studio_outputs o ON o.id = c.output_id
    WHERE o.status = 'generating' AND o.content #>> '{render,atomicAvatar}' = 'true'
      AND c.started_at < now() - interval '60 seconds'
    ON CONFLICT (output_id) DO NOTHING
  `);
  const lease = crypto.randomUUID();
  const result = await adapter.db.execute(sql`
    WITH due AS (
      SELECT j.output_id FROM studio_avatar_execution_journal j
      JOIN studio_outputs o ON o.id = j.output_id
      WHERE o.status = 'generating' AND o.content #>> '{render,atomicAvatar}' = 'true'
        AND COALESCE(j.reconcile_lease_until, '-infinity'::timestamptz) < now()
        AND (j.state IN ('SUCCEEDED','FAILED','RECONCILIATION_REQUIRED','UNKNOWN')
          OR COALESCE(j.heartbeat_at, j.started_at) < now() - interval '60 seconds')
      ORDER BY COALESCE(j.reconcile_lease_until, j.started_at)
      LIMIT 5 FOR UPDATE OF j SKIP LOCKED
    )
    UPDATE studio_avatar_execution_journal j
    SET reconcile_lease_id = ${lease}::uuid, reconcile_lease_until = now() + interval '10 minutes',
      reconcile_attempts = j.reconcile_attempts + 1
    FROM due, studio_outputs o, studio_avatar_inference_start c
    WHERE j.output_id = due.output_id AND o.id = j.output_id
      AND c.output_id = j.output_id AND c.claim_id = j.claim_id
    RETURNING j.output_id, j.claim_id, c.asset_id, c.asset_version, c.sha256, o.notebook_id, o.content
  `);
  const rows = z
    .object({
      rows: z.array(
        z.object({
          output_id: z.string().uuid(),
          claim_id: z.string().uuid(),
          asset_id: z.string().uuid(),
          asset_version: z.number().int().positive(),
          sha256: z.string().regex(/^[a-f0-9]{64}$/),
          notebook_id: z.string().uuid(),
          content: z.record(z.string(), z.unknown()),
        }),
      ),
    })
    .parse(result).rows;
  let queued = 0;
  for (const row of rows) {
    try {
      const binding = z
        .object({
          outputKey: z.string(),
          audioKey: z.string().min(1),
          avatarAssetId: z.literal(row.asset_id),
          avatarVersion: z.literal(row.asset_version),
          avatarSha256: z.literal(row.sha256),
          atomicAvatar: z.literal(true),
        })
        .parse(row.content.render);
      if (binding.outputKey !== `video-renders/${row.output_id}.mp4`)
        throw new Error("INVALID_OUTPUT_KEY");
      // Payload is previously persisted server-generated data, never caller input.
      z.object({
        title: z.string(),
        topic: z.string(),
        totalDurationSeconds: z.number().positive(),
        srtContent: z.string(),
        segments: z
          .array(
            z.object({
              title: z.string(),
              slideBullets: z.array(z.string()),
              startSeconds: z.number().nonnegative(),
              endSeconds: z.number().positive(),
            }),
          )
          .min(1),
      }).parse(row.content);
      const manifest: VideoRenderManifest = {
        version: 1,
        mode: "avatar_lipsync",
        recoveryOnly: true,
        outputId: row.output_id,
        avatarAssetId: row.asset_id,
        avatarVersion: row.asset_version,
        avatarSha256: row.sha256,
        avatarNotebookId: row.notebook_id,
        callbackUrl: new URL(
          "/api/studio/video-render-callback",
          adapter.env.APP_URL,
        ).toString(),
        audioUrl: await getR2PresignedDownloadUrl(
          binding.audioKey,
          "narration.wav",
          1800,
        ),
        outputUploadUrl: await getR2PresignedPutUrl(
          binding.outputKey,
          "video/mp4",
        ),
        outputAssetUrl: new URL(
          `/api/studio/video-assets/${row.output_id}`,
          adapter.env.APP_URL,
        ).toString(),
        payload: row.content as unknown as VideoRenderManifest["payload"],
      };
      await dispatchVideoRender(renderer, secret, manifest);
      queued++;
      console.info(
        "[avatar-reconcile]",
        JSON.stringify({
          outputId: row.output_id,
          claimId: row.claim_id,
          lease,
          status: "QUEUED",
        }),
      );
    } catch {
      // Keep lease/backoff even if dispatch response is lost: no tight retry loop.
      await adapter.db.execute(sql`
        UPDATE studio_avatar_execution_journal SET error_code = 'RECONCILE_DISPATCH_UNCONFIRMED'
        WHERE output_id = ${row.output_id}::uuid AND claim_id = ${row.claim_id}::uuid
          AND reconcile_lease_id = ${lease}::uuid
      `);
      console.warn(
        "[avatar-reconcile]",
        JSON.stringify({
          outputId: row.output_id,
          status: "RECONCILIATION_REQUIRED",
        }),
      );
    }
  }
  return Response.json(
    { selected: rows.length, queued },
    { headers: { "Cache-Control": "no-store" } },
  );
}
