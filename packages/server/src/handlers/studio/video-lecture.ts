import { readOwnedAvatar } from "./avatar-assets";
import { generateText } from "ai";
import { execFile } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { getChatModel, NoAiConfigError } from "@notebooklm/core/ai/factory";
import { pMap } from "@notebooklm/core/concurrency";
import { notebooks, studioOutputs } from "@notebooklm/core/db/schema";
import { assembleStudioSourceContent } from "@notebooklm/core/notebook-text";
import { getR2PresignedPutUrl } from "@notebooklm/core/storage/r2";
import { resolveTtsProvider } from "@notebooklm/core/tts";
import type { VideoLecturePayload } from "@notebooklm/core/video-lecture";
import {
  buildSrtContent,
  buildVttContent,
  generateSubtitleCues,
  generateVideoLecture,
  resolveTeacherAvatar,
} from "@notebooklm/core/video-lecture";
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
import { resolveFptTtsConfig } from "./fpt-tts";
import { adjustExtendedNarration, assembleLecturePcm, assertExtendedDuration, decodeLectureSegment } from "./lecture-pcm";

const BodySchema = z.object({
  mode: z.enum(["standard", "avatar_lipsync"]).default("standard"),
  notebookId: z.string().uuid(),
  topic: z.string().optional(),
  length: z.enum(["short", "medium", "long", "extended"]).optional().default("medium"),
  avatarId: z.string().optional().default("avatar-male-hoang"),
  customAvatarUrl: z.string().optional().nullable(),
  avatarAssetId: z.string().uuid().optional(),
  voiceSampleUrl: z.string().optional().nullable(),
  slideTheme: z
    .enum(["modern", "academic", "chalkboard"])
    .optional()
    .default("modern"),
});

