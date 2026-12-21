import { notebooks, studioOutputs } from "@notebooklm/core/db/schema";
import { getR2PresignedDownloadUrl } from "@notebooklm/core/storage/r2";
import {
  type VideoRenderCallback,
  verifyVideoRendererBody,
} from "@notebooklm/core/video-renderer";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { PlatformAdapter } from "../../adapter";
import { findStudioOutputForAccess } from "../../lib/access";

const CallbackSchema = z.object({
  version: z.literal(1),
  outputId: z.string().uuid(),
  status: z.enum(["ready", "error"]),
  avatarAssetId: z.string().uuid().optional(),
  claimId: z.string().uuid().optional(),
  assetUrl: z.string().url().optional(),
  error: z.string().min(1).max(2_000).optional(),
  durationSeconds: z.number().finite().positive().optional(),
});

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * Receives the terminal result of an isolated Cloudflare render job. The
 * HMAC check is deliberately performed before parsing JSON so no external
 * caller can write studio output state or leak an object URL.
 */
export async function videoRenderCallbackHandler(
  req: Request,
  adapter: PlatformAdapter,
): Promise<Response> {
  const secret = adapter.env.VIDEO_RENDERER_SHARED_SECRET;
  if (!secret) {
    return Response.json(
      { error: "Video renderer is not configured." },
      { status: 503 },
    );
  }

  const body = await req.text();
  if (
    !verifyVideoRendererBody(
      secret,
      req.headers.get("X-AI-Classroom-Timestamp"),
      body,
      req.headers.get("X-AI-Classroom-Signature"),
    )
  ) {
    return Response.json(
      { error: "Invalid renderer signature." },
      { status: 401 },
    );
  }

  let callback: VideoRenderCallback;
  try {
    callback = CallbackSchema.parse(JSON.parse(body));
  } catch {
    return Response.json(
      { error: "Invalid render callback payload." },
      { status: 400 },
    );
  }

  const [output] = await adapter.db
    .select({
      id: studioOutputs.id,
      kind: studioOutputs.kind,
      status: studioOutputs.status,
      content: studioOutputs.content,
    })
    .from(studioOutputs)
    .where(eq(studioOutputs.id, callback.outputId))
    .limit(1);
  if (!output || output.kind !== "video-lecture") {
    return Response.json({ error: "Video output not found." }, { status: 404 });
  }

  const expectedAvatar = asRecord(asRecord(output.content).render).avatarAssetId;
  if (callback.avatarAssetId !== expectedAvatar) {
    return Response.json({ error: "Avatar asset does not match render job." }, { status: 409 });
  }
  const renderBinding = asRecord(asRecord(output.content).render);
  if (renderBinding.atomicAvatar === true) {
    const result = await adapter.db.execute(sql`
      SELECT c.claim_id, j.state FROM studio_avatar_inference_start c
      LEFT JOIN studio_avatar_execution_journal j ON j.output_id = c.output_id AND j.claim_id = c.claim_id
      WHERE c.output_id = ${output.id} AND c.asset_id = ${expectedAvatar}
        AND c.asset_version = ${renderBinding.avatarVersion}
        AND c.sha256 = ${renderBinding.avatarSha256}
    `);
    const claims = z.object({ rows: z.array(z.object({ claim_id: z.string().uuid(), state: z.string().nullable() })) }).parse(result).rows;
    const expectedClaim = claims[0]?.claim_id;
    if (callback.claimId !== expectedClaim || (callback.status === "ready" && !expectedClaim)) {
      return Response.json({ error: "Inference claim does not match render job." }, { status: 409 });
    }
    if (output.status === "generating" && expectedClaim &&
        claims[0]?.state !== (callback.status === "ready" ? "SUCCEEDED" : "FAILED")) {
      return Response.json({ error: "Avatar execution is not terminal." }, { status: 409 });
    }
  } else if (callback.claimId) {
    return Response.json({ error: "Unexpected inference claim." }, { status: 409 });
  }
  if (output.status !== "generating") {
    return Response.json({ ok: true });
  }
  const pendingOutput = and(
    eq(studioOutputs.id, output.id),
    eq(studioOutputs.status, "generating"),
  );
  const previousContent = asRecord(output.content);
  if (callback.status === "error") {
    await adapter.db
      .update(studioOutputs)
      .set({
        status: "error",
        content: {
          ...previousContent,
          error: callback.error ?? "Cloudflare video renderer failed.",
        },
        progress: null,
      })
      .where(pendingOutput);
    return Response.json({ ok: true });
  }

  const expectedKey = `video-renders/${output.id}.mp4`;
  if (asRecord(previousContent.render).outputKey !== expectedKey) {
    return Response.json(
      { error: "Video render job is not initialized." },
      { status: 409 },
    );
  }
  const object = await fetch(
    await adapter.storage.getSignedUrl(expectedKey, 60),
    {
      headers: { Range: "bytes=0-11" },
      signal: AbortSignal.timeout(5000),
    },
  ).catch(() => null);
  if (object?.status !== 206) {
    await object?.body?.cancel();
    return Response.json(
      { error: "Rendered MP4 is not available." },
      { status: 409 },
    );
  }
  const prefix = Buffer.from(await object.arrayBuffer());
  if (prefix.length !== 12 || prefix.toString("ascii", 4, 8) !== "ftyp") {
    return Response.json(
      { error: "Rendered object is not a valid MP4." },
      { status: 422 },
    );
  }

  // The application owns the media URL. Do not persist a worker-supplied URL
  // because output media lives in a private R2 bucket and must be authorized
  // again whenever a learner opens it.
  const assetUrl = new URL(
    `/api/studio/video-assets/${output.id}`,
    adapter.env.APP_URL,
  ).toString();
  await adapter.db
    .update(studioOutputs)
    .set({
      status: "ready",
      assetUrl,
      content: {
        ...previousContent,
        videoUrl: assetUrl,
        render: {
          ...asRecord(previousContent.render),
          durationSeconds: callback.durationSeconds,
          renderedAt: new Date().toISOString(),
        },
      },
      progress: null,
    })
    .where(pendingOutput);

  return Response.json({ ok: true });
}

