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
  museTalkWorkerUrl?: string;
  museTalkWorkerSecret?: string;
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

/**
 * Thin queue envelope — enqueued instead of the full manifest when the
 * manifest body exceeds the Cloudflare Queue 128 KB message limit.
 * The consumer fetches the full manifest from R2 using `manifestKey`.
 */
type QueueEnvelope =
  | RenderManifest                          // legacy inline (small payloads)
  | { version: 1; outputId: string; manifestKey: string }; // R2-offloaded

type RenderResult = {
  status: "ready";
  durationSeconds?: number;
};

interface Env extends Cloudflare.Env {
  VIDEO_RENDER_QUEUE: Queue<QueueEnvelope>;
  STANDARD_RENDER_COORDINATOR: DurableObjectNamespace;
  STANDARD_RENDER_MEDIA: R2Bucket;
  VIDEO_RENDER_CONTAINER: DurableObjectNamespace;
  RENDERER_SHARED_SECRET: string;
  CONTAINER_SHARED_SECRET: string;
  VIDEO_LOCAL_QA?: string;
  QA_RENDERER_URL?: string;
}

const encoder = new TextEncoder();

function isManifest(value: unknown): value is RenderManifest {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<RenderManifest>;
  return (
    candidate.version === 1 &&
    typeof candidate.outputId === "string" &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(candidate.outputId) &&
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
  console.log(JSON.stringify({
    event: "callback_started",
    outputId: manifest.outputId,
    status: data.status,
  }));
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
  console.log(JSON.stringify({
    event: "callback_completed",
    outputId: manifest.outputId,
    status: data.status,
  }));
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

class RendererRejected extends Error {}

async function renderOne(
  env: Env,
  manifest: RenderManifest,
): Promise<RenderResult> {
  const qa = env.QA_RENDERER_URL ? new URL(env.QA_RENDERER_URL) : undefined;
  if (
    qa &&
    (env.VIDEO_LOCAL_QA !== "true" ||
      qa.protocol !== "http:" ||
      qa.hostname !== "127.0.0.1" ||
      qa.username ||
      qa.password)
  ) {
    throw new Error("Invalid local renderer configuration");
  }
  const request: RequestInit = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-AI-Classroom-Container-Token": env.CONTAINER_SHARED_SECRET,
    },
    body: JSON.stringify(manifest),
  };
  const response = qa
    ? await fetch(new URL("/render", qa), { ...request, redirect: "manual" })
    : await env.VIDEO_RENDER_CONTAINER.getByName(manifest.outputId).fetch(
        "http://container/render",
        request,
      );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new RendererRejected(
      `Container render failed (${response.status}): ${detail || response.statusText}`,
    );
  }
  const result = (await response.json()) as RenderResult;
  if (result.status !== "ready")
    throw new Error("Container returned an invalid result.");
  return result;
}

export class StandardRenderCoordinator {
  private work?: Promise<void>;

  constructor(
    private readonly state: DurableObjectState,
    private readonly env: Env,
  ) {
    console.log(JSON.stringify({
      event: "do_constructor_executed",
      id: this.state.id.toString(),
    }));
  }

  async fetch(request: Request): Promise<Response> {
    console.log(JSON.stringify({ event: "do_fetch_received", url: request.url }));
    let manifest: unknown;
    try {
      manifest = await request.json();
    } catch (err: any) {
      console.error(JSON.stringify({
        error_boundary: "do_request_json",
        name: err?.name,
        message: err?.message,
        stack: err?.stack,
        cause: err?.cause ? String(err.cause) : undefined,
      }));
      return new Response(null, { status: 400 });
    }
    if (!isManifest(manifest)) return new Response(null, { status: 400 });
    if (!this.work) {
      const task = this.run(manifest);
      this.work = task.finally(() => {
        this.work = undefined;
      });
      task.catch(() => {});
    }
    try {
      await this.work;
      return new Response(null, { status: 204 });
    } catch (error: any) {
      console.error(JSON.stringify({
        error_boundary: "do_work_execution",
        name: error?.name,
        message: error?.message,
        stack: error?.stack,
        cause: error?.cause ? String(error.cause) : undefined,
      }));
      const unresolved = await this.state.storage.get("rendering");
      return Response.json(
        {
          reconciliationRequired:
            Boolean(unresolved) ||
            Boolean(await this.state.storage.get("artifact")),
          error:
            error instanceof Error
              ? error.message.slice(0, 500)
              : "Standard render failed",
        },
        { status: 503 },
      );
    }
  }

