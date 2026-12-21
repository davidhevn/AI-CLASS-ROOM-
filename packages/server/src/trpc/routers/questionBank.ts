import {
  getChatModel,
  getEmbedFn,
  NoAiConfigError,
  resolveChatModel,
} from "@notebooklm/core/ai/factory";
import {
  examAttempts,
  exams,
  notebooks,
  questionItems,
  sourceChunks,
  studioOutputs,
  user,
} from "@notebooklm/core/db/schema";
import {
  BLOOM_LEVELS,
  type BloomLevel,
  buildQuestionPrompt,
  dedupeCandidates,
  extractJsonArray,
  InsufficientQuestionsError,
  MAX_BATCH_SIZE,
  normalizeGenerated,
  selectExamQuestions,
} from "@notebooklm/core/question-bank";
import {
  buildRubricGradingPrompt,
  classifyHardCase,
  classifyQuestionCategory,
  classifyScoreBand,
  parseRubricGradeResult,
  selectAdaptiveRubric,
} from "@notebooklm/core/rubric-grading";
import { TRPCError } from "@trpc/server";
import { generateText } from "ai";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { PlatformAdapter } from "../../adapter";
import { assertClassAccess, isTeacherRole } from "../../lib/access";
import {
  hasReadySource,
  SOURCE_NOT_READY_MESSAGE,
} from "../../source-readiness";
import {
  aiGenerationProcedure,
  protectedProcedure,
  router,
  teacherAiGenerationProcedure,
  teacherProcedure,
} from "../context";

const BloomEnum = z.enum(BLOOM_LEVELS);
const MatrixSchema = z.object(
  Object.fromEntries(
    BLOOM_LEVELS.map((b) => [b, z.number().int().min(0).max(50).optional()]),
  ) as Record<BloomLevel, z.ZodOptional<z.ZodNumber>>,
);

const QuestionOut = z.object({
  id: z.string(),
  notebookId: z.string(),
  type: z.string(),
  question: z.string(),
  options: z.array(z.string()).nullable(),
  answerIndex: z.number().nullable(),
  modelAnswer: z.string().nullable(),
  rubric: z.string().nullable(),
  bloomLevel: z.string(),
  difficulty: z.string(),
  explanation: z.string().nullable(),
  sourceChunkId: z.string().nullable(),
  sourceExcerpt: z.string().nullable(),
  reviewStatus: z.string(),
  reviewedBloom: z.string().nullable(),
  reviewNote: z.string().nullable(),
  usedCount: z.number(),
  createdAt: z.union([z.date(), z.string()]),
});

const questionColumns = {
  id: questionItems.id,
  notebookId: questionItems.notebookId,
  type: questionItems.type,
  question: questionItems.question,
  options: questionItems.options,
  answerIndex: questionItems.answerIndex,
  modelAnswer: questionItems.modelAnswer,
  rubric: questionItems.rubric,
  bloomLevel: questionItems.bloomLevel,
  difficulty: questionItems.difficulty,
  explanation: questionItems.explanation,
  sourceChunkId: questionItems.sourceChunkId,
  sourceExcerpt: questionItems.sourceExcerpt,
  reviewStatus: questionItems.reviewStatus,
  reviewedBloom: questionItems.reviewedBloom,
  reviewNote: questionItems.reviewNote,
  usedCount: questionItems.usedCount,
  createdAt: questionItems.createdAt,
};

type QuestionRow = {
  [K in keyof typeof questionColumns]: unknown;
};

function toQuestionOut(r: QuestionRow): z.infer<typeof QuestionOut> {
  return {
    ...(r as z.infer<typeof QuestionOut>),
    options: Array.isArray(r.options) ? (r.options as string[]) : null,
  };
}

function maskGradingDetails(
  details: Array<Record<string, unknown>>,
  showAnswers: boolean,
): Array<Record<string, unknown>> {
  if (showAnswers) return details;
  return details.map((d) => ({
    ...d,
    correctAnswerIndex: null,
    modelAnswer: null,
    rubric: null,
    appliedRubric: null,
    matchedCriteria: [],
    missingCriteria: [],
    explanation: null,
    feedback: null,
  }));
}

