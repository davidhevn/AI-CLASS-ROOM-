import assert from "node:assert/strict";
import { test } from "node:test";
import type { PlatformAdapter } from "../../adapter";
import { appRouter } from "../router";

const mockAdapter = {
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [],
        }),
      }),
    }),
  },
} as unknown as PlatformAdapter;

test("student cannot call teacher-only RBAC procedures", async () => {
  const caller = appRouter.createCaller({
    adapter: mockAdapter,
    session: { id: "s1", userId: "student-1" },
    user: { id: "student-1", role: "student" },
  });

  await assert.rejects(caller.notebook.list(), { code: "FORBIDDEN" });
  await assert.rejects(caller.notebook.create({ title: "Illegal class" }), {
    code: "FORBIDDEN",
  });
  await assert.rejects(
    caller.classroom.createStudentAccount({
      name: "Fake",
      email: "fake@example.com",
      password: "Password123",
    }),
    { code: "FORBIDDEN" },
  );
  await assert.rejects(
    caller.source.addLink({
      notebookId: crypto.randomUUID(),
      url: "https://example.com",
    }),
    { code: "FORBIDDEN" },
  );
  await assert.rejects(
    caller.studio.generate({
      notebookId: crypto.randomUUID(),
      kind: "study-guide",
    }),
    { code: "FORBIDDEN" },
  );
  await assert.rejects(
    caller.questionBank.createExam({
      notebookId: crypto.randomUUID(),
      title: "Hack exam",
      durationMinutes: 15,
      matrix: { remember: 1 },
    }),
    { code: "FORBIDDEN" },
  );
});

test("teacher cannot call student-only joinByCode procedure", async () => {
  const caller = appRouter.createCaller({
    adapter: mockAdapter,
    session: { id: "s2", userId: "teacher-1" },
    user: { id: "teacher-1", role: "teacher" },
  });

  await assert.rejects(caller.classroom.joinByCode({ code: "ABCD1234" }), {
    code: "FORBIDDEN",
  });
});

test("a classroom teacher cannot reset an account issued by another teacher", async () => {
  const rows = [
    [{ id: "student-1", role: "student", createdByTeacherId: "teacher-1" }],
    [{ id: "enrollment-1" }],
  ];
  const query = () => ({ where: () => ({ limit: async () => rows.shift() }) });
  const adapter = {
    db: { select: () => ({ from: () => ({ ...query(), innerJoin: query }) }) },
  } as unknown as PlatformAdapter;
  const caller = appRouter.createCaller({
    adapter,
    session: { id: "test-session", userId: "teacher-2" },
    user: { id: "teacher-2", role: "teacher" },
  });
  await assert.rejects(
    caller.classroom.resetStudentPassword({
      studentId: "student-1",
      newPassword: "temporary-test-password",
    }),
    { code: "FORBIDDEN" },
  );
});

test("student examById strips answers and rubric before submission", async () => {
  const examId = crypto.randomUUID();
  const notebookId = crypto.randomUUID();
  const qId = crypto.randomUUID();

  const dbQueue: unknown[][] = [
    // 1. select exam
    [
      {
        id: examId,
        notebookId,
        userId: "teacher-1",
        title: "Midterm",
        durationMinutes: 20,
        questionIds: [qId],
        isPublished: true,
        maxAttempts: 2,
        dueAt: null,
        showAnswersAfterSubmit: true,
      },
    ],
    // 2. findClassAccess -> select notebook
    [{ id: notebookId, userId: "teacher-1" }],
    // 3. findClassAccess -> select enrollment
    [{ id: "enroll-1" }],
    // 4. select questionItems
    [
      {
        id: qId,
        notebookId,
        type: "mcq",
        question: "2 + 2 = ?",
        options: ["3", "4", "5", "6"],
        answerIndex: 1,
        modelAnswer: "4",
        rubric: "Correct value",
        bloomLevel: "remember",
        difficulty: "easy",
        explanation: "Basic arithmetic",
        sourceChunkId: null,
        sourceExcerpt: null,
        reviewStatus: "approved",
        reviewedBloom: null,
        reviewNote: null,
        usedCount: 1,
        createdAt: new Date(),
      },
    ],
  ];

  const examAdapter = {
    db: {
      select: () => ({
        from: () => ({
          where: () => {
            const rows = dbQueue.shift() ?? [];
            return Object.assign(Promise.resolve(rows), {
              limit: async () => rows,
            });
          },
        }),
      }),
    },
  } as unknown as PlatformAdapter;

  const caller = appRouter.createCaller({
    adapter: examAdapter,
    session: { id: "s3", userId: "student-1" },
    user: { id: "student-1", role: "student" },
  });

  const exam = await caller.questionBank.examById({ id: examId });
  assert.equal(exam.questions.length, 1);
  assert.equal(exam.questions[0]?.answerIndex, null);
  assert.equal(exam.questions[0]?.modelAnswer, null);
  assert.equal(exam.questions[0]?.rubric, null);
  assert.equal(exam.questions[0]?.explanation, null);
});
