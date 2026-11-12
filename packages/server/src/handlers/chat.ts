import { loadRuntimesForTask, runAgent } from "@notebooklm/core/agent";
import {
  NoAiConfigError,
  SystemAiNotConfiguredError,
} from "@notebooklm/core/ai/factory";
import { messages, sources } from "@notebooklm/core/db/schema";
import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessage,
} from "ai";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { PlatformAdapter } from "../adapter";
import { findClassAccess } from "../lib/access";

const Body = z.object({
  notebookId: z.string().uuid(),
  messages: z.array(z.any()),
  sourceIds: z.array(z.string().uuid()).optional(),
});

type Citation = {
  n: number;
  chunkId: string;
  sourceId: string;
  title: string;
  snippet: string;
};

/**
 * Chat handler. The LLM call + retrieval has moved into the AI SDK
 * runtime (`runtimes/ai-sdk/index.ts -> runChat`); this handler is now
 * a thin shim that:
 *   1. Auths and validates the request.
 *   2. Persists the user message.
 *   3. Builds an AI-SDK UIMessage stream from the harness's
 *      `text-delta` and `citation` events, so the existing client
 *      `useChat({ api: "/api/chat" })` integration keeps working.
 *   4. Persists the assistant message + citations on stream finish.
 */
export async function chatHandler(
  req: Request,
  adapter: PlatformAdapter,
): Promise<Response> {
  const session = await adapter.auth.api.getSession({ headers: req.headers });
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const body = Body.parse(await req.json());
  const access = await findClassAccess(
    adapter.db,
    body.notebookId,
    session.user.id,
  );
  if (!access) return new Response("Notebook not found", { status: 404 });

  const isStudent = access.accessRole === "student";
  if (isStudent && !access.notebook.allowStudentAiChat) {
    return new Response(
      "Giáo viên đã tạm tắt tính năng hỏi đáp AI cho lớp học này.",
      { status: 403 },
    );
  }

  let effectiveSourceIds = body.sourceIds;
  if (isStudent) {
    const publishedRows = await adapter.db
      .select({ id: sources.id })
      .from(sources)
      .where(
        and(
          eq(sources.notebookId, body.notebookId),
          eq(sources.isPublished, true),
        ),
      );
    const publishedSet = new Set(publishedRows.map((r) => r.id));
    effectiveSourceIds =
      body.sourceIds && body.sourceIds.length > 0
        ? body.sourceIds.filter((id) => publishedSet.has(id))
        : [...publishedSet];
    if (effectiveSourceIds.length === 0) {
      return new Response(
        "Lớp học chưa có tài liệu công bố để hỏi đáp AI.",
        { status: 400 },
      );
    }
  }

  const uiMessages = body.messages as UIMessage[];
  const lastUser = [...uiMessages].reverse().find((m) => m.role === "user");
  const query = lastUser
    ? (lastUser.parts ?? [])
        .filter((p): p is { type: "text"; text: string } => p.type === "text")
        .map((p) => p.text)
        .join("\n")
    : "";

  await adapter.db.insert(messages).values({
    notebookId: body.notebookId,
    userId: session.user.id,
    role: "user",
    content: query,
  });

  // Students use the server-configured SYSTEM_AI_KEY via ai-sdk runtime;
  // teachers use their configured runtime preference.
  const runtimes = isStudent
    ? [{ id: "ai-sdk" as const }]
    : await loadRuntimesForTask(session.user.id, "chat");

  // Collect citations + final text from the agent stream so we can
  // persist the assistant message after the UI stream finishes.
  const collectedCitations: Citation[] = [];
  let finalText = "";
  let citationCounter = 0;
  const seenCitations = new Set<string>();

  // Track if NoAiConfigError / SystemAiNotConfiguredError fired inside the stream
  let noAiConfig: Error | null = null;

  const stream = createUIMessageStream({
    async execute({ writer }) {
      const messageId = `asst-${crypto.randomUUID()}`;
      const textId = `txt-${crypto.randomUUID()}`;

      writer.write({ type: "start", messageId });
      writer.write({ type: "start-step" });
      writer.write({ type: "text-start", id: textId });

      try {
        for await (const ev of runAgent(
          {
            kind: "chat",
            userId: session.user.id,
            notebookId: body.notebookId,
            messages: uiMessages,
            sourceIds: effectiveSourceIds,
            useSystemAi: isStudent,
          },
          runtimes,
          { userId: session.user.id, useSystemAi: isStudent, signal: req.signal },
        )) {
          if (ev.type === "text-delta") {
            finalText += ev.text;
            writer.write({ type: "text-delta", id: textId, delta: ev.text });
          } else if (ev.type === "citation") {
            if (!seenCitations.has(ev.chunkId)) {
              seenCitations.add(ev.chunkId);
              citationCounter += 1;
              collectedCitations.push({
                n: citationCounter,
                chunkId: ev.chunkId,
                sourceId: ev.sourceId,
                title: ev.sourceTitle,
                snippet: ev.snippet ?? "",
              });
            }
          } else if (ev.type === "error") {
            writer.write({ type: "error", errorText: ev.message });
          }
          // step / done events have no UI-message-chunk equivalent — skip
        }
      } catch (err) {
        if (err instanceof NoAiConfigError) {
          noAiConfig = err;
          writer.write({
            type: "error",
            errorText: `NO_AI_CONFIG:${err.role}`,
          });
        } else if (err instanceof SystemAiNotConfiguredError) {
          noAiConfig = err;
          writer.write({
            type: "error",
            errorText:
              "Hệ thống AI mặc định (SYSTEM_AI_KEY) chưa được cấu hình. Vui lòng liên hệ giảng viên hoặc quản trị viên.",
          });
        } else {
          writer.write({
            type: "error",
            errorText: err instanceof Error ? err.message : String(err),
          });
        }
        return;
      }

      writer.write({ type: "text-end", id: textId });
      writer.write({ type: "finish-step" });
      writer.write({ type: "finish" });
    },
    onError: (err) => (err instanceof Error ? err.message : String(err)),
    async onFinish() {
      // If onboarding wasn't done, skip persistence — the user never
      // saw the answer (the only chunks emitted were the error frame).
      if (noAiConfig || !finalText) return;
      await adapter.db.insert(messages).values({
        notebookId: body.notebookId,
        userId: session.user.id,
        role: "assistant",
        content: finalText,
        citations: collectedCitations,
      });
    },
  });

  return createUIMessageStreamResponse({ stream });
}