async function assertNotebook(
  adapter: PlatformAdapter,
  notebookId: string,
  userId: string,
) {
  const [nb] = await adapter.db
    .select({ id: notebooks.id, title: notebooks.title })
    .from(notebooks)
    .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, userId)))
    .limit(1);
  if (!nb)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Không tìm thấy notebook.",
    });
  return nb;
}

async function assertQuestion(
  adapter: PlatformAdapter,
  id: string,
  userId: string,
) {
  const [q] = await adapter.db
    .select({ id: questionItems.id, bloomLevel: questionItems.bloomLevel })
    .from(questionItems)
    .where(and(eq(questionItems.id, id), eq(questionItems.userId, userId)))
    .limit(1);
  if (!q)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Không tìm thấy câu hỏi.",
    });
  return q;
}

/** Chọn tối đa `n` chunk, ưu tiên chunk ít được trích làm câu hỏi nhất. */
async function pickChunks(
  adapter: PlatformAdapter,
  notebookId: string,
  n: number,
) {
  const chunks = await adapter.db
    .select({ id: sourceChunks.id, content: sourceChunks.content })
    .from(sourceChunks)
    .where(eq(sourceChunks.notebookId, notebookId))
    .limit(1000);
  const usable = chunks.filter(
    (c) => c.content && c.content.trim().length > 80,
  );
  if (usable.length === 0) {
    const outputs = await adapter.db
      .select({ content: studioOutputs.content, kind: studioOutputs.kind })
      .from(studioOutputs)
      .where(eq(studioOutputs.notebookId, notebookId));
    const fallback: { id: string; content: string }[] = [];
    for (const out of outputs) {
      if (
        out.kind === "video-lecture" &&
        out.content &&
        typeof out.content === "object"
      ) {
        const payload = out.content as {
          segments?: Array<{
            title?: string;
            speechText?: string;
            slideBullets?: string[];
          }>;
        };
        if (Array.isArray(payload.segments)) {
          for (let i = 0; i < payload.segments.length; i++) {
            const seg = payload.segments[i];
            const text =
              `Phần ${i + 1}: ${seg.title ?? ""}\nNội dung: ${(seg.slideBullets ?? []).join("; ")}\nLời giảng: ${seg.speechText ?? ""}`.trim();
            if (text.length > 40) {
              fallback.push({ id: `video-lecture-${i + 1}`, content: text });
            }
          }
        }
      }
    }
    if (fallback.length > 0) {
      return fallback.slice(0, n);
    }
    return [];
  }
  const usage = await adapter.db
    .select({
      chunkId: questionItems.sourceChunkId,
      n: sql<number>`count(*)::int`,
    })
    .from(questionItems)
    .where(eq(questionItems.notebookId, notebookId))
    .groupBy(questionItems.sourceChunkId);
  const used = new Map(usage.map((u) => [u.chunkId, Number(u.n)]));
  return usable
    .map((c) => ({ c, u: used.get(c.id) ?? 0, r: Math.random() }))
    .sort((a, b) => a.u - b.u || a.r - b.r)
    .slice(0, n)
    .map((x) => x.c);
}

