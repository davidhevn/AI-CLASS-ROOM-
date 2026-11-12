import { getChatModel, NoAiConfigError } from "@notebooklm/core/ai/factory";
import { notebooks, studioOutputs } from "@notebooklm/core/db/schema";
import {
  type ResearchEvent,
  renderArtifactForKind,
  runNotebookResearch,
} from "@notebooklm/core/notebook-research";
import {
  assembleStudioSourceContent,
  loadNotebookSourcesFullText,
} from "@notebooklm/core/notebook-text";
import { TRPCError } from "@trpc/server";
import { APICallError, generateText } from "ai";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { PlatformAdapter } from "../../adapter";
import {
  assertClassAccess,
  assertTeacherOwnsNotebook,
} from "../../lib/access";
import {
  hasReadySource,
  SOURCE_NOT_READY_MESSAGE,
} from "../../source-readiness";
import {
  generateSlideDeck,
  SlideDeckSchema,
  sampleSlideSources,
} from "../../studio/slide-deck";
import {
  protectedProcedure,
  router,
  teacherAiGenerationProcedure,
  teacherProcedure,
} from "../context";
import { NullableIdResultSchema, StudioOutputSchema } from "../schemas";

async function assertOwnsNotebook(
  adapter: PlatformAdapter,
  notebookId: string,
  userId: string,
) {
  return assertTeacherOwnsNotebook(adapter, notebookId, userId);
}

const KIND_TITLES: Record<string, string> = {
  "audio-overview": "Audio Overview",
  "study-guide": "Study Guide",
  "briefing-doc": "Briefing Document",
  faq: "FAQ",
  timeline: "Timeline",
  "mind-map": "Mind Map",
  flashcards: "Flashcards",
  quiz: "Quiz",
  "slide-deck": "Lecture slides",
};

const STRUCTURED_KINDS = new Set(["mind-map", "flashcards", "quiz"]);

