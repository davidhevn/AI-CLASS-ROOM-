import { notebooks, studioOutputs } from "@notebooklm/core/db/schema";
import { getR2PresignedDownloadUrl } from "@notebooklm/core/storage/r2";
import {
  type VideoRenderCallback,
  verifyVideoRendererBody,
} from "@notebooklm/core/video-renderer";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { PlatformAdapter } from "../../adapter";

const CallbackSchema = z.object({
  version: z.literal(1),
  outputId: z.string().uuid(),
  status: z.enum(["ready", "error"]),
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
      content: studioOutputs.content,
    })
    .from(studioOutputs)
    .where(eq(studioOutputs.id, callback.outputId))
    .limit(1);
  if (!output || output.kind !== "video-lecture") {
    return Response.json({ error: "Video output not found." }, { status: 404 });
  }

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
      .where(eq(studioOutputs.id, output.id));
    return Response.json({ ok: true });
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
    .where(eq(studioOutputs.id, output.id));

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

  const [output] = await adapter.db
    .select({
      content: studioOutputs.content,
      status: studioOutputs.status,
      title: studioOutputs.title,
    })
    .from(studioOutputs)
    .innerJoin(notebooks, eq(studioOutputs.notebookId, notebooks.id))
    .where(
      and(
        eq(studioOutputs.id, outputId),
        eq(studioOutputs.kind, "video-lecture"),
        eq(notebooks.userId, session.user.id),
      ),
    )
    .limit(1);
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
  const signedUrl = download
    ? await getR2PresignedDownloadUrl(
        outputKey,
        `${safeTitle || "video-lecture"}.mp4`,
      )
    : await adapter.storage.getSignedUrl(outputKey, 60 * 5);
  return Response.redirect(signedUrl, 302);
}