export const questionBankRouter = router({
  list: teacherProcedure
    .input(
      z.object({
        notebookId: z.string().uuid(),
        status: z
          .enum(["all", "pending", "approved", "edited", "rejected"])
          .default("all"),
        bloom: BloomEnum.optional(),
      }),
    )
    .output(z.array(QuestionOut))
    .query(async ({ ctx, input }) => {
      await assertNotebook(ctx.adapter, input.notebookId, ctx.user.id);
      const conds = [eq(questionItems.notebookId, input.notebookId)];
      if (input.status !== "all")
        conds.push(eq(questionItems.reviewStatus, input.status));
      if (input.bloom) conds.push(eq(questionItems.bloomLevel, input.bloom));
      const rows = await ctx.adapter.db
        .select(questionColumns)
        .from(questionItems)
        .where(and(...conds))
        .orderBy(desc(questionItems.createdAt));
      return rows.map(toQuestionOut);
    }),

  stats: teacherProcedure
    .input(z.object({ notebookId: z.string().uuid() }))
    .output(
      z.object({
        total: z.number(),
        pending: z.number(),
        approved: z.number(),
        edited: z.number(),
        rejected: z.number(),
        reviewed: z.number(),
        passRate: z.number().nullable(),
        bloomAccuracy: z.number().nullable(),
        byBloom: z.record(
          z.string(),
          z.object({ total: z.number(), usable: z.number() }),
        ),
      }),
    )
    .query(async ({ ctx, input }) => {
      await assertNotebook(ctx.adapter, input.notebookId, ctx.user.id);
      const rows = await ctx.adapter.db
        .select({
          status: questionItems.reviewStatus,
          bloom: questionItems.bloomLevel,
          reviewedBloom: questionItems.reviewedBloom,
        })
        .from(questionItems)
        .where(eq(questionItems.notebookId, input.notebookId));
      const count = (s: string) => rows.filter((r) => r.status === s).length;
      const approved = count("approved");
      const edited = count("edited");
      const rejected = count("rejected");
      const reviewed = approved + edited + rejected;
      const accepted = rows.filter(
        (r) => r.status === "approved" || r.status === "edited",
      );
      const bloomCorrect = accepted.filter(
        (r) => !r.reviewedBloom || r.reviewedBloom === r.bloom,
      ).length;
      const byBloom: Record<string, { total: number; usable: number }> = {};
      for (const b of BLOOM_LEVELS) byBloom[b] = { total: 0, usable: 0 };
      for (const r of rows) {
        const effective = r.reviewedBloom ?? r.bloom;
        if (!byBloom[effective]) continue;
        byBloom[effective].total++;
        if (r.status === "approved" || r.status === "edited")
          byBloom[effective].usable++;
      }
      return {
        total: rows.length,
        pending: count("pending"),
        approved,
        edited,
        rejected,
        reviewed,
        passRate: reviewed > 0 ? (approved + edited) / reviewed : null,
        bloomAccuracy:
          accepted.length > 0 ? bloomCorrect / accepted.length : null,
        byBloom,
      };
    }),

  /**
   * Sinh một mẻ câu hỏi (≤ MAX_BATCH_SIZE). Client chia kế hoạch lớn
   * thành nhiều mẻ và gọi tuần tự để mỗi request nằm trong 60s của Vercel.
   */
  generate: teacherAiGenerationProcedure
    .input(
      z.object({
        notebookId: z.string().uuid(),
        plan: MatrixSchema,
        type: z.enum(["mcq", "short", "mixed"]).default("mixed"),
        language: z.enum(["vi", "en"]).default("vi"),
      }),
    )
    .output(
      z.object({
        requested: z.number(),
        parsed: z.number(),
        inserted: z.number(),
        duplicates: z.number(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const nb = await assertNotebook(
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
      const requested = BLOOM_LEVELS.reduce(
        (s, b) => s + (input.plan[b] ?? 0),
        0,
      );
      if (requested < 1 || requested > MAX_BATCH_SIZE) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Mỗi mẻ cần từ 1 đến ${MAX_BATCH_SIZE} câu.`,
        });
      }

      let chatModel: Awaited<ReturnType<typeof getChatModel>>;
      try {
        chatModel = await getChatModel(ctx.user.id);
      } catch (err) {
        if (err instanceof NoAiConfigError) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: "Hãy cấu hình nhà cung cấp AI trong Settings trước.",
          });
        }
        throw err;
      }

      const chunks = await pickChunks(
        ctx.adapter,
        input.notebookId,
        MAX_BATCH_SIZE,
      );
      if (chunks.length === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Notebook chưa có nội dung nguồn. Hãy thêm nguồn trước.",
        });
      }

      const existing = await ctx.adapter.db
        .select({
          question: questionItems.question,
          embedding: questionItems.embedding,
        })
        .from(questionItems)
        .where(eq(questionItems.notebookId, input.notebookId));

      const prompt = buildQuestionPrompt({
        topic: nb.title,
        chunks: chunks.map((c, i) => ({ index: i + 1, content: c.content })),
        plan: input.plan,
        type: input.type,
        language: input.language,
        avoid: existing.slice(-40).map((e) => e.question),
      });
      let text: string;
      const generationSignal = AbortSignal.timeout(120_000);
      try {
        ({ text } = await generateText({
          model: chatModel,
          prompt,
          maxRetries: 0,
          abortSignal: generationSignal,
        }));
      } catch (error) {
        if (generationSignal.aborted) {
          throw new TRPCError({
            code: "TIMEOUT",
            message: input.language === "en"
              ? "Question generation took too long. Try fewer questions or another model."
              : "Sinh câu hỏi quá thời gian chờ. Hãy giảm số câu hoặc chọn mô hình khác rồi thử lại.",
          });
        }
        throw error;
      }
      const generated = normalizeGenerated(
        extractJsonArray(text),
        chunks.length,
      );
      if (generated.length === 0) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message:
            "Model không trả về câu hỏi hợp lệ. Hãy thử lại hoặc đổi model.",
        });
      }

      // Embedding để chống trùng; lỗi embedding không chặn việc lưu câu.
      let vectors: (number[] | null)[] = generated.map(() => null);
      try {
        const handle = await getEmbedFn(ctx.user.id);
        const out = await handle.embed(generated.map((g) => g.question));
        vectors = out.map((v) => (Array.isArray(v) ? v : null));
      } catch (err) {
        console.warn(
          "[questionBank.generate] embedding failed, text-only dedup",
          err,
        );
      }

      const sameDim = (v: unknown): v is number[] =>
        Array.isArray(v) &&
        vectors[0] != null &&
        v.length === vectors[0].length;
      const keptIdx = dedupeCandidates(
        generated.map((g, i) => ({ text: g.question, embedding: vectors[i] })),
        existing.map((e) => ({
          text: e.question,
          embedding: sameDim(e.embedding) ? e.embedding : null,
        })),
      );

      if (keptIdx.length > 0) {
        await ctx.adapter.db.insert(questionItems).values(
          keptIdx.map((i) => {
            const g = generated[i];
            const chunk = g.chunk ? chunks[g.chunk - 1] : null;
            return {
              notebookId: input.notebookId,
              userId: ctx.user.id,
              type: g.type,
              question: g.question,
              options: g.options,
              answerIndex: g.answerIndex,
              modelAnswer: g.modelAnswer,
              rubric: g.rubric,
              bloomLevel: g.bloomLevel,
              difficulty: g.difficulty,
              explanation: g.explanation,
              sourceChunkId: chunk?.id ?? null,
              sourceExcerpt: chunk ? chunk.content.slice(0, 600) : null,
              embedding: vectors[i],
            };
          }),
        );
      }

      return {
        requested,
        parsed: generated.length,
        inserted: keptIdx.length,
        duplicates: generated.length - keptIdx.length,
      };
    }),

  review: teacherProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        status: z.enum(["pending", "approved", "rejected"]),
        reviewedBloom: BloomEnum.nullable().optional(),
        note: z.string().max(1000).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertQuestion(ctx.adapter, input.id, ctx.user.id);
      await ctx.adapter.db
        .update(questionItems)
        .set({
          reviewStatus: input.status,
          ...(input.reviewedBloom !== undefined
            ? { reviewedBloom: input.reviewedBloom }
            : {}),
          ...(input.note !== undefined ? { reviewNote: input.note } : {}),
          updatedAt: new Date(),
        })
        .where(eq(questionItems.id, input.id));
      return { ok: true };
    }),

  /** Giáo viên sửa nội dung câu → trạng thái `edited` (tính là đạt). */
  update: teacherProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        question: z.string().min(1),
        options: z.array(z.string().min(1)).length(4).nullable(),
        answerIndex: z.number().int().min(0).max(3).nullable(),
        modelAnswer: z.string().nullable(),
        rubric: z.string().nullable(),
        reviewedBloom: BloomEnum,
        difficulty: z.enum(["easy", "medium", "hard"]),
        note: z.string().max(1000).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertQuestion(ctx.adapter, input.id, ctx.user.id);
      await ctx.adapter.db
        .update(questionItems)
        .set({
          question: input.question,
          options: input.options,
          answerIndex: input.answerIndex,
          modelAnswer: input.modelAnswer,
          rubric: input.rubric,
          reviewedBloom: input.reviewedBloom,
          difficulty: input.difficulty,
          reviewNote: input.note ?? null,
          reviewStatus: "edited",
          updatedAt: new Date(),
        })
        .where(eq(questionItems.id, input.id));
      return { ok: true };
    }),

  remove: teacherProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await assertQuestion(ctx.adapter, input.id, ctx.user.id);
      await ctx.adapter.db
        .delete(questionItems)
        .where(eq(questionItems.id, input.id));
      return { ok: true };
    }),

  createExam: teacherProcedure
    .input(
      z.object({
        notebookId: z.string().uuid(),
        title: z.string().min(1).max(200),
        durationMinutes: z.number().int().min(1).max(180).default(15),
        matrix: MatrixSchema,
        isPublished: z.boolean().default(true),
        maxAttempts: z.number().int().min(1).max(20).nullable().optional(),
        showAnswersAfterSubmit: z.boolean().default(true),
        dueAt: z.string().datetime().nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertNotebook(ctx.adapter, input.notebookId, ctx.user.id);
      const total = BLOOM_LEVELS.reduce(
        (s, b) => s + (input.matrix[b] ?? 0),
        0,
      );
      if (total < 1) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ma trận đề cần ít nhất 1 câu.",
        });
      }
      const pool = await ctx.adapter.db
        .select({
          id: questionItems.id,
          bloomLevel: questionItems.bloomLevel,
          reviewedBloom: questionItems.reviewedBloom,
          usedCount: questionItems.usedCount,
        })
        .from(questionItems)
        .where(
          and(
            eq(questionItems.notebookId, input.notebookId),
            inArray(questionItems.reviewStatus, ["approved", "edited"]),
          ),
        );
      let ids: string[];
      try {
        ids = selectExamQuestions(
          pool.map((p) => ({
            id: p.id,
            bloomLevel: (p.reviewedBloom ?? p.bloomLevel) as BloomLevel,
            usedCount: p.usedCount,
          })),
          input.matrix,
        );
      } catch (err) {
        if (err instanceof InsufficientQuestionsError) {
          throw new TRPCError({ code: "BAD_REQUEST", message: err.message });
        }
        throw err;
      }
      const [row] = await ctx.adapter.db
        .insert(exams)
        .values({
          notebookId: input.notebookId,
          userId: ctx.user.id,
          title: input.title,
          durationMinutes: input.durationMinutes,
          matrix: input.matrix,
          questionIds: ids,
          isPublished: input.isPublished,
          maxAttempts: input.maxAttempts ?? null,
          showAnswersAfterSubmit: input.showAnswersAfterSubmit,
          dueAt: input.dueAt ? new Date(input.dueAt) : null,
        })
        .returning({ id: exams.id });
      await ctx.adapter.db
        .update(questionItems)
        .set({ usedCount: sql`${questionItems.usedCount} + 1` })
        .where(inArray(questionItems.id, ids));
      return { id: row.id, questionCount: ids.length };
    }),

  updateExamSettings: teacherProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        isPublished: z.boolean().optional(),
        maxAttempts: z.number().int().min(1).max(20).nullable().optional(),
        showAnswersAfterSubmit: z.boolean().optional(),
        dueAt: z.string().datetime().nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const updates: Partial<typeof exams.$inferInsert> = {};
      if (input.isPublished !== undefined)
        updates.isPublished = input.isPublished;
      if (input.maxAttempts !== undefined)
        updates.maxAttempts = input.maxAttempts;
      if (input.showAnswersAfterSubmit !== undefined) {
        updates.showAnswersAfterSubmit = input.showAnswersAfterSubmit;
      }
      if (input.dueAt !== undefined) {
        updates.dueAt = input.dueAt ? new Date(input.dueAt) : null;
      }
      const [updated] = await ctx.adapter.db
        .update(exams)
        .set(updates)
        .where(and(eq(exams.id, input.id), eq(exams.userId, ctx.user.id)))
        .returning({ id: exams.id });
      if (!updated) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Không tìm thấy đề thi.",
        });
      }
      return { ok: true };
    }),

  listExams: protectedProcedure
    .input(z.object({ notebookId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { accessRole } = await assertClassAccess(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      const whereClause =
        accessRole === "student"
          ? and(
              eq(exams.notebookId, input.notebookId),
              eq(exams.isPublished, true),
            )
          : eq(exams.notebookId, input.notebookId);
      const rows = await ctx.adapter.db
        .select()
        .from(exams)
        .where(whereClause)
        .orderBy(desc(exams.createdAt));

      const myAttempts =
        accessRole === "student"
          ? await ctx.adapter.db
              .select({ examId: examAttempts.examId })
              .from(examAttempts)
              .where(
                and(
                  eq(examAttempts.notebookId, input.notebookId),
                  eq(examAttempts.userId, ctx.user.id),
                ),
              )
          : [];
      const countMap = new Map<string, number>();
      for (const a of myAttempts) {
        countMap.set(a.examId, (countMap.get(a.examId) ?? 0) + 1);
      }

      return rows.map((r) => ({
        id: r.id,
        title: r.title,
        durationMinutes: r.durationMinutes,
        questionCount: Array.isArray(r.questionIds) ? r.questionIds.length : 0,
        matrix: r.matrix as Record<string, number>,
        isPublished: r.isPublished,
        maxAttempts: r.maxAttempts,
        showAnswersAfterSubmit: r.showAnswersAfterSubmit,
        dueAt: r.dueAt,
        myAttemptCount: countMap.get(r.id) ?? 0,
        createdAt: r.createdAt,
      }));
    }),

  examById: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [exam] = await ctx.adapter.db
        .select()
        .from(exams)
        .where(eq(exams.id, input.id))
        .limit(1);
      if (!exam)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Không tìm thấy đề.",
        });
      let accessRole: "teacher" | "student" = "teacher";
      if (exam.userId !== ctx.user.id) {
        const access = await assertClassAccess(
          ctx.adapter,
          exam.notebookId,
          ctx.user.id,
        );
        accessRole = access.accessRole;
      } else if (!isTeacherRole(ctx.role)) {
        accessRole = "student";
      }
      if (accessRole === "student" && !exam.isPublished) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Đề kiểm tra này chưa được giảng viên công bố.",
        });
      }

      const ids = (exam.questionIds as string[]) ?? [];
      const rows =
        ids.length > 0
          ? await ctx.adapter.db
              .select(questionColumns)
              .from(questionItems)
              .where(inArray(questionItems.id, ids))
          : [];
      const byId = new Map(
        rows.map((r) => {
          const out = toQuestionOut(r);
          if (accessRole === "student") {
            return [
              r.id,
              {
                ...out,
                answerIndex: null,
                modelAnswer: null,
                rubric: null,
                explanation: null,
              },
            ];
          }
          return [r.id, out];
        }),
      );
      return {
        id: exam.id,
        title: exam.title,
        durationMinutes: exam.durationMinutes,
        maxAttempts: exam.maxAttempts,
        dueAt: exam.dueAt,
        showAnswersAfterSubmit: exam.showAnswersAfterSubmit,
        questions: ids.map((id) => byId.get(id)).filter((q) => q != null),
      };
    }),

  removeExam: teacherProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.adapter.db
        .delete(exams)
        .where(and(eq(exams.id, input.id), eq(exams.userId, ctx.user.id)));
      return { ok: true };
    }),

  /**
   * Chấm bài thi tự động bằng AI (MCQ + Câu trả lời ngắn theo Rubric) & Lưu lượt làm bài.
   */
  submitExam: aiGenerationProcedure
    .input(
      z.object({
        examId: z.string().uuid(),
        answers: z.record(z.string(), z.union([z.number(), z.string()])),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [exam] = await ctx.adapter.db
        .select()
        .from(exams)
        .where(eq(exams.id, input.examId))
        .limit(1);
      if (!exam)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Không tìm thấy đề thi.",
        });

      const isStudent = ctx.role === "student";
      const attemptFilter = and(
        eq(examAttempts.examId, exam.id),
        eq(examAttempts.userId, ctx.user.id),
      );
      const assertAttemptsRemaining = async (
        db: Pick<PlatformAdapter["db"], "select">,
        max: number,
      ) => {
        const prior = await db
          .select({ id: examAttempts.id })
          .from(examAttempts)
          .where(attemptFilter)
          .limit(max);
        if (prior.length >= max) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: `Bạn đã dùng hết ${max} lượt làm bài cho đề này.`,
          });
        }
      };
      if (exam.notebookId && exam.userId !== ctx.user.id) {
        const access = await assertClassAccess(
          ctx.adapter,
          exam.notebookId,
          ctx.user.id,
        );
        if (access.accessRole === "student") {
          if (!exam.isPublished) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "Đề kiểm tra này chưa được mở.",
            });
          }
          if (exam.dueAt && new Date(exam.dueAt).getTime() < Date.now()) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "Đã quá hạn nộp bài kiểm tra này.",
            });
          }
          if (exam.maxAttempts != null) {
            await assertAttemptsRemaining(ctx.adapter.db, exam.maxAttempts);
          }
        }
      }

      const ids = (exam.questionIds as string[]) ?? [];
      const questions =
        ids.length > 0
          ? await ctx.adapter.db
              .select(questionColumns)
              .from(questionItems)
              .where(inArray(questionItems.id, ids))
          : [];

      let chatModel: Awaited<ReturnType<typeof getChatModel>> | null = null;
      try {
        chatModel = await resolveChatModel(ctx.user.id, {
          useSystemAi: isStudent,
        });
      } catch {
        // Multiple-choice questions can still be graded without a chat model.
      }

      let totalScore = 0;
      let maxScore = 0;
      const gradingDetails: Array<Record<string, unknown>> = [];
      const gradingSignal = AbortSignal.timeout(180_000);

      for (const q of questions) {
        maxScore += 10;
        if (q.type === "mcq") {
          const studentOpt = input.answers[q.id];
          const isCorrect =
            typeof studentOpt === "number" && studentOpt === q.answerIndex;
          const itemScore = isCorrect ? 10 : 0;
          totalScore += itemScore;
          gradingDetails.push({
            questionId: q.id,
            type: "mcq",
            question: q.question,
            bloomLevel: q.bloomLevel,
            options: q.options,
            studentAnswerIndex:
              typeof studentOpt === "number" ? studentOpt : null,
            correctAnswerIndex: q.answerIndex,
            score: itemScore,
            maxScore: 10,
            isCorrect,
            feedback: isCorrect
              ? "Chính xác!"
              : `Chưa chính xác. Đáp án đúng là phương án ${q.answerIndex !== null && Array.isArray(q.options) ? ["A", "B", "C", "D"][q.answerIndex] : ""}.`,
            explanation: q.explanation,
          });
        } else {
          // Short answer — 5-step Adaptive Rubric & Hard-Case Triage pipeline
          const questionCategory = classifyQuestionCategory(
            q.question,
            q.bloomLevel,
          );
          const adaptiveRubric = selectAdaptiveRubric({
            category: questionCategory,
            bloomLevel: q.bloomLevel,
            customRubric: q.rubric,
          });
          const studentText =
            typeof input.answers[q.id] === "string"
              ? (input.answers[q.id] as string).trim()
              : "";
          if (!studentText) {
            gradingDetails.push({
              questionId: q.id,
              type: "short",
              question: q.question,
              bloomLevel: q.bloomLevel,
              questionCategory,
              rubricSource: adaptiveRubric.rubricSource,
              appliedRubric: adaptiveRubric.effectiveRubric,
              studentAnswer: "",
              score: 0,
              maxScore: 10,
              scoreBand: classifyScoreBand(0, 10),
              confidence: "high",
              matchedCriteria: [],
              missingCriteria: [],
              isHardCase: false,
              hardCaseReasons: [],
              needsTeacherReview: false,
              isCorrect: false,
              feedback: "Chưa trả lời câu hỏi này.",
              modelAnswer: q.modelAnswer,
              rubric: q.rubric,
              explanation: q.explanation,
            });
            continue;
          }

          let parsedGrade: ReturnType<typeof parseRubricGradeResult> = null;

          if (chatModel) {
            try {
              const prompt = buildRubricGradingPrompt({
                question: q.question,
                bloomLevel: q.bloomLevel,
                questionCategory,
                modelAnswer: q.modelAnswer,
                effectiveRubric: adaptiveRubric.effectiveRubric,
                studentAnswer: studentText,
              });

              const { text } = await generateText({
                model: chatModel,
                prompt,
                maxRetries: 0,
                abortSignal: gradingSignal,
              });
              parsedGrade = parseRubricGradeResult(text);
            } catch {
              console.warn("[submitExam] Short answer grading unavailable");
            }
          }

          if (!parsedGrade) {
            throw new TRPCError({
              code: "PRECONDITION_FAILED",
              message:
                "Chưa chấm được câu trả lời ngắn. Câu trả lời vẫn còn trên màn hình. Hãy kiểm tra cấu hình AI và thử nộp lại.",
            });
          }

          const scoreBand = classifyScoreBand(parsedGrade.score, 10);
          const hardCase = classifyHardCase({
            questionCategory,
            bloomLevel: q.bloomLevel,
            studentAnswer: studentText,
            score: parsedGrade.score,
            confidence: parsedGrade.confidence,
            matchedCriteriaCount: parsedGrade.matchedCriteria.length,
            missingCriteriaCount: parsedGrade.missingCriteria.length,
          });

          totalScore += parsedGrade.score;
          gradingDetails.push({
            questionId: q.id,
            type: "short",
            question: q.question,
            bloomLevel: q.bloomLevel,
            questionCategory,
            rubricSource: adaptiveRubric.rubricSource,
            appliedRubric: adaptiveRubric.effectiveRubric,
            studentAnswer: studentText,
            score: parsedGrade.score,
            maxScore: 10,
            scoreBand,
            confidence: parsedGrade.confidence,
            matchedCriteria: parsedGrade.matchedCriteria,
            missingCriteria: parsedGrade.missingCriteria,
            isHardCase: hardCase.isHardCase,
            hardCaseReasons: hardCase.reasons,
            needsTeacherReview: hardCase.needsTeacherReview,
            isCorrect: parsedGrade.score >= 5.0,
            feedback: parsedGrade.feedback,
            modelAnswer: q.modelAnswer,
            rubric: q.rubric,
            explanation: q.explanation,
          });
        }
      }

      const percent =
        maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
      const insertAttempt = (db: Pick<PlatformAdapter["db"], "insert">) =>
        db
          .insert(examAttempts)
          .values({
            examId: input.examId,
            notebookId: exam.notebookId,
            userId: ctx.user.id,
            answers: input.answers,
            score: Math.round(totalScore),
            maxScore,
            percent,
            gradingDetails,
          })
          .returning({ id: examAttempts.id });
      const maxAttempts = isStudent ? exam.maxAttempts : null;
      const [attempt] =
        maxAttempts == null
          ? await insertAttempt(ctx.adapter.db)
          : await ctx.adapter.db.transaction(async (tx) => {
              // Serialize only the final insert for this student and exam.
              await tx.execute(
                sql`select pg_advisory_xact_lock(hashtext(${exam.id}), hashtext(${ctx.user.id}))`,
              );
              await assertAttemptsRemaining(tx, maxAttempts);
              return insertAttempt(tx);
            });

      const showAnswers = !isStudent || exam.showAnswersAfterSubmit !== false;
      return {
        id: attempt.id,
        score: Math.round(totalScore),
        maxScore,
        percent,
        showAnswersAfterSubmit: showAnswers,
        gradingDetails: maskGradingDetails(gradingDetails, showAnswers),
      };
    }),

  listAttempts: protectedProcedure
    .input(
      z.object({
        notebookId: z.string().uuid(),
        examId: z.string().uuid().optional(),
        studentId: z.string().optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const { accessRole } = await assertClassAccess(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      const conds = [eq(examAttempts.notebookId, input.notebookId)];
      if (accessRole === "student") {
        conds.push(eq(examAttempts.userId, ctx.user.id));
      } else if (input.studentId) {
        conds.push(eq(examAttempts.userId, input.studentId));
      }
      if (input.examId) {
        conds.push(eq(examAttempts.examId, input.examId));
      }

      const rows = await ctx.adapter.db
        .select({
          id: examAttempts.id,
          examId: examAttempts.examId,
          userId: examAttempts.userId,
          score: examAttempts.score,
          maxScore: examAttempts.maxScore,
          percent: examAttempts.percent,
          completedAt: examAttempts.completedAt,
          gradingDetails: examAttempts.gradingDetails,
          studentName: user.name,
          studentEmail: user.email,
          showAnswersAfterSubmit: exams.showAnswersAfterSubmit,
        })
        .from(examAttempts)
        .leftJoin(user, eq(user.id, examAttempts.userId))
        .leftJoin(exams, eq(exams.id, examAttempts.examId))
        .where(and(...conds))
        .orderBy(desc(examAttempts.completedAt));

      return rows.map((r) => ({
        id: r.id,
        examId: r.examId,
        userId: r.userId,
        studentName: r.studentName ?? null,
        studentEmail: r.studentEmail ?? null,
        score: r.score,
        maxScore: r.maxScore,
        percent: r.percent,
        completedAt: r.completedAt,
        gradingDetails: maskGradingDetails(
          r.gradingDetails as Array<Record<string, unknown>>,
          accessRole === "teacher" || r.showAnswersAfterSubmit !== false,
        ),
      }));
    }),
});