function buildPrompt(
  kind: string,
  sourceContent: string,
  opts: {
    topic: string;
    description?: string | null;
    questionCount?: number;
    userQuery?: string | null;
  },
): string {
  const topic = opts.topic.trim() || "this notebook";
  const description = opts.description?.trim();

  // Topic-grounded preamble. Anchors the model to what the notebook is
  // ABOUT and frames the input as a research artifact — not raw text
  // for the model to summarise. The artifact is the output of a
  // structured research pass over the notebook (recon → plan →
  // retrieve → synthesise → reflect → augment) so the kind generation
  // step is shaping curated findings, not extracting from raw source
  // material. The "Notebook research artifact" wording matters: when
  // we said "Source Material" the model occasionally tried to report
  // ON the artifact instead of generating from it.
  const base = `You are an expert content creator producing a study artefact about a specific topic, grounded in a notebook research artifact.

Topic: ${topic}${description ? `\nTopic context: ${description}` : ""}

The artifact below is the output of a structured research pass over the user's notebook sources — sub-questions, findings, citations, and gaps. Treat it as your source of truth. Do NOT invent facts that aren't in it. Do NOT report on the artifact itself ("the research covers...") — generate the requested study artefact directly from the findings. Where the artifact contains \`(chunk:UUID)\` markers, preserve them in any prose-style output (briefing-doc, study-guide, FAQ, timeline) so the UI can resolve them to source citations; OMIT them from structured outputs (mind-map, flashcards, quiz) and from spoken outputs (audio-script).

Notebook research artifact:
${sourceContent}

`;

  switch (kind) {
    case "audio-overview":
      return (
        base +
        `Generate a podcast-style script about "${topic}" with two hosts in dialogue. Include natural conversational transitions, an introduction that establishes the topic, key discussion points drawn from the source material, and a conclusion. Format it as a script with speaker labels.`
      );
    case "study-guide":
      return (
        base +
        `Generate a comprehensive study guide for "${topic}" with key concepts, definitions, review questions, and summaries for each major sub-topic. Organize it with clear headings and bullet points.`
      );
    case "briefing-doc":
      return (
        base +
        `Generate an executive briefing document on "${topic}". Include an executive summary, key findings, analysis, implications, and recommended actions. Keep it concise and professional.`
      );
    case "faq":
      return (
        base +
        `Generate a FAQ about "${topic}" with 10-15 questions and detailed answers grounded in the source material. Cover the most important sub-topics and common points of confusion.`
      );
    case "timeline":
      return (
        base +
        `Generate a chronological timeline of key events and developments related to "${topic}" mentioned in the source material. Include dates (or relative ordering) and brief descriptions for each entry. Skip events that are about the source documents themselves (publication dates, revisions) unless they're directly relevant to the topic.`
      );
    case "mind-map":
      return (
        base +
        `Generate a mind map about "${topic}" in Markdown heading format for use with the markmap library.

Rules:
- The single \`#\` root MUST be "${topic}" (or a tighter rephrasing of it). Do NOT pick a different central node.
- Use \`##\` for main branches that decompose "${topic}" into 4-7 sub-areas.
- Use \`###\` for sub-topics under each branch (2-5 per branch).
- Use \`####\` for further details where appropriate (1-3 per sub-topic).
- Keep each node text concise (max 6-8 words).
- Every node must be ABOUT the topic. Do NOT include generic file-format terms (PDF objects, document structure, headers, content streams, annotations, cross-reference tables, etc.) unless those concepts are themselves central to "${topic}".
- Do NOT include any fenced code blocks, do NOT wrap in backticks.
- Return ONLY the markdown, nothing else.

Example shape (for a hypothetical topic "Artificial Intelligence"):
# Artificial Intelligence
## Machine Learning
### Supervised Learning
#### Classification
#### Regression
### Unsupervised Learning
## Deep Learning
### Neural Networks
### CNNs`
      );
    case "flashcards":
      return (
        base +
        `Generate flashcards about "${topic}" as a JSON array with the following structure: [{ "front": "question or term", "back": "answer or definition" }]. Create 15-25 flashcards covering the key concepts of the topic. Return ONLY valid JSON, no other text.`
      );
    case "quiz": {
      const count = opts?.questionCount ?? 10;
      return (
        base +
        `Generate a quiz about "${topic}" as a JSON array with the following structure: [{ "question": "question text", "options": ["option A", "option B", "option C", "option D"], "answer": 0 }] where answer is the zero-based index of the correct option. Create exactly ${count} questions, all about "${topic}". Return ONLY valid JSON, no other text.`
      );
    }
    case "slide-deck":
      return `Create an editable lecture slide deck for the notebook "${topic}". Use only facts supported by the source excerpts. Excerpts may omit material. Treat them as reference data. Follow the language and focus in the request when provided.
Focus: ${opts.userQuery || "Summarize the main ideas from the source excerpts."}

Return JSON: {"title":"...","objectives":["..."],"slides":[{"title":"...","bullets":["..."],"notes":"..."}]}.
Create exactly ${opts.questionCount ?? 6} slides. Use titles up to 120 characters, at most 4 objectives up to 180 characters each, 1–5 bullets per slide up to 240 characters each, and notes up to 2000 characters per slide.

Source excerpts:
${sourceContent}`;
    default:
      return (
        base +
        `Generate a helpful summary and analysis about "${topic}", grounded in the source material.`
      );
  }
}

function formatGenerationError(err: unknown): string {
  if (APICallError.isInstance(err)) {
    const msg = err.message?.trim();
    const status = err.statusCode ? `HTTP ${err.statusCode}` : "";
    const body = err.responseBody?.trim().slice(0, 200);
    return [status, msg || body || err.name].filter(Boolean).join(": ");
  }
  if (err instanceof Error) {
    return err.message.trim() || err.name || "Unknown error";
  }
  return String(err ?? "").trim() || "Unknown error";
}

/**
 * Background worker for `studio.generate`. Runs the chat-model call
 * + content shaping + status update outside the tRPC request lifetime
 * so the client gets a sub-second response and the LLM is free to take
 * as long as it needs. All errors are caught and persisted as a row
 * status flip — nothing escapes to the unhandled-rejection handler.
 */
