import { generateJoinCode } from "@notebooklm/core/db/migrate-rbac-classroom";
import {
  account,
  classEnrollments,
  examAttempts,
  exams,
  notebooks,
  session,
  sources,
  studioOutputs,
  user,
  userAiConfig,
} from "@notebooklm/core/db/schema";
import { TRPCError } from "@trpc/server";
import { hashPassword } from "better-auth/crypto";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";
import type { PlatformAdapter } from "../../adapter";
import { assertClassAccess, assertTeacherOwnsNotebook } from "../../lib/access";
import {
  protectedProcedure,
  router,
  studentProcedure,
  teacherProcedure,
} from "../context";

/**
 * Cấp joinCode duy nhất cho một lớp học nếu chưa có hoặc cần tạo lại.
 */
async function assignUniqueJoinCode(
  db: PlatformAdapter["db"],
  notebookId: string,
): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const code = generateJoinCode(8);
    try {
      await db
        .update(notebooks)
        .set({ joinCode: code, updatedAt: new Date() })
        .where(eq(notebooks.id, notebookId));
      return code;
    } catch {
      // Retry on rare collision
    }
  }
  throw new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: "Không thể tạo mã lớp duy nhất. Vui lòng thử lại.",
  });
}

/**
 * Helper dùng chung để tạo 1 tài khoản sinh viên (Better Auth credential)
 * và tùy chọn ghi danh luôn vào lớp học của giáo viên.
 */
async function provisionStudentAccount(
  adapter: PlatformAdapter,
  params: {
    teacherId: string;
    name: string;
    email: string;
    password: string;
    notebookId?: string;
  },
): Promise<{
  id: string;
  name: string;
  email: string;
  enrolled: boolean;
}> {
  const email = params.email.trim().toLowerCase();
  const name = params.name.trim();
  const [existing] = await adapter.db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);

  if (existing) {
    throw new TRPCError({
      code: "CONFLICT",
      message: `Email ${email} đã tồn tại trên hệ thống.`,
    });
  }

  const studentId = crypto.randomUUID();
  const hashedPassword = await hashPassword(params.password);
  const now = new Date();

  await adapter.db.insert(user).values({
    id: studentId,
    name,
    email,
    emailVerified: false,
    role: "student",
    createdByTeacherId: params.teacherId,
    mustChangePassword: true,
    createdAt: now,
    updatedAt: now,
  });

  await adapter.db.insert(account).values({
    id: crypto.randomUUID(),
    accountId: studentId,
    providerId: "credential",
    userId: studentId,
    password: hashedPassword,
    createdAt: now,
    updatedAt: now,
  });

  // Sinh viên dùng SYSTEM_AI_KEY mặc định nên đánh dấu onboarded sẵn.
  await adapter.db
    .insert(userAiConfig)
    .values({ userId: studentId, onboardedAt: now })
    .onConflictDoNothing();

  let enrolled = false;
  if (params.notebookId) {
    await adapter.db
      .insert(classEnrollments)
      .values({
        notebookId: params.notebookId,
        studentId,
        status: "active",
        joinedVia: "teacher_created",
      })
      .onConflictDoUpdate({
        target: [classEnrollments.notebookId, classEnrollments.studentId],
        set: { status: "active", joinedVia: "teacher_created", joinedAt: now },
      });
    enrolled = true;
  }

  return { id: studentId, name, email, enrolled };
}

/** Kiểm tra giáo viên có quyền quản lý tài khoản sinh viên này hay không. */
async function assertTeacherCanManageStudent(
  adapter: PlatformAdapter,
  teacherId: string,
  studentId: string,
) {
  const [student] = await adapter.db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdByTeacherId: user.createdByTeacherId,
    })
    .from(user)
    .where(and(eq(user.id, studentId), eq(user.role, "student")))
    .limit(1);

  if (!student) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Không tìm thấy tài khoản sinh viên.",
    });
  }

  if (student.createdByTeacherId === teacherId) return student;

  // Hoặc sinh viên đang ghi danh trong ít nhất 1 lớp do giáo viên này sở hữu
  const [inClass] = await adapter.db
    .select({ id: classEnrollments.id })
    .from(classEnrollments)
    .innerJoin(notebooks, eq(notebooks.id, classEnrollments.notebookId))
    .where(
      and(
        eq(classEnrollments.studentId, studentId),
        eq(classEnrollments.status, "active"),
        eq(notebooks.userId, teacherId),
      ),
    )
    .limit(1);

  if (!inClass) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Bạn không có quyền quản lý tài khoản sinh viên này.",
    });
  }
  return student;
}

