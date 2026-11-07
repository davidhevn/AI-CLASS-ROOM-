import { getChatModel, NoAiConfigError } from "@notebooklm/core/ai/factory";
import { notebooks, studioOutputs } from "@notebooklm/core/db/schema";
import { assembleStudioSourceContent } from "@notebooklm/core/notebook-text";
import { generateVideoLecture } from "@notebooklm/core/video-lecture";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { PlatformAdapter } from "../../adapter";
import { hasReadySource, SOURCE_NOT_READY_MESSAGE } from "../../source-readiness";

const BodySchema = z.object({
  notebookId: z.string().uuid(),
  topic: z.string().optional(),
  length: z.enum(["short", "medium", "long"]).optional().default("medium"),
  avatarId: z.string().optional().default("avatar-male-hoang"),
  customAvatarUrl: z.string().optional().nullable(),
  voiceSampleUrl: z.string().optional().nullable(),
  slideTheme: z.enum(["modern", "academic", "chalkboard"]).optional().default("modern"),
});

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
      progress: { stage: "init", message: "Đang khởi tạo studio...", progressPct: 5 },
    })
    .returning();

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
          );
        } catch {
          // Client disconnected
        }
      };

      const updateProgress = async (stage: string, message: string, progressPct: number) => {
        send("progress", { stage, message, progressPct });
        try {
          await adapter.db
            .update(studioOutputs)
            .set({
              progress: { stage, message, progressPct, updatedAt: new Date().toISOString() },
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
            throw new Error("Vui lòng cấu hình API Key AI trong Cài đặt (Settings) trước khi tạo video bài giảng.");
          }
          throw err;
        }

        await updateProgress("research", "Đang tổng hợp dữ liệu bài học...", 15);

        const sources = await assembleStudioSourceContent({
          userId: session.user.id,
          notebookId: body.notebookId,
          kind: "video-lecture",
          topic,
          chatModel,
        });

        const sourceContent = sources.content.trim() || `Chủ đề bài học: ${topic}.`;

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
