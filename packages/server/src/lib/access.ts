import {
  classEnrollments,
  notebooks,
  studioOutputs,
} from "@notebooklm/core/db/schema";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import type { PlatformAdapter } from "../adapter";

export type UserRole = "teacher" | "student" | "admin";

export function getUserRole(user: { role?: string | null } | null | undefined): UserRole {
  const raw = user?.role;
  if (raw === "student" || raw === "admin" || raw === "teacher") {
    return raw;
  }
  return "teacher";
}

export function isTeacherRole(role: UserRole): boolean {
  return role === "teacher" || role === "admin";
}

/**
 * Resolve whether `userId` has access to `notebookId` (either as the owning
 * teacher or as an actively enrolled student). Returns `null` when absent.
 */
export async function findClassAccess(
  db: PlatformAdapter["db"],
  notebookId: string,
  userId: string,
): Promise<{
  notebook: typeof notebooks.$inferSelect;
  accessRole: "teacher" | "student";
} | null> {
  const [nb] = await db
    .select()
    .from(notebooks)
    .where(eq(notebooks.id, notebookId))
    .limit(1);
  if (!nb) return null;

  if (nb.userId === userId) {
    return { notebook: nb, accessRole: "teacher" };
  }

  const [enrollment] = await db
    .select({ id: classEnrollments.id })
    .from(classEnrollments)
    .where(
      and(
        eq(classEnrollments.notebookId, notebookId),
        eq(classEnrollments.studentId, userId),
        eq(classEnrollments.status, "active"),
      ),
    )
    .limit(1);

  if (!enrollment) return null;
  return { notebook: nb, accessRole: "student" };
}

/** Strict teacher ownership guard (class owner only). */
export async function assertTeacherOwnsNotebook(
  adapter: PlatformAdapter,
  notebookId: string,
  userId: string,
): Promise<typeof notebooks.$inferSelect> {
  const [nb] = await adapter.db
    .select()
    .from(notebooks)
    .where(and(eq(notebooks.id, notebookId), eq(notebooks.userId, userId)))
    .limit(1);
  if (!nb) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Class not found" });
  }
  return nb;
}

/** Shared class access guard for tRPC procedures (teacher owner OR enrolled student). */
export async function assertClassAccess(
  adapter: PlatformAdapter,
  notebookId: string,
  userId: string,
): Promise<{
  notebook: typeof notebooks.$inferSelect;
  accessRole: "teacher" | "student";
}> {
  const access = await findClassAccess(adapter.db, notebookId, userId);
  if (!access) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Class not found" });
  }
  return access;
}

/**
 * Look up a `studio_outputs` item by `id` and `kind` when requested by either
 * the owning teacher or an actively enrolled student (requiring `isPublished`
 * for students).
 */
export async function findStudioOutputForAccess(
  db: PlatformAdapter["db"],
  outputId: string,
  kind: string,
  userId: string,
) {
  const [output] = await db
    .select({
      id: studioOutputs.id,
      notebookId: studioOutputs.notebookId,
      title: studioOutputs.title,
      content: studioOutputs.content,
      status: studioOutputs.status,
      isPublished: studioOutputs.isPublished,
    })
    .from(studioOutputs)
    .where(and(eq(studioOutputs.id, outputId), eq(studioOutputs.kind, kind)))
    .limit(1);
  if (!output) return null;

  const access = await findClassAccess(db, output.notebookId, userId);
  if (!access) return null;
  if (access.accessRole === "student" && !output.isPublished) {
    return null;
  }
  return output;
}