export const classroomRouter = router({
  /* ---------------------------------------------------------------- */
  /*  Teacher Dashboard & Student Account Management                  */
  /* ---------------------------------------------------------------- */

  teacherDashboardStats: teacherProcedure.query(async ({ ctx }) => {
    const teacherClasses = await ctx.adapter.db
      .select()
      .from(notebooks)
      .where(eq(notebooks.userId, ctx.user.id))
      .orderBy(desc(notebooks.updatedAt));

    const classIds = teacherClasses.map((c) => c.id);
    if (classIds.length === 0) {
      return {
        stats: {
          classCount: 0,
          studentCount: 0,
          examCount: 0,
          attemptCount: 0,
        },
        perClass: {} as Record<
          string,
          { studentCount: number; sourceCount: number; examCount: number }
        >,
      };
    }

    const [enrollRows, sourceRows, examRows, attemptRows] = await Promise.all([
      ctx.adapter.db
        .select({
          notebookId: classEnrollments.notebookId,
          studentId: classEnrollments.studentId,
        })
        .from(classEnrollments)
        .where(
          and(
            inArray(classEnrollments.notebookId, classIds),
            eq(classEnrollments.status, "active"),
          ),
        ),
      ctx.adapter.db
        .select({ notebookId: sources.notebookId })
        .from(sources)
        .where(inArray(sources.notebookId, classIds)),
      ctx.adapter.db
        .select({ notebookId: exams.notebookId })
        .from(exams)
        .where(inArray(exams.notebookId, classIds)),
      ctx.adapter.db
        .select({ id: examAttempts.id })
        .from(examAttempts)
        .where(inArray(examAttempts.notebookId, classIds)),
    ]);

    const perClass: Record<
      string,
      { studentCount: number; sourceCount: number; examCount: number }
    > = {};
    for (const id of classIds) {
      perClass[id] = { studentCount: 0, sourceCount: 0, examCount: 0 };
    }
    const uniqueStudents = new Set<string>();
    for (const r of enrollRows) {
      uniqueStudents.add(r.studentId);
      if (perClass[r.notebookId]) perClass[r.notebookId]!.studentCount++;
    }
    for (const r of sourceRows) {
      if (perClass[r.notebookId]) perClass[r.notebookId]!.sourceCount++;
    }
    for (const r of examRows) {
      if (perClass[r.notebookId]) perClass[r.notebookId]!.examCount++;
    }

    return {
      stats: {
        classCount: teacherClasses.length,
        studentCount: uniqueStudents.size,
        examCount: examRows.length,
        attemptCount: attemptRows.length,
      },
      perClass,
    };
  }),

  createStudentAccount: teacherProcedure
    .input(
      z.object({
        name: z.string().min(1).max(120),
        email: z.string().email(),
        password: z.string().min(6).max(128),
        notebookId: z.string().uuid().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.notebookId) {
        await assertTeacherOwnsNotebook(
          ctx.adapter,
          input.notebookId,
          ctx.user.id,
        );
      }
      return provisionStudentAccount(ctx.adapter, {
        teacherId: ctx.user.id,
        name: input.name,
        email: input.email,
        password: input.password,
        notebookId: input.notebookId,
      });
    }),

  createStudentsBatch: teacherProcedure
    .input(
      z.object({
        notebookId: z.string().uuid().optional(),
        students: z
          .array(
            z.object({
              name: z.string().min(1).max(120),
              email: z.string().email(),
              password: z.string().min(6).max(128),
            }),
          )
          .min(1)
          .max(100),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.notebookId) {
        await assertTeacherOwnsNotebook(
          ctx.adapter,
          input.notebookId,
          ctx.user.id,
        );
      }

      const created: Array<{ id: string; name: string; email: string }> = [];
      const skipped: Array<{ email: string; reason: string }> = [];

      for (const item of input.students) {
        try {
          const row = await provisionStudentAccount(ctx.adapter, {
            teacherId: ctx.user.id,
            name: item.name,
            email: item.email,
            password: item.password,
            notebookId: input.notebookId,
          });
          created.push({ id: row.id, name: row.name, email: row.email });
        } catch (err) {
          skipped.push({
            email: item.email,
            reason:
              err instanceof Error ? err.message : "Không thể tạo tài khoản",
          });
        }
      }

      return { created, skipped };
    }),

  listMyStudents: teacherProcedure.query(async ({ ctx }) => {
    const teacherClasses = await ctx.adapter.db
      .select({ id: notebooks.id, title: notebooks.title })
      .from(notebooks)
      .where(eq(notebooks.userId, ctx.user.id));

    const classIds = teacherClasses.map((c) => c.id);
    const classTitleMap = new Map(teacherClasses.map((c) => [c.id, c.title]));

    const enrolledRows =
      classIds.length > 0
        ? await ctx.adapter.db
            .select({
              studentId: classEnrollments.studentId,
              notebookId: classEnrollments.notebookId,
              joinedAt: classEnrollments.joinedAt,
            })
            .from(classEnrollments)
            .where(
              and(
                inArray(classEnrollments.notebookId, classIds),
                eq(classEnrollments.status, "active"),
              ),
            )
        : [];

    const enrolledStudentIds = [
      ...new Set(enrolledRows.map((r) => r.studentId)),
    ];

    const studentRows = await ctx.adapter.db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        mustChangePassword: user.mustChangePassword,
        createdAt: user.createdAt,
        createdByTeacherId: user.createdByTeacherId,
      })
      .from(user)
      .where(
        and(
          eq(user.role, "student"),
          enrolledStudentIds.length > 0
            ? or(
                eq(user.createdByTeacherId, ctx.user.id),
                inArray(user.id, enrolledStudentIds),
              )
            : eq(user.createdByTeacherId, ctx.user.id),
        ),
      )
      .orderBy(desc(user.createdAt));

    const enrollmentsByStudent = new Map<
      string,
      Array<{ notebookId: string; title: string; joinedAt: Date }>
    >();
    for (const r of enrolledRows) {
      const list = enrollmentsByStudent.get(r.studentId) ?? [];
      list.push({
        notebookId: r.notebookId,
        title: classTitleMap.get(r.notebookId) ?? "Lớp học",
        joinedAt: r.joinedAt,
      });
      enrollmentsByStudent.set(r.studentId, list);
    }

    return studentRows.map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email,
      mustChangePassword: s.mustChangePassword,
      canResetPassword: s.createdByTeacherId === ctx.user.id,
      createdAt: s.createdAt,
      classes: enrollmentsByStudent.get(s.id) ?? [],
    }));
  }),

  resetStudentPassword: teacherProcedure
    .input(
      z.object({
        studentId: z.string().min(1),
        newPassword: z.string().min(6).max(128),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const student = await assertTeacherCanManageStudent(
        ctx.adapter,
        ctx.user.id,
        input.studentId,
      );
      if (student.createdByTeacherId !== ctx.user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Chỉ giáo viên tạo tài khoản mới có thể đặt lại mật khẩu.",
        });
      }
      const hashedPassword = await hashPassword(input.newPassword);
      const now = new Date();

      const runUpdate = async (tx: typeof ctx.adapter.db) => {
        const updated = await tx
          .update(account)
          .set({ password: hashedPassword, updatedAt: now })
          .where(
            and(
              eq(account.userId, input.studentId),
              eq(account.providerId, "credential"),
            ),
          )
          .returning({ id: account.id });

        if (updated.length === 0) {
          await tx.insert(account).values({
            id: crypto.randomUUID(),
            accountId: input.studentId,
            providerId: "credential",
            userId: input.studentId,
            password: hashedPassword,
            createdAt: now,
            updatedAt: now,
          });
        }

        await tx
          .update(user)
          .set({ mustChangePassword: true, updatedAt: now })
          .where(eq(user.id, input.studentId));
        await tx.delete(session).where(eq(session.userId, input.studentId));
      };

      if (typeof ctx.adapter.db.transaction === "function") {
        await ctx.adapter.db.transaction(runUpdate);
      } else {
        await runUpdate(ctx.adapter.db);
      }

      return { ok: true };
    }),

  /* ---------------------------------------------------------------- */
  /*  Teacher Class Sharing, Roster & Gradebook                       */
  /* ---------------------------------------------------------------- */

  getClassSharing: teacherProcedure
    .input(z.object({ notebookId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const nb = await assertTeacherOwnsNotebook(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      const joinCode =
        nb.joinCode ?? (await assignUniqueJoinCode(ctx.adapter.db, nb.id));
      return {
        notebookId: nb.id,
        title: nb.title,
        joinCode,
        isEnrollmentOpen: nb.isEnrollmentOpen,
        allowStudentAiChat: nb.allowStudentAiChat,
      };
    }),

  regenerateJoinCode: teacherProcedure
    .input(z.object({ notebookId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await assertTeacherOwnsNotebook(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      const joinCode = await assignUniqueJoinCode(
        ctx.adapter.db,
        input.notebookId,
      );
      return { joinCode };
    }),

  updateClassSettings: teacherProcedure
    .input(
      z.object({
        notebookId: z.string().uuid(),
        isEnrollmentOpen: z.boolean().optional(),
        allowStudentAiChat: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertTeacherOwnsNotebook(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      const updates: Partial<typeof notebooks.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (input.isEnrollmentOpen !== undefined) {
        updates.isEnrollmentOpen = input.isEnrollmentOpen;
      }
      if (input.allowStudentAiChat !== undefined) {
        updates.allowStudentAiChat = input.allowStudentAiChat;
      }
      const [row] = await ctx.adapter.db
        .update(notebooks)
        .set(updates)
        .where(eq(notebooks.id, input.notebookId))
        .returning({
          id: notebooks.id,
          isEnrollmentOpen: notebooks.isEnrollmentOpen,
          allowStudentAiChat: notebooks.allowStudentAiChat,
        });
      return row;
    }),

  listClassMembers: teacherProcedure
    .input(z.object({ notebookId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      await assertTeacherOwnsNotebook(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      const members = await ctx.adapter.db
        .select({
          enrollmentId: classEnrollments.id,
          studentId: user.id,
          name: user.name,
          email: user.email,
          createdByTeacherId: user.createdByTeacherId,
          joinedVia: classEnrollments.joinedVia,
          joinedAt: classEnrollments.joinedAt,
        })
        .from(classEnrollments)
        .innerJoin(user, eq(user.id, classEnrollments.studentId))
        .where(
          and(
            eq(classEnrollments.notebookId, input.notebookId),
            eq(classEnrollments.status, "active"),
          ),
        )
        .orderBy(desc(classEnrollments.joinedAt));

      const attempts = await ctx.adapter.db
        .select({
          userId: examAttempts.userId,
          percent: examAttempts.percent,
        })
        .from(examAttempts)
        .where(eq(examAttempts.notebookId, input.notebookId));

      const statsByUser = new Map<
        string,
        { count: number; totalPercent: number }
      >();
      for (const a of attempts) {
        const cur = statsByUser.get(a.userId) ?? { count: 0, totalPercent: 0 };
        cur.count++;
        cur.totalPercent += a.percent;
        statsByUser.set(a.userId, cur);
      }

      return members.map(({ createdByTeacherId, ...m }) => {
        const s = statsByUser.get(m.studentId);
        return {
          ...m,
          canResetPassword: createdByTeacherId === ctx.user.id,
          attemptCount: s?.count ?? 0,
          avgPercent:
            s && s.count > 0 ? Math.round(s.totalPercent / s.count) : null,
        };
      });
    }),

  enrollStudentById: teacherProcedure
    .input(
      z.object({
        notebookId: z.string().uuid(),
        studentId: z.string().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertTeacherOwnsNotebook(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      await assertTeacherCanManageStudent(
        ctx.adapter,
        ctx.user.id,
        input.studentId,
      );

      await ctx.adapter.db
        .insert(classEnrollments)
        .values({
          notebookId: input.notebookId,
          studentId: input.studentId,
          status: "active",
          joinedVia: "teacher_created",
        })
        .onConflictDoUpdate({
          target: [classEnrollments.notebookId, classEnrollments.studentId],
          set: {
            status: "active",
            joinedVia: "teacher_created",
            joinedAt: new Date(),
          },
        });
      return { ok: true };
    }),

  removeClassMember: teacherProcedure
    .input(
      z.object({
        notebookId: z.string().uuid(),
        studentId: z.string().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertTeacherOwnsNotebook(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      await ctx.adapter.db
        .update(classEnrollments)
        .set({ status: "removed" })
        .where(
          and(
            eq(classEnrollments.notebookId, input.notebookId),
            eq(classEnrollments.studentId, input.studentId),
          ),
        );
      return { ok: true };
    }),

  classGradebook: teacherProcedure
    .input(z.object({ notebookId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      await assertTeacherOwnsNotebook(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );

      const [classExams, members, attempts] = await Promise.all([
        ctx.adapter.db
          .select({
            id: exams.id,
            title: exams.title,
            durationMinutes: exams.durationMinutes,
            isPublished: exams.isPublished,
            createdAt: exams.createdAt,
          })
          .from(exams)
          .where(eq(exams.notebookId, input.notebookId))
          .orderBy(desc(exams.createdAt)),
        ctx.adapter.db
          .select({
            studentId: user.id,
            name: user.name,
            email: user.email,
            joinedAt: classEnrollments.joinedAt,
          })
          .from(classEnrollments)
          .innerJoin(user, eq(user.id, classEnrollments.studentId))
          .where(
            and(
              eq(classEnrollments.notebookId, input.notebookId),
              eq(classEnrollments.status, "active"),
            ),
          )
          .orderBy(user.name),
        ctx.adapter.db
          .select()
          .from(examAttempts)
          .where(eq(examAttempts.notebookId, input.notebookId))
          .orderBy(desc(examAttempts.completedAt)),
      ]);

      return {
        exams: classExams,
        students: members,
        attempts: attempts.map((a) => ({
          id: a.id,
          examId: a.examId,
          userId: a.userId,
          score: a.score,
          maxScore: a.maxScore,
          percent: a.percent,
          completedAt: a.completedAt,
          gradingDetails: a.gradingDetails as Array<Record<string, unknown>>,
        })),
      };
    }),

  /* ---------------------------------------------------------------- */
  /*  Student Enrollment & Dashboard                                  */
  /* ---------------------------------------------------------------- */

  previewByCode: protectedProcedure
    .input(z.object({ code: z.string().trim().min(4).max(16) }))
    .query(async ({ ctx, input }) => {
      const normalized = input.code.trim().toUpperCase();
      const [row] = await ctx.adapter.db
        .select({
          id: notebooks.id,
          title: notebooks.title,
          description: notebooks.description,
          isEnrollmentOpen: notebooks.isEnrollmentOpen,
          teacherId: notebooks.userId,
          teacherName: user.name,
        })
        .from(notebooks)
        .innerJoin(user, eq(user.id, notebooks.userId))
        .where(eq(notebooks.joinCode, normalized))
        .limit(1);

      if (!row) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Mã lớp học không tồn tại hoặc đã thay đổi.",
        });
      }

      const [existing] = await ctx.adapter.db
        .select({ status: classEnrollments.status })
        .from(classEnrollments)
        .where(
          and(
            eq(classEnrollments.notebookId, row.id),
            eq(classEnrollments.studentId, ctx.user.id),
          ),
        )
        .limit(1);

      return {
        id: row.id,
        title: row.title,
        description: row.description,
        teacherName: row.teacherName,
        isEnrollmentOpen: row.isEnrollmentOpen,
        alreadyEnrolled: existing?.status === "active",
        isOwnClass: row.teacherId === ctx.user.id,
      };
    }),

  joinByCode: studentProcedure
    .input(
      z.object({
        code: z.string().trim().min(4).max(16),
        via: z.enum(["code", "invite_link"]).default("code"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const normalized = input.code.trim().toUpperCase();
      const [nb] = await ctx.adapter.db
        .select({
          id: notebooks.id,
          title: notebooks.title,
          isEnrollmentOpen: notebooks.isEnrollmentOpen,
        })
        .from(notebooks)
        .where(eq(notebooks.joinCode, normalized))
        .limit(1);

      if (!nb) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Không tìm thấy lớp học với mã này.",
        });
      }
      if (!nb.isEnrollmentOpen) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Giáo viên đã tạm khóa nhận sinh viên mới cho lớp này.",
        });
      }

      await ctx.adapter.db
        .insert(classEnrollments)
        .values({
          notebookId: nb.id,
          studentId: ctx.user.id,
          status: "active",
          joinedVia: input.via,
        })
        .onConflictDoUpdate({
          target: [classEnrollments.notebookId, classEnrollments.studentId],
          set: {
            status: "active",
            joinedVia: input.via,
            joinedAt: new Date(),
          },
        });

      return { notebookId: nb.id, title: nb.title };
    }),

  leaveClass: studentProcedure
    .input(z.object({ notebookId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.adapter.db
        .update(classEnrollments)
        .set({ status: "removed" })
        .where(
          and(
            eq(classEnrollments.notebookId, input.notebookId),
            eq(classEnrollments.studentId, ctx.user.id),
          ),
        );
      return { ok: true };
    }),

  listEnrolledClasses: studentProcedure.query(async ({ ctx }) => {
    const enrolled = await ctx.adapter.db
      .select({
        notebookId: notebooks.id,
        title: notebooks.title,
        description: notebooks.description,
        allowStudentAiChat: notebooks.allowStudentAiChat,
        teacherName: user.name,
        joinedAt: classEnrollments.joinedAt,
      })
      .from(classEnrollments)
      .innerJoin(notebooks, eq(notebooks.id, classEnrollments.notebookId))
      .innerJoin(user, eq(user.id, notebooks.userId))
      .where(
        and(
          eq(classEnrollments.studentId, ctx.user.id),
          eq(classEnrollments.status, "active"),
        ),
      )
      .orderBy(desc(classEnrollments.joinedAt));

    const classIds = enrolled.map((c) => c.notebookId);
    if (classIds.length === 0) return [];

    const [srcRows, studioRows, examRows] = await Promise.all([
      ctx.adapter.db
        .select({ notebookId: sources.notebookId })
        .from(sources)
        .where(
          and(
            inArray(sources.notebookId, classIds),
            eq(sources.isPublished, true),
            eq(sources.status, "ready"),
          ),
        ),
      ctx.adapter.db
        .select({ notebookId: studioOutputs.notebookId })
        .from(studioOutputs)
        .where(
          and(
            inArray(studioOutputs.notebookId, classIds),
            eq(studioOutputs.isPublished, true),
            eq(studioOutputs.status, "ready"),
          ),
        ),
      ctx.adapter.db
        .select({ notebookId: exams.notebookId })
        .from(exams)
        .where(
          and(inArray(exams.notebookId, classIds), eq(exams.isPublished, true)),
        ),
    ]);

    const counts = new Map<
      string,
      { sources: number; studios: number; exams: number }
    >();
    for (const id of classIds) {
      counts.set(id, { sources: 0, studios: 0, exams: 0 });
    }
    for (const r of srcRows) counts.get(r.notebookId)!.sources++;
    for (const r of studioRows) counts.get(r.notebookId)!.studios++;
    for (const r of examRows) counts.get(r.notebookId)!.exams++;

    return enrolled.map((c) => ({
      ...c,
      ...(counts.get(c.notebookId) ?? { sources: 0, studios: 0, exams: 0 }),
    }));
  }),

  studentDashboardSummary: studentProcedure.query(async ({ ctx }) => {
    const enrolled = await ctx.adapter.db
      .select({
        notebookId: notebooks.id,
        title: notebooks.title,
        description: notebooks.description,
        teacherName: user.name,
        joinedAt: classEnrollments.joinedAt,
      })
      .from(classEnrollments)
      .innerJoin(notebooks, eq(notebooks.id, classEnrollments.notebookId))
      .innerJoin(user, eq(user.id, notebooks.userId))
      .where(
        and(
          eq(classEnrollments.studentId, ctx.user.id),
          eq(classEnrollments.status, "active"),
        ),
      )
      .orderBy(desc(classEnrollments.joinedAt));

    const classIds = enrolled.map((c) => c.notebookId);
    if (classIds.length === 0) {
      return {
        stats: { classCount: 0, pendingExamCount: 0, avgPercent: null },
        pendingExams: [],
        recentAttempts: [],
      };
    }

    const [publishedExams, myAttempts] = await Promise.all([
      ctx.adapter.db
        .select({
          id: exams.id,
          notebookId: exams.notebookId,
          title: exams.title,
          durationMinutes: exams.durationMinutes,
          maxAttempts: exams.maxAttempts,
          dueAt: exams.dueAt,
          questionIds: exams.questionIds,
          createdAt: exams.createdAt,
        })
        .from(exams)
        .where(
          and(inArray(exams.notebookId, classIds), eq(exams.isPublished, true)),
        )
        .orderBy(desc(exams.createdAt)),
      ctx.adapter.db
        .select({
          id: examAttempts.id,
          examId: examAttempts.examId,
          notebookId: examAttempts.notebookId,
          score: examAttempts.score,
          maxScore: examAttempts.maxScore,
          percent: examAttempts.percent,
          completedAt: examAttempts.completedAt,
        })
        .from(examAttempts)
        .where(
          and(
            eq(examAttempts.userId, ctx.user.id),
            inArray(examAttempts.notebookId, classIds),
          ),
        )
        .orderBy(desc(examAttempts.completedAt)),
    ]);

    const classTitleMap = new Map(enrolled.map((c) => [c.notebookId, c.title]));
    const examTitleMap = new Map(publishedExams.map((e) => [e.id, e.title]));
    const attemptCountByExam = new Map<string, number>();
    for (const a of myAttempts) {
      attemptCountByExam.set(
        a.examId,
        (attemptCountByExam.get(a.examId) ?? 0) + 1,
      );
    }

    const pendingExams = publishedExams
      .filter((e) => {
        if (e.dueAt && new Date(e.dueAt).getTime() < Date.now()) return false;
        const used = attemptCountByExam.get(e.id) ?? 0;
        if (e.maxAttempts != null && used >= e.maxAttempts) return false;
        return used === 0;
      })
      .map((e) => ({
        id: e.id,
        notebookId: e.notebookId,
        classTitle: classTitleMap.get(e.notebookId) ?? "Lớp học",
        title: e.title,
        durationMinutes: e.durationMinutes,
        questionCount: Array.isArray(e.questionIds) ? e.questionIds.length : 0,
        dueAt: e.dueAt,
      }));

    const avgPercent =
      myAttempts.length > 0
        ? Math.round(
            myAttempts.reduce((sum, a) => sum + a.percent, 0) /
              myAttempts.length,
          )
        : null;

    return {
      stats: {
        classCount: enrolled.length,
        pendingExamCount: pendingExams.length,
        avgPercent,
      },
      pendingExams: pendingExams.slice(0, 6),
      recentAttempts: myAttempts.slice(0, 8).map((a) => ({
        ...a,
        classTitle: classTitleMap.get(a.notebookId) ?? "Lớp học",
        examTitle: examTitleMap.get(a.examId) ?? "Bài kiểm tra",
      })),
    };
  }),

  getClassOverview: protectedProcedure
    .input(z.object({ notebookId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { notebook, accessRole } = await assertClassAccess(
        ctx.adapter,
        input.notebookId,
        ctx.user.id,
      );
      const [teacher] = await ctx.adapter.db
        .select({ name: user.name, email: user.email })
        .from(user)
        .where(eq(user.id, notebook.userId))
        .limit(1);

      return {
        id: notebook.id,
        title: notebook.title,
        description: notebook.description,
        allowStudentAiChat: notebook.allowStudentAiChat,
        isEnrollmentOpen: notebook.isEnrollmentOpen,
        joinCode: accessRole === "teacher" ? notebook.joinCode : null,
        teacherName: teacher?.name ?? "Giảng viên",
        accessRole,
      };
    }),

  clearMustChangePassword: protectedProcedure.mutation(async ({ ctx }) => {
    await ctx.adapter.db
      .update(user)
      .set({ mustChangePassword: false, updatedAt: new Date() })
      .where(eq(user.id, ctx.user.id));
    return { ok: true };
  }),
});
