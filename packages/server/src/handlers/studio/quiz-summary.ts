import { loadRuntimesForTask, runAgent } from "@notebooklm/core/agent";
import {
  NoAiConfigError,
  SystemAiNotConfiguredError,
} from "@notebooklm/core/ai/factory";
import type { PlatformAdapter } from "../../adapter";
import { getUserRole } from "../../lib/access";

interface QuizQuestion {
  question: string;
  options: string[];
  answer: number;
}

/**
 * Routes through the agent harness with `kind: "studio", outputKind:
 * "quiz-summary"`. The adapter grades the answers locally and asks the
 * user's chat model for the supportive write-up — same prompt and
 * output as the pre-harness handler. The handler shrinks to:
 *   1. auth + body parse
 *   2. dispatch the task
 *   3. read `done.finalText` and return as JSON
 */
export async function quizSummaryHandler(
  req: Request,
  adapter: PlatformAdapter,
): Promise<Response> {
  const session = await adapter.auth.api.getSession({ headers: req.headers });
  if (!session?.user) return new Response("Unauthorized", { status: 401 });

  const body = (await req.json()) as {
    questions: QuizQuestion[];
    answers: number[];
  };
  const { questions, answers } = body;

  const isStudent = getUserRole(session.user) === "student";
  const runtimes = isStudent
    ? [{ id: "ai-sdk" as const }]
    : await loadRuntimesForTask(session.user.id, "studio");

  let summary = "";
  try {
    for await (const ev of runAgent(
      {
        kind: "studio",
        userId: session.user.id,
        outputKind: "quiz-summary",
        opts: { questions, answers, useSystemAi: isStudent },
      },
      runtimes,
      { userId: session.user.id, useSystemAi: isStudent, signal: req.signal },
    )) {
      if (ev.type === "done" && typeof ev.finalText === "string") {
        summary = ev.finalText;
      }
    }
  } catch (err) {
    if (
      err instanceof NoAiConfigError ||
      err instanceof SystemAiNotConfiguredError
    ) {
      return Response.json(
        { error: err.code },
        { status: 412 },
      );
    }
    throw err;
  }

  return Response.json({ summary });
}