async function synthesizeLectureAudio(args: {
  extended?: boolean;
  revise?: Parameters<typeof adjustExtendedNarration>[2];
  userId: string;
  payload: VideoLecturePayload;
  adapter: PlatformAdapter;
}): Promise<{ url: string; key: string }> {
  const sapi = process.env.QA_VIDEO_SAPI_SCRIPT;
  if (sapi) {
    const directory = await mkdtemp(join(tmpdir(), "studio-sapi-"));
    try {
      const input = join(directory, "input.json");
      const output = join(directory, "output.wav");
      await writeFile(
        input,
        JSON.stringify(
          args.payload.segments.map((segment) => segment.speechText),
        ),
      );
      const { stdout } = await promisify(execFile)(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-File", sapi, input, output],
        { timeout: 120_000 },
      );
      const result = z
        .object({ voice: z.string(), seconds: z.array(z.number().positive()) })
        .parse(JSON.parse(stdout));
      if (result.seconds.length !== args.payload.segments.length)
        throw new Error("QA_TTS_TIMELINE_MISMATCH");
      let cursor = 0;
      for (const [index, segment] of args.payload.segments.entries()) {
        const duration = result.seconds[index]!;
        Object.assign(segment, {
          startSeconds: cursor,
          endSeconds: cursor + duration,
          durationSeconds: duration,
        });
        cursor += duration;
      }
      if (args.extended) assertExtendedDuration(cursor);
      if (cursor < 600)
        throw new Error(`QA_TTS_UNDER_600_SECONDS: ${cursor.toFixed(3)}`);
      args.payload.totalDurationSeconds = cursor;
      args.payload.subtitles = generateSubtitleCues(args.payload.segments);
      args.payload.srtContent = buildSrtContent(args.payload.subtitles);
      args.payload.vttContent = buildVttContent(
        args.payload.subtitles,
        args.payload.title,
      );
      const audio = await readFile(output);
      const key = `video-audio/${args.payload.id}.wav`;
      await args.adapter.storage.upload({
        key,
        body: audio,
        contentType: "audio/wav",
      });
      console.info(
        "[video-benchmark]",
        JSON.stringify({
          stage: "qa_tts",
          voice: result.voice,
          durationSeconds: cursor,
          utc: new Date().toISOString(),
        }),
      );
      return {
        key,
        url: await args.adapter.storage.getSignedUrl(key, 60 * 30),
      };
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
  const fixture = process.env.QA_VIDEO_TTS_WAV;
  if (fixture) {
    const app = new URL(args.adapter.env.APP_URL);
    if (
      process.env.VERCEL ||
      app.hostname !== "127.0.0.1" ||
      !process.env.QA_R2_ENDPOINT
    ) {
      throw new Error("QA TTS fixture requires isolated loopback services");
    }
    const audio = await readFile(fixture);
    if (
      audio.length < 44 ||
      audio.length >
        (process.env.QA_VIDEO_600S === "1" ? 64 : 12) * 1024 * 1024 ||
      audio.toString("ascii", 0, 4) !== "RIFF" ||
      audio.toString("ascii", 8, 12) !== "WAVE"
    ) {
      throw new Error("Invalid QA WAV fixture");
    }
    const key = `video-audio/${args.payload.id}.wav`;
    await args.adapter.storage.upload({
      key,
      body: audio,
      contentType: "audio/wav",
    });
    return { key, url: await args.adapter.storage.getSignedUrl(key, 60 * 30) };
  }
  const fpt = await resolveFptTtsConfig(args.adapter.env, args.userId);
  const tts = resolveTtsProvider({ fpt }, "fpt");
  const decoder = process.env.VIDEO_FFMPEG_PATH;
  const speak = async (text: string) => {
    const { audio } = await tts.speak({ speaker: "Alex", text });
    return decoder ? decodeLectureSegment(audio, decoder) : audio;
  };
  let audioParts = await pMap(
    args.payload.segments,
    (segment) => speak(segment.speechText),
    { concurrency: 2 },
  );

  if (decoder) {
    if (args.extended && args.revise) {
      const adjusted = await adjustExtendedNarration(
        args.payload.segments.map((segment) => segment.speechText),
        audioParts,
        args.revise,
        speak,
      );
      audioParts = adjusted.parts;
      for (const [index, speech] of adjusted.speech.entries()) {
        args.payload.segments[index]!.speechText = speech;
      }
    }
    const { wav, timeline, durationSeconds } = assembleLecturePcm(audioParts);
    for (const [index, timing] of timeline.entries()) {
      Object.assign(args.payload.segments[index]!, timing);
    }
    if (args.extended) assertExtendedDuration(durationSeconds);
    args.payload.totalDurationSeconds = durationSeconds;
    args.payload.subtitles = generateSubtitleCues(args.payload.segments);
    args.payload.srtContent = buildSrtContent(args.payload.subtitles);
    args.payload.vttContent = buildVttContent(args.payload.subtitles, args.payload.title);
    const key = `video-audio/${args.payload.id}.wav`;
    await args.adapter.storage.upload({ key, body: wav, contentType: "audio/wav" });
    return { key, url: await args.adapter.storage.getSignedUrl(key, 60 * 30) };
  }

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

  const avatarEnabled = Boolean(
    adapter.env.VIDEO_AVATAR_ENABLED &&
      adapter.env.VIDEO_RENDERER_URL &&
      adapter.env.VIDEO_RENDERER_SHARED_SECRET &&
      adapter.storage.name === "r2",
  );
  const extendedEnabled = Boolean(
    process.env.VIDEO_EXTENDED_ENABLED === "true" &&
      process.env.VIDEO_FFMPEG_PATH &&
      adapter.env.VIDEO_RENDERER_URL &&
      adapter.env.VIDEO_RENDERER_SHARED_SECRET &&
      adapter.storage.name === "r2",
  );
  if (req.method === "GET") {
    return Response.json(
      { avatarEnabled, extendedEnabled },
      { headers: { "Cache-Control": "no-store" } },
    );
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

  if (body.mode === "avatar_lipsync" && !avatarEnabled) {
    return Response.json(
      { error: "Chế độ avatar AI chưa được cấu hình." },
      { status: 503 },
    );
  }

  if (body.length === "extended" && (!extendedEnabled || body.mode !== "standard")) {
    return Response.json({ error: "Chế độ Chuyên sâu chỉ khả dụng cho video thông thường khi đã cấu hình bộ dựng." }, { status: 422 });
  }
  const avatar = body.mode === "avatar_lipsync" && body.avatarAssetId
    ? await readOwnedAvatar(adapter, session.user.id, body.notebookId, body.avatarAssetId)
    : null;
  if (body.mode === "avatar_lipsync" && !avatar) {
    return Response.json({ error: "Ảnh avatar không tồn tại hoặc bạn không có quyền sử dụng." }, { status: 422 });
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

      const benchmarkStage = (stage: string) => {
        const event = {
          stage,
          outputId: row.id,
          utc: new Date().toISOString(),
        };
        console.info("[video-benchmark]", JSON.stringify(event));
        send("benchmark", event);
      };
      benchmarkStage("studio_accepted");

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
        const longFixture = process.env.QA_VIDEO_600S === "1";
        const fullQa = Boolean(process.env.QA_VIDEO_SAPI_SCRIPT);
        if (
          fullQa &&
          (process.env.VERCEL ||
            !process.env.QA_R2_ENDPOINT ||
            new URL(adapter.env.APP_URL).hostname !== "127.0.0.1" ||
            body.mode !== "standard" ||
            (body.length !== "long" && body.length !== "extended") ||
            process.env.QA_VIDEO_TTS_WAV ||
            process.env.QA_VIDEO_TTS_TIMELINE)
        ) {
          throw new Error(
            "Full video benchmark requires isolated local Standard QA",
          );
        }
        let payload: VideoLecturePayload;
        let revise: Parameters<typeof adjustExtendedNarration>[2] | undefined;
        if (longFixture) {
          if (
            body.mode !== "standard" ||
            body.length !== "long" ||
            process.env.VERCEL ||
            new URL(adapter.env.APP_URL).hostname !== "127.0.0.1" ||
            !process.env.QA_R2_ENDPOINT ||
            !process.env.QA_VIDEO_TTS_TIMELINE ||
            !process.env.QA_VIDEO_TTS_WAV
          ) {
            throw new Error(
              "Long video fixture requires isolated local Standard QA",
            );
          }
          payload = {
            id: row.id,
            notebookId: body.notebookId,
            title: `Video bài giảng: ${topic}`,
            topic,
            teacher: resolveTeacherAvatar(body.avatarId),
            slideTheme: body.slideTheme,
            totalDurationSeconds: 0,
            segments: [],
            subtitles: [],
            vttContent: "",
            srtContent: "",
            createdAt: new Date().toISOString(),
          };
        } else {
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

          if (body.length === "extended") {
            revise = async (speech, seconds, index) => (await generateText({
              model: chatModel,
              temperature: 0.2,
              prompt: [
                `Viết lại lời đọc slide ${index + 1} cho khoảng ${Math.round(seconds)} giây.`,
                "Giữ chủ đề và chỉ diễn giải thêm hoặc rút gọn dựa trên học liệu.",
                "Không lặp lời hoặc thêm dữ kiện ngoài nguồn. Chỉ trả lời đọc, không JSON hay Markdown.",
                "Học liệu: " + sourceContent.slice(0, 15_000),
                "Lời đọc hiện tại: " + speech,
              ].join("\n"),
            })).text;
          }
          benchmarkStage("script_started");
          payload = await generateVideoLecture({
            qaLongEnglish: fullQa && body.length !== "extended",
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
        }
        benchmarkStage("script_ready");
        const qaTimelinePath = process.env.QA_VIDEO_TTS_TIMELINE;
        if (qaTimelinePath) {
          if (
            process.env.VERCEL ||
            new URL(adapter.env.APP_URL).hostname !== "127.0.0.1" ||
            !process.env.QA_R2_ENDPOINT ||
            !process.env.QA_VIDEO_TTS_WAV
          ) {
            throw new Error(
              "QA timeline requires isolated loopback audio and storage",
            );
          }
          const timeline = z
            .array(
              z.object({
                title: z.string().min(1),
                text: z.string().min(1),
                durationSeconds: z
                  .number()
                  .positive()
                  .max(longFixture ? 120 : 30),
              }),
            )
            .min(3)
            .max(longFixture ? 24 : 10)
            .parse(JSON.parse(await readFile(qaTimelinePath, "utf8")));
          let cursor = 0;
          payload.segments = timeline.map(
            ({ title, text, durationSeconds }, index) => {
              const startSeconds = cursor;
              cursor += durationSeconds;
              return {
                id: `qa-slide-${index + 1}`,
                order: index + 1,
                title,
                speechText: text,
                slideBullets: [text],
                durationSeconds,
                startSeconds,
                endSeconds: cursor,
                visualType: "slide-split",
              };
            },
          );
          if (longFixture && cursor < 600)
            throw new Error("QA lecture timeline is shorter than 600 seconds");
          payload.totalDurationSeconds = cursor;
          payload.subtitles = generateSubtitleCues(payload.segments);
          payload.srtContent = buildSrtContent(payload.subtitles);
          payload.vttContent = buildVttContent(
            payload.subtitles,
            payload.title,
          );
        }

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
        benchmarkStage("tts_started");
        const narration = await synthesizeLectureAudio({
          extended: body.length === "extended",
          revise,
          userId: session.user.id,
          payload,
          adapter,
        });
        benchmarkStage("tts_stored");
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
        if (avatar) {
          await adapter.storage.upload({
            key: `video-avatars/${row.id}/${avatar.assetId}`,
            body: avatar.bytes,
            contentType: avatar.mimeType,
          });
        }
        const manifest: VideoRenderManifest = {
          version: 1,
          mode: body.mode,
          outputId: row.id,
          callbackUrl: new URL(
            "/api/studio/video-render-callback",
            adapter.env.APP_URL,
          ).toString(),
          audioUrl: narration.url,
          outputUploadUrl,
          museTalkWorkerUrl:
            process.env.MUSETALK_WORKER_URL ||
            "https://competent-number-determines-pop.trycloudflare.com",
          museTalkWorkerSecret:
            process.env.MUSETALK_WORKER_SECRET ||
            "0123456789abcdef0123456789abcdef",
          ...(avatar ? { avatarAssetId: avatar.assetId, avatarNotebookId: avatar.notebookId, avatarSha256: avatar.sha256, ...(process.env.VIDEO_AVATAR_ATOMIC_AUTH === "true" ? { avatarVersion: 1 } : {}) } : {}),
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
              render: { outputKey, audioKey: narration.key, ...(avatar ? { avatarAssetId: avatar.assetId, avatarVersion: 1, avatarSha256: avatar.sha256, atomicAvatar: process.env.VIDEO_AVATAR_ATOMIC_AUTH === "true" } : {}) },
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
        benchmarkStage("queue_accepted");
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
