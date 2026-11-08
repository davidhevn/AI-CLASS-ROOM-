import {
  getChatModel,
  loadUserCredential,
  NoAiConfigError,
} from "@notebooklm/core/ai/factory";
import { notebooks, studioOutputs } from "@notebooklm/core/db/schema";
import { assembleStudioSourceContent } from "@notebooklm/core/notebook-text";
import { getR2PresignedPutUrl } from "@notebooklm/core/storage/r2";
import type { VideoLecturePayload } from "@notebooklm/core/video-lecture";
import { generateVideoLecture } from "@notebooklm/core/video-lecture";
import {
  dispatchVideoRender,
  type VideoRenderManifest,
} from "@notebooklm/core/video-renderer";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { PlatformAdapter } from "../../adapter";
import {
  hasReadySource,
  SOURCE_NOT_READY_MESSAGE,
} from "../../source-readiness";

const BodySchema = z.object({
  notebookId: z.string().uuid(),
  topic: z.string().optional(),
  length: z.enum(["short", "medium", "long"]).optional().default("medium"),
  avatarId: z.string().optional().default("avatar-male-hoang"),
  customAvatarUrl: z.string().optional().nullable(),
  voiceSampleUrl: z.string().optional().nullable(),
  slideTheme: z
    .enum(["modern", "academic", "chalkboard"])
    .optional()
    .default("modern"),
});

const FPT_TTS_DEFAULT_BASE_URL = "https://mkp-api.fptcloud.com/v1";
const FPT_TTS_MAX_CHARS = 5_000;

async function resolveFptTtsKey(
  userId: string,
  env: PlatformAdapter["env"],
): Promise<string | undefined> {
  try {
    const credential = await loadUserCredential(userId, "openai_compatible");
    const host = credential.baseUrl ? new URL(credential.baseUrl).hostname : "";
    if (
      credential.apiKey &&
      (host.endsWith("fpt.ai") || host.endsWith("fptcloud.com"))
    ) {
      return credential.apiKey;
    }
  } catch {
    // A custom provider is optional for video rendering. The deployment-level
    // key below is the documented fallback for managed installations.
  }
  return env.FPT_TTS_API_KEY;
}

async function synthesizeLectureAudio(args: {
  userId: string;
  payload: VideoLecturePayload;
  adapter: PlatformAdapter;
}): Promise<{ url: string; key: string }> {
  const apiKey = await resolveFptTtsKey(args.userId, args.adapter.env);
  if (!apiKey) {
    throw new Error(
      "Video rendering requires an FPT TTS key. Save an FPT AI Factory key in the OpenAI-compatible provider (using an FPT base URL) or configure FPT_TTS_API_KEY on the server.",
    );
  }
  const baseUrl = (
    args.adapter.env.FPT_TTS_BASE_URL ?? FPT_TTS_DEFAULT_BASE_URL
  ).replace(/\/+$/, "");
  const audioParts = await Promise.all(
    args.payload.segments.map(async (segment) => {
      if (segment.speechText.length > FPT_TTS_MAX_CHARS) {
        throw new Error(
          `Slide ${segment.order} exceeds the FPT TTS character limit.`,
        );
      }
      const response = await fetch(`${baseUrl}/audio/speech`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "FPT.TTS-pro",
          input: segment.speechText,
          response_format: "mp3",
          voice: "std_banmai",
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(
          `FPT TTS failed for slide ${segment.order} (${response.status}): ${detail || response.statusText}`,
        );
      }
      return Buffer.from(await response.arrayBuffer());
    }),
  );

  const key = `video-audio/${args.payload.id}.mp3`;
  await args.adapter.storage.upload({
    key,
    body: Buffer.concat(audioParts),
    contentType: "audio/mpeg",
  });
  // Always hand the isolated renderer a native R2 signed URL. A configured
  // public media domain might be useful for browser playback, but it would
  // broaden the container's egress policy and expose narration unnecessarily.
  const url = await args.adapter.storage.getSignedUrl(key, 60 * 30);
  return { url, key };
}

