import { Container } from "@cloudflare/containers";

type LectureSegment = {
  title: string;
  slideBullets: string[];
  startSeconds: number;
  endSeconds: number;
};

type RenderManifest = {
  version: 1;
  outputId: string;
  callbackUrl: string;
  audioUrl: string;
  outputUploadUrl: string;
  outputAssetUrl: string;
  payload: {
    title: string;
    topic: string;
    totalDurationSeconds: number;
    srtContent: string;
    segments: LectureSegment[];
  };
};

type RenderResult = {
  status: "ready";
  durationSeconds?: number;
};

interface Env extends Cloudflare.Env {
  VIDEO_RENDER_QUEUE: Queue<RenderManifest>;
  VIDEO_RENDER_CONTAINER: DurableObjectNamespace;
  RENDERER_SHARED_SECRET: string;
  CONTAINER_SHARED_SECRET: string;
}

const encoder = new TextEncoder();

function isManifest(value: unknown): value is RenderManifest {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<RenderManifest>;
  return (
    candidate.version === 1 &&
    typeof candidate.outputId === "string" &&
    typeof candidate.callbackUrl === "string" &&
    typeof candidate.audioUrl === "string" &&
    typeof candidate.outputUploadUrl === "string" &&
    typeof candidate.outputAssetUrl === "string" &&
    !!candidate.payload &&
    typeof candidate.payload.title === "string" &&
    typeof candidate.payload.srtContent === "string" &&
    Array.isArray(candidate.payload.segments)
  );
}

function secureEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

async function signature(
  secret: string,
  timestamp: string,
  body: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const value = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${timestamp}.${body}`),
  );
  const hex = [...new Uint8Array(value)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `v1=${hex}`;
}

async function verifyRequest(
  request: Request,
  secret: string,
  body: string,
): Promise<boolean> {
  const timestamp = request.headers.get("X-AI-Classroom-Timestamp");
  const provided = request.headers.get("X-AI-Classroom-Signature");
  if (!timestamp || !provided) return false;
  const timestampMs = Number(timestamp);
  if (
    !Number.isFinite(timestampMs) ||
    Math.abs(Date.now() - timestampMs) > 5 * 60 * 1_000
  ) {
    return false;
  }
  return secureEqual(provided, await signature(secret, timestamp, body));
}

async function postCallback(
  env: Env,
  manifest: RenderManifest,
  data:
    | { status: "ready"; durationSeconds?: number }
    | { status: "error"; error: string },
): Promise<void> {
  const body = JSON.stringify({
    version: 1,
    outputId: manifest.outputId,
    ...data,
  });
  const timestamp = String(Date.now());
  const response = await fetch(manifest.callbackUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-AI-Classroom-Timestamp": timestamp,
      "X-AI-Classroom-Signature": await signature(
        env.RENDERER_SHARED_SECRET,
        timestamp,
        body,
      ),
    },
    body,
  });
  if (!response.ok) {
    throw new Error(`Vercel callback failed (${response.status}).`);
  }
}

export class VideoRenderContainer extends Container<Env> {
  defaultPort = 8080;
  sleepAfter = "5m";
  enableInternet = true;

  constructor(ctx: DurableObjectState<Env>, env: Env) {
    super(ctx, env);
    this.envVars = { CONTAINER_SHARED_SECRET: env.CONTAINER_SHARED_SECRET };
  }
}

async function renderOne(env: Env, manifest: RenderManifest): Promise<void> {
  const container = env.VIDEO_RENDER_CONTAINER.getByName(manifest.outputId);
  const response = await container.fetch("http://container/render", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-AI-Classroom-Container-Token": env.CONTAINER_SHARED_SECRET,
    },
    body: JSON.stringify(manifest),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Container render failed (${response.status}): ${detail || response.statusText}`,
    );
  }
  const result = (await response.json()) as RenderResult;
  if (result.status !== "ready")
    throw new Error("Container returned an invalid result.");
  await postCallback(env, manifest, result);
}

const worker: ExportedHandler<Env> = {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== "POST" || url.pathname !== "/v1/jobs") {
      return new Response("Not found", { status: 404 });
    }
    const body = await request.text();
    if (!(await verifyRequest(request, env.RENDERER_SHARED_SECRET, body))) {
      return new Response("Invalid signature", { status: 401 });
    }
    let manifest: unknown;
    try {
      manifest = JSON.parse(body);
    } catch {
      return new Response("Invalid JSON", { status: 400 });
    }
    if (!isManifest(manifest))
      return new Response("Invalid render manifest", { status: 400 });
    await env.VIDEO_RENDER_QUEUE.send(manifest);
    return Response.json(
      { accepted: true, outputId: manifest.outputId },
      { status: 202 },
    );
  },

  async queue(batch, env): Promise<void> {
    for (const message of batch.messages) {
      const manifest: unknown = message.body;
      try {
        if (!isManifest(manifest))
          throw new Error("Invalid queued render manifest.");
        await renderOne(env, manifest);
        message.ack();
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        console.error(
          "[video-renderer] job failed",
          isManifest(manifest) ? manifest.outputId : "unknown",
          detail,
        );
        if (isManifest(manifest) && message.attempts >= 3) {
          // Resolve terminal failures back in the app rather than leaving the
          // Studio card permanently "generating" after the retry budget.
          try {
            await postCallback(env, manifest, {
              status: "error",
              error: detail,
            });
            message.ack();
          } catch (callbackError) {
            console.error(
              "[video-renderer] could not report terminal failure",
              callbackError,
            );
            message.retry();
          }
          continue;
        }
        // Queue retries transient startup/network failures. The DLQ retains the
        // original manifest for investigation after the configured retry limit.
        message.retry();
      }
    }
  },
};

export default worker;
