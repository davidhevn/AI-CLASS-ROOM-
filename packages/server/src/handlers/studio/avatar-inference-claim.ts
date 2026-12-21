import { sweepAvatarRecovery } from "./avatar-reconcile";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { verifyVideoRendererBody } from "@notebooklm/core/video-renderer";
import type { PlatformAdapter } from "../../adapter";

const binding = z
  .object({
    action: z.enum(["status", "reconcile"]).optional(),
    outputId: z.string().uuid(),
    assetId: z.string().uuid(),
    version: z.number().int().positive().max(2_147_483_647),
    sha256: z.string().regex(/^[a-f0-9]{64}$/u),
  })
  .strict();

const executionEvent = binding
  .omit({ action: true })
  .extend({
    action: z.literal("event"),
    claimId: z.string().uuid(),
    executionId: z.string().uuid(),
    state: z.enum(["CLAIMED", "RUNNING", "SUCCEEDED", "FAILED"]),
    pid: z.number().int().positive().max(2147483647).optional(),
    exitCode: z.number().int().min(-2147483648).max(2147483647).optional(),
    artifactSha256: z
      .string()
      .regex(/^[0-9a-f]{64}$/u)
      .optional(),
    errorCode: z
      .enum(["SUBPROCESS_FAILED", "SUBPROCESS_TIMEOUT", "ARTIFACT_INVALID"])
      .optional(),
  })
  .refine(
    (data) =>
      data.state !== "SUCCEEDED" ||
      (data.exitCode === 0 && data.artifactSha256 !== undefined),
  );