  private async run(manifest: RenderManifest) {
    console.log(JSON.stringify({ event: "do_run_started", outputId: manifest.outputId }));
    if (await this.state.storage.get("completed")) {
      console.log(JSON.stringify({ event: "do_run_already_completed", outputId: manifest.outputId }));
      return;
    }
    const key = `video-renders/${manifest.outputId}.mp4`;
    const object = await this.env.STANDARD_RENDER_MEDIA.get(key, {
      range: { offset: 0, length: 12 },
    });
    if (object) {
      const prefix = new Uint8Array(await object.arrayBuffer());
      if (
        prefix.length === 12 &&
        new TextDecoder().decode(prefix.subarray(4, 8)) === "ftyp"
      ) {
        console.log(JSON.stringify({
          event: "artifact_verified",
          outputId: manifest.outputId,
          source: "r2",
        }));
        const saved = await this.state.storage.get<RenderResult>("artifact");
        await this.state.storage.put("artifact", saved ?? { status: "ready" });
        await postCallback(this.env, manifest, saved ?? { status: "ready" });
        await this.state.storage.put("completed", true);
        await this.state.storage.delete("rendering");
        return;
      }
      // If object exists but is corrupted or truncated, delete it so clean re-render can succeed
      console.warn(JSON.stringify({
        event: "corrupted_r2_artifact_detected",
        outputId: manifest.outputId,
        action: "delete_and_regenerate",
      }));
      await this.env.STANDARD_RENDER_MEDIA.delete(key);
    }
    if (
      (await this.state.storage.get("artifact")) ||
      (await this.state.storage.get("rendering"))
    ) {
      throw new Error("Standard render state requires reconciliation");
    }
    if (this.env.VIDEO_LOCAL_QA === "true" && this.env.QA_RENDERER_URL) {
      const origin = new URL(this.env.QA_RENDERER_URL);
      if (
        origin.protocol !== "http:" ||
        origin.hostname !== "127.0.0.1" ||
        origin.username ||
        origin.password
      )
        throw new Error("Invalid local renderer configuration");
      console.log(JSON.stringify({
        event: "proxy_request_started",
        target: "ping",
        origin: origin.origin,
      }));
      let health: Response;
      try {
        health = await fetch(new URL("/ping", origin), {
          redirect: "manual",
        });
      } catch (err: any) {
        console.error(JSON.stringify({
          error_boundary: "proxy_ping_fetch",
          name: err?.name,
          message: err?.message,
          stack: err?.stack,
          cause: err?.cause ? String(err.cause) : undefined,
        }));
        throw err;
      }
      console.log(JSON.stringify({
        event: "proxy_response_received",
        target: "ping",
        status: health.status,
      }));
      if (!health.ok) throw new Error("Local renderer offline");
      await health.body?.cancel();
    }
    await this.state.storage.put("rendering", true);
    try {
      console.log(JSON.stringify({
        event: "render_started",
        outputId: manifest.outputId,
      }));
      console.log(JSON.stringify({
        event: "proxy_request_started",
        target: "render",
        outputId: manifest.outputId,
      }));
      const artifact = await renderOne(this.env, manifest);
      console.log(JSON.stringify({
        event: "proxy_response_received",
        target: "render",
        outputId: manifest.outputId,
        status: artifact.status,
      }));
      console.log(JSON.stringify({
        event: "render_completed",
        outputId: manifest.outputId,
        status: artifact.status,
      }));
      console.log(JSON.stringify({
        event: "artifact_verified",
        outputId: manifest.outputId,
        source: "container",
      }));
      await this.state.storage.put("artifact", artifact);
      await postCallback(this.env, manifest, artifact);
      await this.state.storage.put("completed", true);
      await this.state.storage.delete("rendering");
    } catch (error) {
      if (error instanceof RendererRejected)
        await this.state.storage.delete("rendering");
      throw error;
    }
  }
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