/**
 * Authorizes a video request on Vercel, then issues a five-minute private R2
 * URL. Redirecting avoids proxying potentially large MP4s through Vercel.
 */
export async function videoAssetHandler(
  req: Request,
  adapter: PlatformAdapter,
  outputId: string,
): Promise<Response> {
  const session = await adapter.auth.api.getSession({ headers: req.headers });
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const output = await findStudioOutputForAccess(
    adapter.db,
    outputId,
    "video-lecture",
    session.user.id,
  );
  if (!output || output.status !== "ready") {
    return new Response("Video not found", { status: 404 });
  }

  const content = asRecord(output.content);
  const render = asRecord(content.render);
  const outputKey = render.outputKey;
  if (
    typeof outputKey !== "string" ||
    !outputKey.startsWith("video-renders/")
  ) {
    return new Response("Video asset is unavailable", { status: 404 });
  }

  const download = new URL(req.url).searchParams.get("download") === "1";
  const safeTitle = output.title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

  try {
    const { body } = await adapter.storage.read(outputKey);
    const total = body.length;
    const rangeHeader = req.headers.get("range");

    const baseHeaders: Record<string, string> = {
      "Content-Type": "video/mp4",
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
    };

    if (download) {
      baseHeaders["Content-Disposition"] = `attachment; filename="${safeTitle || "video-lecture"}.mp4"`;
    }

    if (rangeHeader) {
      const parts = rangeHeader.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      const chunk = body.subarray(start, end + 1);

      return new Response(new Uint8Array(chunk), {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${total}`,
          "Content-Length": String(chunk.length),
        },
      });
    }

    return new Response(new Uint8Array(body), {
      status: 200,
      headers: {
        ...baseHeaders,
        "Content-Length": String(total),
      },
    });
  } catch {
    const signedUrl = download
      ? await getR2PresignedDownloadUrl(
          outputKey,
          `${safeTitle || "video-lecture"}.mp4`,
        )
      : await adapter.storage.getSignedUrl(outputKey, 60 * 5);
    return Response.redirect(signedUrl, 302);
  }
}