async function recordExecution(
  adapter: PlatformAdapter,
  data: z.infer<typeof executionEvent>,
) {
  const terminal = data.state === "SUCCEEDED" || data.state === "FAILED";
  const key = data.artifactSha256
    ? `${data.outputId}/${data.claimId}.mp4`
    : null;
  const result = await adapter.db.execute(sql`
    INSERT INTO studio_avatar_execution_journal
      (output_id, claim_id, asset_id, worker_execution_id, state, started_at,
       heartbeat_at, subprocess_pid, subprocess_exit_code, artifact_key,
       artifact_sha256, terminal_at, error_code)
    SELECT output_id, claim_id, asset_id, ${data.executionId}::uuid, ${data.state},
      started_at, now(), ${data.pid ?? null}::integer, ${data.exitCode ?? null}::integer,
      ${key}, ${data.artifactSha256 ?? null},
      CASE WHEN ${terminal} THEN now() ELSE NULL END, ${data.errorCode ?? null}
    FROM studio_avatar_inference_start
    WHERE output_id = ${data.outputId}::uuid AND claim_id = ${data.claimId}::uuid
      AND asset_id = ${data.assetId}::uuid AND asset_version = ${data.version} AND sha256 = ${data.sha256}
      AND ${data.state} = 'CLAIMED'
    ON CONFLICT (output_id) DO NOTHING
    RETURNING output_id
  `);
  if (z.object({ rows: z.array(z.unknown()) }).parse(result).rows.length) {
    return new Response(null, { status: 204 });
  }
  const updated = await adapter.db.execute(sql`
    UPDATE studio_avatar_execution_journal j
    SET worker_execution_id = ${data.executionId}::uuid,
      state = ${data.state}, heartbeat_at = now(),
      subprocess_pid = COALESCE(${data.pid ?? null}::integer, j.subprocess_pid),
      subprocess_exit_code = COALESCE(${data.exitCode ?? null}::integer, j.subprocess_exit_code),
      artifact_key = ${key}, artifact_sha256 = ${data.artifactSha256 ?? null},
      terminal_at = CASE WHEN ${terminal} THEN now() ELSE NULL END,
      error_code = ${data.errorCode ?? null}
    FROM studio_avatar_inference_start c
    WHERE j.output_id = c.output_id AND j.claim_id = c.claim_id
      AND c.output_id = ${data.outputId}::uuid AND c.claim_id = ${data.claimId}::uuid
      AND c.asset_id = ${data.assetId}::uuid AND c.asset_version = ${data.version} AND c.sha256 = ${data.sha256}
      AND (j.worker_execution_id = ${data.executionId}::uuid
        OR (j.worker_execution_id IS NULL AND j.state = 'RECONCILIATION_REQUIRED' AND ${data.state} = 'CLAIMED'))
      AND ((j.state IN ('CLAIMED','RECONCILIATION_REQUIRED') AND ${data.state} IN ('CLAIMED','RUNNING','SUCCEEDED','FAILED'))
        OR (j.state = 'RUNNING' AND ${data.state} IN ('RUNNING','SUCCEEDED','FAILED')) OR (j.state = 'SUCCEEDED' AND ${data.state} = 'SUCCEEDED' AND j.artifact_sha256 = ${data.artifactSha256 ?? null}))
    RETURNING j.output_id
  `);
  return new Response(null, {
    status: z.object({ rows: z.array(z.unknown()) }).parse(updated).rows.length
      ? 204
      : 409,
  });
}
export async function avatarInferenceClaimHandler(
  req: Request,
  adapter: PlatformAdapter,
) {
  const secret = process.env.VIDEO_AVATAR_CLAIM_SECRET;
  if (
    process.env.VIDEO_AVATAR_ATOMIC_AUTH !== "true" ||
    !secret ||
    secret.length < 32
  ) {
    return new Response(null, { status: 503 });
  }
  const reader = req.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 2048) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    chunks.push(value);
  }
  const body = Buffer.concat(chunks).toString("utf8");
  if (
    !verifyVideoRendererBody(
      secret,
      req.headers.get("X-AI-Classroom-Timestamp"),
      body,
      req.headers.get("X-AI-Classroom-Signature"),
    )
  ) {
    return new Response(null, { status: 401 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (
    z
      .object({ action: z.literal("sweep") })
      .strict()
      .safeParse(payload).success
  ) {
    return sweepAvatarRecovery(adapter);
  }
  const event = executionEvent.safeParse(payload);
  if (event.success) return recordExecution(adapter, event.data);
  let data: z.infer<typeof binding>;
  try {
    data = binding.parse(payload);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (data.action) {
    const lookup = await adapter.db.execute(sql`
      SELECT o.status, c.claim_id, c.started_at, j.state, j.heartbeat_at, j.artifact_sha256
      FROM studio_outputs o
      LEFT JOIN studio_avatar_inference_start c ON c.output_id = o.id
        AND c.asset_id = ${data.assetId}::uuid AND c.asset_version = ${data.version}
        AND c.sha256 = ${data.sha256}
      LEFT JOIN studio_avatar_execution_journal j ON j.output_id = c.output_id AND j.claim_id = c.claim_id
      WHERE o.id = ${data.outputId}::uuid AND o.kind = 'video-lecture'
        AND o.content #>> '{render,atomicAvatar}' = 'true'
        AND o.content #>> '{render,avatarAssetId}' = ${data.assetId}
        AND o.content #>> '{render,avatarVersion}' = ${String(data.version)}
        AND o.content #>> '{render,avatarSha256}' = ${data.sha256}
    `);
    const row = z
      .object({
        rows: z.array(
          z.object({
            status: z.string(),
            state: z.string().nullable().optional(),
            artifact_sha256: z.string().nullable().optional(),
            heartbeat_at: z.union([z.date(), z.string()]).nullable().optional(),
            claim_id: z.string().uuid().nullable(),
            started_at: z.union([z.date(), z.string()]).nullable(),
          }),
        ),
      })
      .parse(lookup).rows[0];
    if (!row) return new Response(null, { status: 404 });
    if (
      data.action === "reconcile" &&
      row.status === "generating" &&
      row.claim_id &&
      !row.state
    ) {
      await adapter.db.execute(sql`
        INSERT INTO studio_avatar_execution_journal
          (output_id, claim_id, asset_id, state, started_at, error_code)
        SELECT output_id, claim_id, asset_id, 'RECONCILIATION_REQUIRED', started_at, 'WORKER_STATE_UNVERIFIED'
        FROM studio_avatar_inference_start
        WHERE output_id = ${data.outputId}::uuid AND claim_id = ${row.claim_id}::uuid
        ON CONFLICT (output_id) DO NOTHING
      `);
    }
    if (
      data.action === "reconcile" &&
      row.status === "generating" &&
      row.claim_id &&
      (row.state === "RUNNING" || row.state === "CLAIMED")
    ) {
      await adapter.db.execute(sql`
        UPDATE studio_avatar_execution_journal
        SET state = 'RECONCILIATION_REQUIRED', error_code = 'HEARTBEAT_EXPIRED'
        WHERE output_id = ${data.outputId}::uuid AND claim_id = ${row.claim_id}::uuid
          AND state IN ('RUNNING','CLAIMED')
          AND COALESCE(heartbeat_at, started_at) < now() - interval '45 seconds'
      `);
    }
    const status =
      row.status === "ready"
        ? "SUCCEEDED"
        : row.status === "error"
          ? "FAILED"
          : row.status === "generating" && !row.claim_id
            ? "PENDING"
            : "UNKNOWN";
    return Response.json(
      {
        ...data,
        claimId: row.claim_id,
        status,
        workerStatus: row.state ?? "UNKNOWN",
        artifactStatus: status === "SUCCEEDED" ? "PUBLISHED" : "UNKNOWN",
        artifactSha256: row.artifact_sha256 ?? null,
        startedAt: row.started_at,
        lastHeartbeat: row.heartbeat_at ?? null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const result = await adapter.db.execute(sql`
    SELECT studio_claim_bound_avatar(${data.outputId}::uuid, ${data.assetId}::uuid,
      ${data.version}::integer, ${data.sha256}) AS claim_id
  `);
  const claimId = z
    .object({
      rows: z.array(z.object({ claim_id: z.string().uuid().nullable() })),
    })
    .parse(result).rows[0]?.claim_id;
  return claimId
    ? Response.json({ claimId }, { headers: { "Cache-Control": "no-store" } })
    : Response.json({ error: "AVATAR_CLAIM_DENIED" }, { status: 409 });
}