    // Cloudflare Queue hard limit: 128 KB per message.
    // Manifests routinely exceed this (SRT + segments + presigned URLs > 128 KB).
    // Strategy: always offload the full manifest to R2; enqueue a thin envelope
    // containing only the R2 object key (~90 bytes).
    const manifestKey = `manifests/${manifest.outputId}.json`;
    await env.STANDARD_RENDER_MEDIA.put(manifestKey, body, {
      httpMetadata: { contentType: "application/json" },
      customMetadata: { outputId: manifest.outputId },
    });
    console.log(JSON.stringify({
      event: "manifest_offloaded",
      outputId: manifest.outputId,
      manifestKey,
      bodyBytes: body.length,
    }));
    await env.VIDEO_RENDER_QUEUE.send({
      version: 1,
      outputId: manifest.outputId,
      manifestKey,
    });
    return Response.json(
      { accepted: true, outputId: manifest.outputId },
      { status: 202 },
    );
  },

  async queue(batch, env): Promise<void> {
    for (const message of batch.messages) {
      const envelope: unknown = message.body;
      let manifest: unknown = envelope;
      let reconciliationRequired = true;

      // Resolve R2-offloaded envelope: {version, outputId, manifestKey}
      if (
        envelope &&
        typeof envelope === "object" &&
        "manifestKey" in envelope &&
        typeof (envelope as any).manifestKey === "string" &&
        !isManifest(envelope)
      ) {
        const { manifestKey, outputId } = envelope as {
          manifestKey: string;
          outputId: string;
        };
        console.log(JSON.stringify({
          event: "manifest_r2_fetch",
          messageId: message.id,
          outputId,
          manifestKey,
        }));
        try {
          const r2Object = await env.STANDARD_RENDER_MEDIA.get(manifestKey);
          if (!r2Object) {
            throw new Error(`Manifest not found in R2: ${manifestKey}`);
          }
          manifest = JSON.parse(await r2Object.text());
        } catch (fetchErr: any) {
          console.error(JSON.stringify({
            error_boundary: "r2_manifest_fetch",
            manifestKey,
            name: fetchErr?.name,
            message: fetchErr?.message,
          }));
          message.retry();
          continue;
        }
      }

      console.log(JSON.stringify({
        event: "queue_received",
        messageId: message.id,
        attempts: message.attempts,
        outputId: isManifest(manifest) ? manifest.outputId : undefined,
      }));
      try {
        if (!isManifest(manifest))
          throw new Error("Invalid queued render manifest.");

        console.log(JSON.stringify({
          event: "do_lookup_started",
          outputId: manifest.outputId,
        }));
        let stub: DurableObjectStub;
        try {
          const id = env.STANDARD_RENDER_COORDINATOR.idFromName(manifest.outputId);
          stub = env.STANDARD_RENDER_COORDINATOR.get(id);
        } catch (lookupErr: any) {
          console.error(JSON.stringify({
            error_boundary: "do_lookup",
            name: lookupErr?.name,
            message: lookupErr?.message,
            stack: lookupErr?.stack,
            cause: lookupErr?.cause ? String(lookupErr.cause) : undefined,
          }));
          throw lookupErr;
        }
        console.log(JSON.stringify({
          event: "do_lookup_completed",
          outputId: manifest.outputId,
          stubAvailable: Boolean(stub),
          id: stub.id.toString(),
        }));

        console.log(JSON.stringify({
          event: "do_dispatch_started",
          outputId: manifest.outputId,
        }));
        let response: Response;
        try {
          response = await stub.fetch("http://coordinator/run", {
            method: "POST",
            body: JSON.stringify(manifest),
          });
        } catch (dispatchErr: any) {
          console.error(JSON.stringify({
            error_boundary: "do_dispatch",
            name: dispatchErr?.name,
            message: dispatchErr?.message,
            stack: dispatchErr?.stack,
            cause: dispatchErr?.cause ? String(dispatchErr.cause) : undefined,
          }));
          throw dispatchErr;
        }

        if (!response.ok) {
          const result = await response.json<{
            reconciliationRequired?: boolean;
            error?: string;
          }>();
          reconciliationRequired = result.reconciliationRequired === true;
          throw new Error(result.error ?? "Coordinator failed");
        }
        message.ack();
        console.log(JSON.stringify({
          event: "queue_ack",
          messageId: message.id,
          outputId: isManifest(manifest) ? manifest.outputId : undefined,
        }));
      } catch (error: any) {
        const detail = error instanceof Error ? error.message : String(error);
        console.error(
          "[video-renderer] job failed",
          isManifest(manifest) ? manifest.outputId : "unknown",
          detail,
          JSON.stringify({
            name: error?.name,
            stack: error?.stack,
            cause: error?.cause ? String(error.cause) : undefined,
          }),
        );
        if (isManifest(manifest) && message.attempts >= 3) {
          // Resolve terminal failures back in the app rather than leaving the
          // Studio card permanently "generating" after the retry budget,
          // including when reconciliation was required.
          try {
            await postCallback(env, manifest, {
              status: "error",
              error: reconciliationRequired
                ? `Standard render requires manual reconciliation: ${detail}`
                : detail,
            });
            message.ack();
            console.log(JSON.stringify({
              event: "queue_ack",
              messageId: message.id,
              outputId: manifest.outputId,
              terminalFailureResolved: true,
              reconciliationRequired,
            }));
          } catch (callbackError) {
            console.error(
              "[video-renderer] could not report terminal failure",
              callbackError,
            );
            console.log(JSON.stringify({
              event: "dlq_routed",
              messageId: message.id,
              outputId: manifest.outputId,
              attempts: message.attempts,
              reason: "terminal_callback_failed",
            }));
            message.retry();
          }
          continue;
        }
        // Queue retries transient startup/network failures. The DLQ retains the
        // original manifest for investigation after the configured retry limit.
        if (message.attempts >= 3) {
          console.log(JSON.stringify({
            event: "dlq_routed",
            messageId: message.id,
            outputId: isManifest(manifest) ? manifest.outputId : undefined,
            attempts: message.attempts,
            reconciliationRequired,
          }));
        }
        console.log(JSON.stringify({
          event: "queue_retry",
          messageId: message.id,
          attempts: message.attempts,
          outputId: isManifest(manifest) ? manifest.outputId : undefined,
        }));
        message.retry();
      }
    }
  },
};

export default worker;