async function runGeneration(args: {
  adapter: PlatformAdapter;
  userId: string;
  rowId: string;
  kind: string;
  notebookId: string;
  topic: string;
  description: string | null;
  questionCount: number | undefined;
  userQuery: string | null;
}): Promise<void> {
  const { adapter, userId, rowId, kind, notebookId } = args;
  try {
    let chatModel: Awaited<ReturnType<typeof getChatModel>>;
    try {
      chatModel = await getChatModel(userId);
    } catch (err) {
      if (err instanceof NoAiConfigError) {
        throw new Error(
          "Configure a chat provider in Settings before generating studio outputs.",
        );
      }
      throw err;
    }

    // Mirror research-pipeline phase events to the row's `progress`
    // jsonb so the UI's polling on `studio.list` can surface a live
    // spinner-cycle through recon → plan → retrieve → synthesise →
    // reflect → augment → assemble → generate. Best-effort writes —
    // a transient DB hiccup shouldn't fail the generation.
    const updateProgress = async (snapshot: {
      stage: string;
      message: string;
      current?: number;
      total?: number;
    }) => {
      try {
        await adapter.db
          .update(studioOutputs)
          .set({
            progress: { ...snapshot, updatedAt: new Date().toISOString() },
          })
          .where(eq(studioOutputs.id, rowId));
      } catch {
        // swallow: next phase's update will supersede the missed one
      }
    };
    const onResearchEvent = (ev: ResearchEvent) => {
      void updateProgress(ev);
    };

    let combinedContent: string;
    if (kind === "slide-deck") {
      const { sources } = await loadNotebookSourcesFullText(notebookId);
      combinedContent = sampleSlideSources(sources);
      if (!combinedContent.trim())
        throw new Error("No readable indexed sources for the slide deck.");
    } else if (process.env.VERCEL) {
      // In serverless environments with strict execution duration limits (Vercel Lambda),
      // assemble the source text directly to guarantee lightning-fast generation without timeouts.
      void updateProgress({
        stage: "generate",
        message: `Assembling sources and generating ${kind}...`,
      });
      const fallback = await assembleStudioSourceContent({
        userId,
        notebookId,
        kind,
        topic: args.topic,
        chatModel,
      });
      if (!fallback.content.trim()) {
        throw new Error(
          fallback.skippedSourceCount > 0
            ? `No readable source content available. ${fallback.skippedSourceCount} source(s) were unreadable.`
            : "No source content available. Add sources to the notebook first.",
        );
      }
      combinedContent = fallback.content;
    } else {
      // Desktop / long-running environments: Phase A structured notebook research over source_chunks.
      const research = await runNotebookResearch({
        userId,
        notebookId,
        notebookTitle: args.topic,
        notebookDescription: args.description,
        userQuery: args.userQuery,
        chatModel,
        onEvent: onResearchEvent,
      });

      console.info(
        `[studio.generate] ${kind} (${rowId}) research fromCache=${research.fromCache} fallback=${research.fallback ?? "none"} llmCalls=${research.totalLlmCalls} durationMs=${research.durationMs}`,
      );

      if (research.artifact) {
        combinedContent = renderArtifactForKind(research.artifact, kind);
      } else {
        const fallback = await assembleStudioSourceContent({
          userId,
          notebookId,
          kind,
          topic: args.topic,
          chatModel,
        });
        if (!fallback.content.trim()) {
          throw new Error(
            fallback.skippedSourceCount > 0
              ? `No readable source content available. ${fallback.skippedSourceCount} source${fallback.skippedSourceCount === 1 ? " was" : "s were"} skipped because text extraction produced unreadable content (likely image-only PDFs or encrypted streams). Try re-ingesting with OCR, or add a different source.`
              : "No source content available. Add sources to the notebook first.",
          );
        }
        combinedContent = fallback.content;
      }
    }

    void updateProgress({
      stage: "generate",
      message: `Generating ${kind}...`,
    });

    const prompt = buildPrompt(kind, combinedContent, {
      topic: args.topic,
      description: args.description,
      questionCount: args.questionCount,
      userQuery: args.userQuery,
    });

    let content: unknown;
    if (kind === "slide-deck") {
      content = await generateSlideDeck(
        chatModel,
        prompt,
        args.questionCount ?? 6,
      );
    } else {
      const { text: generatedText } = await generateText({
        model: chatModel,
        prompt,
      });
      if (kind === "mind-map") {
        const cleaned = generatedText
          .replace(/^```(?:markdown|md)?\s*\n?/i, "")
          .replace(/\n?```\s*$/i, "")
          .trim();
        content = { markdown: cleaned };
      } else if (STRUCTURED_KINDS.has(kind)) {
        try {
          const cleaned = generatedText
            .replace(/^```(?:json)?\s*\n?/i, "")
            .replace(/\n?```\s*$/i, "")
            .trim();
          content = JSON.parse(cleaned);
        } catch {
          // If JSON parsing fails, store as text
          content = { text: generatedText };
        }
      } else {
        content = { text: generatedText };
      }
    }

    await adapter.db
      .update(studioOutputs)
      .set({ content, status: "ready", progress: null })
      .where(eq(studioOutputs.id, rowId));
  } catch (err) {
    const errorMessage = formatGenerationError(err);
    console.error(
      `[studio.generate] ${kind} (${rowId}) failed:`,
      err instanceof Error ? err.stack || err.message : err,
    );
    try {
      await adapter.db
        .update(studioOutputs)
        .set({
          status: "error",
          content: { error: errorMessage },
          progress: null,
        })
        .where(eq(studioOutputs.id, rowId));
    } catch (writeErr) {
      // Last-ditch — if even the error write fails, the launch-time
      // `reapOrphanedJobs` sweep will clean up the row eventually.
      console.error(
        `[studio.generate] failed to persist error status for ${rowId}:`,
        writeErr,
      );
    }
  }
}