export async function videoLectureHandler(
  req: Request,
  adapter: PlatformAdapter,
): Promise<Response> {
  const session = await adapter.auth.api.getSession({
    headers: req.headers,
  });

  if (!session?.user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: z.infer<typeof BodySchema>;
  try {
    const raw = await req.json();
    body = BodySchema.parse(raw);
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: "Invalid request body",
        detail: err instanceof Error ? err.message : String(err),
      }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  // Xác thực quyền sở hữu notebook
  const [nb] = await adapter.db
    .select()
    .from(notebooks)
    .where(
      and(
        eq(notebooks.id, body.notebookId),
        eq(notebooks.userId, session.user.id),
      ),
    )
    .limit(1);

  if (!nb) {
    return new Response(JSON.stringify({ error: "Notebook not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (!(await hasReadySource(adapter, body.notebookId))) {
    return new Response(JSON.stringify({ error: SOURCE_NOT_READY_MESSAGE }), {
      status: 422,
      headers: { "Content-Type": "application/json" },
    });
  }

  const topic = body.topic?.trim() || nb.title || "Bài giảng học phần";

  // Tạo hàng mới trong studio_outputs
  const [row] = await adapter.db
    .insert(studioOutputs)
    .values({
      notebookId: body.notebookId,
      kind: "video-lecture",
      title: `Video bài giảng: ${topic}`,
      status: "generating",
      progress: {
        stage: "init",
        message: "Đang khởi tạo studio...",
        progressPct: 5,
      },
    })
    .returning();

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(
              `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
            ),
          );
        } catch {
          // Client disconnected
        }
      };

      const updateProgress = async (
        stage: string,
        message: string,
        progressPct: number,
      ) => {
        send("progress", { stage, message, progressPct });
        try {
          await adapter.db
            .update(studioOutputs)
            .set({
              progress: {
                stage,
                message,
                progressPct,
                updatedAt: new Date().toISOString(),
              },
            })
            .where(eq(studioOutputs.id, row.id));
        } catch {
          // Ignore transient db errors
        }
      };

      try {
        let chatModel: Awaited<ReturnType<typeof getChatModel>>;
        try {
          chatModel = await getChatModel(session.user.id);
        } catch (err) {
          if (err instanceof NoAiConfigError) {
            throw new Error(
              "Vui lòng cấu hình API Key AI trong Cài đặt (Settings) trước khi tạo video bài giảng.",
            );
          }
          throw err;
        }

        await updateProgress(
          "research",
          "Đang tổng hợp dữ liệu bài học...",
          15,
        );

        const sources = await assembleStudioSourceContent({
          userId: session.user.id,
          notebookId: body.notebookId,
          kind: "video-lecture",
          topic,
          chatModel,
        });

        const sourceContent =
          sources.content.trim() || `Chủ đề bài học: ${topic}.`;

        const payload = await generateVideoLecture({
          notebookId: body.notebookId,
          topic,
          sourceContent,
          length: body.length,
          avatarId: body.avatarId,
          customAvatarUrl: body.customAvatarUrl,
          voiceSampleUrl: body.voiceSampleUrl,
          slideTheme: body.slideTheme,
          chatModel,
          onProgress: (stg, msg, pct) => {
            void updateProgress(stg, msg, pct);
          },
        });

        const rendererUrl = adapter.env.VIDEO_RENDERER_URL;
        const rendererSecret = adapter.env.VIDEO_RENDERER_SHARED_SECRET;

        // Keep the existing interactive lesson preview available until the
        // renderer is configured. This avoids blocking schools that have not
        // provisioned the optional Cloudflare render infrastructure yet.
        if (!rendererUrl || !rendererSecret) {
          await adapter.db
            .update(studioOutputs)
            .set({
              status: "ready",
              content: payload as unknown as Record<string, unknown>,
              progress: null,
            })
            .where(eq(studioOutputs.id, row.id));

          send("done", { id: row.id, payload });
          controller.close();
          return;
        }

        if (adapter.storage.name !== "r2") {
          throw new Error(
            "Video MP4 rendering requires private Cloudflare R2 storage. Configure the R2 storage provider before enabling VIDEO_RENDERER_URL.",
          );
        }

        await updateProgress("narration", "Đang tạo giọng đọc FPT TTS...", 72);
        const narration = await synthesizeLectureAudio({
          userId: session.user.id,
          payload,
          adapter,
        });
        const outputKey = `video-renders/${row.id}.mp4`;
        const outputAssetUrl = new URL(
          `/api/studio/video-assets/${row.id}`,
          adapter.env.APP_URL,
        ).toString();
        const outputUploadUrl = await getR2PresignedPutUrl(
          outputKey,
          "video/mp4",
        );
        const renderPayload: VideoLecturePayload = {
          ...payload,
          audioUrl: narration.url,
          videoUrl: outputAssetUrl,
        };
        const manifest: VideoRenderManifest = {
          version: 1,
          outputId: row.id,
          callbackUrl: new URL(
            "/api/studio/video-render-callback",
            adapter.env.APP_URL,
          ).toString(),
          audioUrl: narration.url,
          outputUploadUrl,
          outputAssetUrl,
          payload: renderPayload,
        };

        await updateProgress(
          "queue",
          "Đang đưa video vào hàng đợi render...",
          86,
        );
        await adapter.db
          .update(studioOutputs)
          .set({
            content: {
              ...renderPayload,
              render: { outputKey, audioKey: narration.key },
            },
            progress: {
              stage: "queue",
              message: "Video đang chờ render nền.",
              progressPct: 90,
              updatedAt: new Date().toISOString(),
            },
          })
          .where(eq(studioOutputs.id, row.id));

        await dispatchVideoRender(rendererUrl, rendererSecret, manifest);
        send("queued", { id: row.id });
        controller.close();
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        console.error("[video-lecture] failed:", err);

        await adapter.db
          .update(studioOutputs)
          .set({
            status: "error",
            content: { error: errorMsg },
            progress: null,
          })
          .where(eq(studioOutputs.id, row.id));

        send("error", { message: errorMsg });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
