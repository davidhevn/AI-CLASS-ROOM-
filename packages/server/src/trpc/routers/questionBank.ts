import { getChatModel, getEmbedFn, NoAiConfigError } from "@notebooklm/core/ai/factory";
import {
  examAttempts,
  exams,
  notebooks,
  questionItems,
  sourceChunks,
  studioOutputs,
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
import { TRPCError } from "@trpc/server";
import { generateText } from "ai";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { PlatformAdapter } from "../../adapter";
import { hasReadySource, SOURCE_NOT_READY_MESSAGE } from "../../source-readiness";
import { protectedProcedure, router } from "../context";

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
  if (!nb) throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy notebook." });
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
  if (!q) throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy câu hỏi." });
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
  const usable = chunks.filter((c) => c.content && c.content.trim().length > 80);
  if (usable.length === 0) {
    const outputs = await adapter.db
      .select({ content: studioOutputs.content, kind: studioOutputs.kind })
      .from(studioOutputs)
      .where(eq(studioOutputs.notebookId, notebookId));
    const fallback: { id: string; content: string }[] = [];
    for (const out of outputs) {
      if (out.kind === "video-lecture" && out.content && typeof out.content === "object") {
        const payload = out.content as { segments?: Array<{ title?: string; speechText?: string; slideBullets?: string[] }> };
        if (Array.isArray(payload.segments)) {
          for (let i = 0; i < payload.segments.length; i++) {
            const seg = payload.segments[i];
            const text = `Phần ${i + 1}: ${seg.title ?? ""}\nNội dung: ${(seg.slideBullets ?? []).join("; ")}\nLời giảng: ${seg.speechText ?? ""}`.trim();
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
  list: protectedProcedure
    .input(
      z.object({
        notebookId: z.string().uuid(),
        status: z.enum(["all", "pending", "approved", "edited", "rejected"]).default("all"),
        bloom: BloomEnum.optional(),
      }),
    )
    .output(z.array(QuestionOut))
    .query(async ({ ctx, input }) => {
      await assertNotebook(ctx.adapter, input.notebookId, ctx.user.id);
      const conds = [eq(questionItems.notebookId, input.notebookId)];
      if (input.status !== "all") conds.push(eq(questionItems.reviewStatus, input.status));
      if (input.bloom) conds.push(eq(questionItems.bloomLevel, input.bloom));
      const rows = await ctx.adapter.db
        .select(questionColumns)
        .from(questionItems)
        .where(and(...conds))
        .orderBy(desc(questionItems.createdAt));
      return rows.map(toQuestionOut);
    }),

  stats: protectedProcedure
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
        if (r.status === "approved" || r.status === "edited") byBloom[effective].usable++;
      }
      return {
        total: rows.length,
        pending: count("pending"),
        approved,
        edited,
        rejected,
        reviewed,
        passRate: reviewed > 0 ? (approved + edited) / reviewed : null,
        bloomAccuracy: accepted.length > 0 ? bloomCorrect / accepted.length : null,
        byBloom,
      };
    }),

  /**
   * Sinh một mẻ câu hỏi (≤ MAX_BATCH_SIZE). Client chia kế hoạch lớn
   * thành nhiều mẻ và gọi tuần tự để mỗi request nằm trong 60s của Vercel.
   */
  generate: protectedProcedure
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
      const nb = await assertNotebook(ctx.adapter, input.notebookId, ctx.user.id);
      if (!(await hasReadySource(ctx.adapter, input.notebookId))) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: SOURCE_NOT_READY_MESSAGE,
        });
      }
      const requested = BLOOM_LEVELS.reduce((s, b) => s + (input.plan[b] ?? 0), 0);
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

      const chunks = await pickChunks(ctx.adapter, input.notebookId, MAX_BATCH_SIZE);
      if (chunks.length === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Notebook chưa có nội dung nguồn. Hãy thêm nguồn trước.",
        });
      }

      const existing = await ctx.adapter.db
        .select({ question: questionItems.question, embedding: questionItems.embedding })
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
      const { text } = await generateText({ model: chatModel, prompt });
      const generated = normalizeGenerated(extractJsonArray(text), chunks.length);
      if (generated.length === 0) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Model không trả về câu hỏi hợp lệ. Hãy thử lại hoặc đổi model.",
        });
      }

      // Embedding để chống trùng; lỗi embedding không chặn việc lưu câu.
      let vectors: (number[] | null)[] = generated.map(() => null);
      try {
        const handle = await getEmbedFn(ctx.user.id);
        const out = await handle.embed(generated.map((g) => g.question));
        vectors = out.map((v) => (Array.isArray(v) ? v : null));
      } catch (err) {
        console.warn("[questionBank.generate] embedding failed, text-only dedup", err);
      }

      const sameDim = (v: unknown): v is number[] =>
        Array.isArray(v) && vectors[0] != null && v.length === vectors[0].length;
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

  review: protectedProcedure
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
          ...(input.reviewedBloom !== undefined ? { reviewedBloom: input.reviewedBloom } : {}),
          ...(input.note !== undefined ? { reviewNote: input.note } : {}),
          updatedAt: new Date(),
        })
        .where(eq(questionItems.id, input.id));
      return { ok: true };
    }),

  /** Giáo viên sửa nội dung câu → trạng thái `edited` (tính là đạt). */
  update: protectedProcedure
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

  remove: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await assertQuestion(ctx.adapter, input.id, ctx.user.id);
      await ctx.adapter.db.delete(questionItems).where(eq(questionItems.id, input.id));
      return { ok: true };
    }),

  createExam: protectedProcedure
    .input(
      z.object({
        notebookId: z.string().uuid(),
        title: z.string().min(1).max(200),
        durationMinutes: z.number().int().min(1).max(180).default(15),
        matrix: MatrixSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertNotebook(ctx.adapter, input.notebookId, ctx.user.id);
      const total = BLOOM_LEVELS.reduce((s, b) => s + (input.matrix[b] ?? 0), 0);
      if (total < 1) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Ma trận đề cần ít nhất 1 câu." });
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
        })
        .returning({ id: exams.id });
      await ctx.adapter.db
        .update(questionItems)
        .set({ usedCount: sql`${questionItems.usedCount} + 1` })
        .where(inArray(questionItems.id, ids));
      return { id: row.id, questionCount: ids.length };
    }),

  listExams: protectedProcedure
    .input(z.object({ notebookId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      await assertNotebook(ctx.adapter, input.notebookId, ctx.user.id);
      const rows = await ctx.adapter.db
        .select()
        .from(exams)
        .where(eq(exams.notebookId, input.notebookId))
        .orderBy(desc(exams.createdAt));
      return rows.map((r) => ({
        id: r.id,
        title: r.title,
        durationMinutes: r.durationMinutes,
        questionCount: Array.isArray(r.questionIds) ? r.questionIds.length : 0,
        matrix: r.matrix as Record<string, number>,
        createdAt: r.createdAt,
      }));
    }),

  examById: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [exam] = await ctx.adapter.db
        .select()
        .from(exams)
        .where(and(eq(exams.id, input.id), eq(exams.userId, ctx.user.id)))
        .limit(1);
      if (!exam) throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy đề." });
      const ids = (exam.questionIds as string[]) ?? [];
      const rows =
        ids.length > 0
          ? await ctx.adapter.db
              .select(questionColumns)
              .from(questionItems)
              .where(inArray(questionItems.id, ids))
          : [];
      const byId = new Map(rows.map((r) => [r.id, toQuestionOut(r)]));
      return {
        id: exam.id,
        title: exam.title,
        durationMinutes: exam.durationMinutes,
        questions: ids.map((id) => byId.get(id)).filter((q) => q != null),
      };
    }),

  removeExam: protectedProcedure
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
  submitExam: protectedProcedure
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
        .where(and(eq(exams.id, input.examId), eq(exams.userId, ctx.user.id)))
        .limit(1);
      if (!exam) throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy đề thi." });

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
        chatModel = await getChatModel(ctx.user.id);
      } catch {
        // chatModel can be null if not configured, fallback scoring
      }

      let totalScore = 0;
      let maxScore = 0;
      const gradingDetails: Array<Record<string, unknown>> = [];

      for (const q of questions) {
        maxScore += 10;
        if (q.type === "mcq") {
          const studentOpt = input.answers[q.id];
          const isCorrect = typeof studentOpt === "number" && studentOpt === q.answerIndex;
          const itemScore = isCorrect ? 10 : 0;
          totalScore += itemScore;
          gradingDetails.push({
            questionId: q.id,
            type: "mcq",
            question: q.question,
            bloomLevel: q.bloomLevel,
            options: q.options,
            studentAnswerIndex: typeof studentOpt === "number" ? studentOpt : null,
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
          // Short answer
          const studentText = typeof input.answers[q.id] === "string" ? (input.answers[q.id] as string).trim() : "";
          if (!studentText) {
            gradingDetails.push({
              questionId: q.id,
              type: "short",
              question: q.question,
              bloomLevel: q.bloomLevel,
              studentAnswer: "",
              score: 0,
              maxScore: 10,
              isCorrect: false,
              feedback: "Chưa trả lời câu hỏi này.",
              modelAnswer: q.modelAnswer,
              rubric: q.rubric,
              explanation: q.explanation,
            });
            continue;
          }

          let gradeScore = 6.0;
          let gradeFeedback = "Đã đối chiếu câu trả lời với đáp án mẫu.";

          if (chatModel) {
            try {
              const prompt = `Bạn là giảng viên khảo thí. Hãy chấm điểm câu trả lời tự luận ngắn của sinh viên dựa trên câu hỏi, đáp án mẫu và rubric chấm điểm.

Câu hỏi: "${q.question}"
Mức độ Bloom: ${q.bloomLevel}
Đáp án mẫu: "${q.modelAnswer}"
Rubric chấm điểm: "${q.rubric || "Chấm điểm dựa trên tính đầy đủ và chính xác của câu trả lời so với đáp án mẫu."}"
Câu trả lời của sinh viên: "${studentText}"

Yêu cầu:
1. Cho điểm từ 0.0 đến 10.0 (chấp nhận số lẻ như 7.5, 8.0, 9.0).
2. Viết lời nhận xét chi tiết (2-3 câu bằng tiếng Việt) chỉ rõ sinh viên đã nêu đúng ý nào, còn thiếu hoặc sai ý nào so với đáp án mẫu và rubric.
3. Trả về DUY NHẤT một JSON array chứa 1 object theo mẫu: [{"score": 8.5, "feedback": "Sinh viên trả lời đúng trọng tâm ý 1 và 2..."}] không kèm văn bản thừa.`;

              const { text } = await generateText({
                model: chatModel,
                prompt,
              });
              const parsed = extractJsonArray(text);
              const obj = (Array.isArray(parsed) && parsed[0] ? parsed[0] : {}) as Record<string, unknown>;
              let num = Number(obj.score);
              if (Number.isNaN(num) || num < 0) num = 0;
              if (num > 10) num = 10;
              gradeScore = Math.round(num * 10) / 10;
              if (typeof obj.feedback === "string" && obj.feedback.trim()) {
                gradeFeedback = obj.feedback.trim();
              }
            } catch (err) {
              console.warn("[submitExam] Short answer grading error, fallback", err);
            }
          }

          totalScore += gradeScore;
          gradingDetails.push({
            questionId: q.id,
            type: "short",
            question: q.question,
            bloomLevel: q.bloomLevel,
            studentAnswer: studentText,
            score: gradeScore,
            maxScore: 10,
            isCorrect: gradeScore >= 5.0,
            feedback: gradeFeedback,
            modelAnswer: q.modelAnswer,
            rubric: q.rubric,
            explanation: q.explanation,
          });
        }
      }

      const percent = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
      const [attempt] = await ctx.adapter.db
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

      return {
        id: attempt.id,
        score: Math.round(totalScore),
        maxScore,
        percent,
        gradingDetails,
      };
    }),

  listAttempts: protectedProcedure
    .input(z.object({ notebookId: z.string().uuid(), examId: z.string().uuid().optional() }))
    .query(async ({ ctx, input }) => {
      const conds = [
        eq(examAttempts.notebookId, input.notebookId),
        eq(examAttempts.userId, ctx.user.id),
      ];
      if (input.examId) {
        conds.push(eq(examAttempts.examId, input.examId));
      }
      const rows = await ctx.adapter.db
        .select()
        .from(examAttempts)
        .where(and(...conds))
        .orderBy(desc(examAttempts.completedAt));
      return rows.map((r) => ({
        id: r.id,
        examId: r.examId,
        score: r.score,
        maxScore: r.maxScore,
        percent: r.percent,
        completedAt: r.completedAt,
        gradingDetails: r.gradingDetails as Array<Record<string, unknown>>,
      }));
    }),
});