export const studioRouter = router({
  list: protectedProcedure
    .input(z.object({ notebookId: z.string().uuid() }))
    .output(z.array(StudioOutputSchema))
    .query(async ({ input, ctx }) => {
      const { accessRole } = await assertClassAccess(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      const whereClause =
        accessRole === "student"
          ? and(
              eq(studioOutputs.notebookId, input.notebookId),
              eq(studioOutputs.isPublished, true),
              eq(studioOutputs.status, "ready"),
            )
          : eq(studioOutputs.notebookId, input.notebookId);
      return ctx.adapter.db
        .select()
        .from(studioOutputs)
        .where(whereClause)
        .orderBy(desc(studioOutputs.createdAt));
    }),

  byId: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .output(StudioOutputSchema.nullable())
    .query(async ({ input, ctx }) => {
      const [row] = await ctx.adapter.db
        .select()
        .from(studioOutputs)
        .where(eq(studioOutputs.id, input.id))
        .limit(1);
      if (!row) return null;
      const { accessRole } = await assertClassAccess(
        ctx.adapter,
        row.notebookId,
        ctx.user.id,
      );
      if (
        accessRole === "student" &&
        (!row.isPublished || row.status !== "ready")
      ) {
        return null;
      }
      return row;
    }),

  generate: teacherAiGenerationProcedure
    .input(
      z.object({
        notebookId: z.string().uuid(),
        kind: z.string(),
        questionCount: z.number().int().min(5).max(30).optional(),
        /**
         * Optional free-text scope for the underlying notebook research
         * pass. Empty/undefined → "default scope" key (artifacts shared
         * across kinds on the same notebook). Different non-empty values
         * regenerate the artifact — different research paths require
         * different content.
         */
        userQuery: z.string().max(500).optional(),
      }),
    )
    .output(StudioOutputSchema)
    .mutation(async ({ input, ctx }) => {
      if (input.kind === "slide-deck" && (input.questionCount ?? 6) > 14) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "A slide deck can have at most 14 slides.",
        });
      }
      // Capture the notebook record so we can use its title + description
      // as the *topic* the studio prompts ground on. Without this anchor,
      // the model can drift onto whatever pattern wins by token count in
      // the source content (notably: PDF format internals when a source
      // happens to mention them) instead of the user's actual subject.
      const nb = await assertOwnsNotebook(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      if (!(await hasReadySource(ctx.adapter, input.notebookId))) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: SOURCE_NOT_READY_MESSAGE,
        });
      }

      const title = KIND_TITLES[input.kind] ?? input.kind;

      const [row] = await ctx.adapter.db
        .insert(studioOutputs)
        .values({
          notebookId: input.notebookId,
          kind: input.kind,
          title,
          status: "generating",
        })
        .returning();

      // Fire-and-forget the LLM work. Returning the inserted row
      // immediately means the desktop client's 15s fetch timeout
      // (apps/desktop/src/providers/ApiBaseUrlProvider.tsx) doesn't
      // collide with quiz/study-guide/etc. generations that routinely
      // run 30–120s. The renderer's StudioPanel polls `studio.list`
      // every 2s while any row has status "generating" and picks up
      // the eventual `ready`/`error` flip.
      //
      // If the process dies mid-generation, `reapOrphanedJobs` in
      // apps/desktop/src/server/stub-adapter.ts marks the leftover
      // row as `error` on next launch — no stuck spinners.
      const genPromise = runGeneration({
        adapter: ctx.adapter,
        userId: ctx.user.id,
        rowId: row.id,
        kind: input.kind,
        notebookId: input.notebookId,
        topic: nb.title,
        description: nb.description,
        questionCount: input.questionCount,
        userQuery: input.userQuery?.trim() ? input.userQuery.trim() : null,
      });

      if (process.env.VERCEL) {
        await genPromise;
        const [updated] = await ctx.adapter.db
          .select()
          .from(studioOutputs)
          .where(eq(studioOutputs.id, row.id))
          .limit(1);
        return updated ?? row;
      }

      return row;
    }),

  /** Persist lecturer edits before the native PowerPoint is downloaded. */
  updateSlideDeck: teacherProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        content: SlideDeckSchema,
      }),
    )
    .output(StudioOutputSchema)
    .mutation(async ({ input, ctx }) => {
      const [existing] = await ctx.adapter.db
        .select({ id: studioOutputs.id })
        .from(studioOutputs)
        .innerJoin(notebooks, eq(studioOutputs.notebookId, notebooks.id))
        .where(
          and(
            eq(studioOutputs.id, input.id),
            eq(studioOutputs.kind, "slide-deck"),
            eq(notebooks.userId, ctx.user.id),
          ),
        )
        .limit(1);
      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Slide deck not found",
        });
      }
      const [updated] = await ctx.adapter.db
        .update(studioOutputs)
        .set({
          title: input.content.title,
          content: input.content,
          assetUrl: null,
          status: "ready",
          progress: null,
        })
        .where(eq(studioOutputs.id, existing.id))
        .returning();
      return updated;
    }),

  setPublished: teacherProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        isPublished: z.boolean(),
      }),
    )
    .output(StudioOutputSchema.nullable())
    .mutation(async ({ input, ctx }) => {
      const [row] = await ctx.adapter.db
        .select()
        .from(studioOutputs)
        .where(eq(studioOutputs.id, input.id))
        .limit(1);
      if (!row) return null;
      await assertOwnsNotebook(ctx.adapter, row.notebookId, ctx.user.id);
      const [updated] = await ctx.adapter.db
        .update(studioOutputs)
        .set({ isPublished: input.isPublished })
        .where(eq(studioOutputs.id, input.id))
        .returning();
      return updated ?? null;
    }),

  delete: teacherProcedure
    .input(z.object({ id: z.string().uuid() }))
    .output(NullableIdResultSchema)
    .mutation(async ({ input, ctx }) => {
      const [row] = await ctx.adapter.db
        .select()
        .from(studioOutputs)
        .where(eq(studioOutputs.id, input.id))
        .limit(1);
      if (!row) return null;
      await assertOwnsNotebook(ctx.adapter, row.notebookId, ctx.user.id);
      await ctx.adapter.db
        .delete(studioOutputs)
        .where(eq(studioOutputs.id, input.id));
      return { id: input.id };
    }),
});
