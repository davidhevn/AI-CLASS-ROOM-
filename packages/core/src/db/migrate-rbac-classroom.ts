import { randomBytes } from "node:crypto";
import { isNull, sql } from "drizzle-orm";
import type { Database } from "./index";
import { notebooks } from "./schema";

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generateJoinCode(length = 8): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length];
  }
  return out;
}

/**
 * Migration idempotent cho tính năng Phân quyền Giáo viên / Sinh viên
 * và Lớp học nhiều thành viên.
 * An toàn khi chạy nhiều lần qua `/api/admin/migrate?step=rbac-classroom`.
 */
export async function migrateRbacClassroom(db: Database) {
  // 1. User RBAC columns (default 'teacher' cho tài khoản cũ)
  await db.execute(sql`
    ALTER TABLE "user"
      ADD COLUMN IF NOT EXISTS "role" text NOT NULL DEFAULT 'teacher',
      ADD COLUMN IF NOT EXISTS "created_by_teacher_id" text,
      ADD COLUMN IF NOT EXISTS "must_change_password" boolean NOT NULL DEFAULT false
  `);

  // 2. Notebooks classroom sharing columns
  await db.execute(sql`
    ALTER TABLE "notebooks"
      ADD COLUMN IF NOT EXISTS "join_code" text,
      ADD COLUMN IF NOT EXISTS "is_enrollment_open" boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS "allow_student_ai_chat" boolean NOT NULL DEFAULT true
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "notebooks_join_code_unique"
    ON "notebooks" ("join_code")
    WHERE "join_code" IS NOT NULL
  `);

  // 3. Publish flags on sources, studio_outputs, exams
  await db.execute(sql`
    ALTER TABLE "sources"
      ADD COLUMN IF NOT EXISTS "is_published" boolean NOT NULL DEFAULT true
  `);
  await db.execute(sql`
    ALTER TABLE "studio_outputs"
      ADD COLUMN IF NOT EXISTS "is_published" boolean NOT NULL DEFAULT true
  `);
  await db.execute(sql`
    ALTER TABLE "exams"
      ADD COLUMN IF NOT EXISTS "is_published" boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS "max_attempts" integer,
      ADD COLUMN IF NOT EXISTS "show_answers_after_submit" boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS "due_at" timestamp
  `);

  // 4. Per-user messages thread isolation
  await db.execute(sql`
    ALTER TABLE "messages"
      ADD COLUMN IF NOT EXISTS "user_id" text REFERENCES "user"("id") ON DELETE CASCADE
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "messages_notebook_user_idx"
    ON "messages" ("notebook_id", "user_id")
  `);
  await db.execute(sql`
    UPDATE "messages" m
    SET "user_id" = n."user_id"
    FROM "notebooks" n
    WHERE m."notebook_id" = n."id"
      AND m."user_id" IS NULL
  `);

  // 5. Class enrollments table
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "class_enrollments" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "notebook_id" uuid NOT NULL REFERENCES "notebooks"("id") ON DELETE CASCADE,
      "student_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
      "status" text NOT NULL DEFAULT 'active',
      "joined_via" text NOT NULL DEFAULT 'code',
      "joined_at" timestamp NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "class_enrollments_nb_student_uniq"
    ON "class_enrollments" ("notebook_id", "student_id")
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "class_enrollments_student_idx"
    ON "class_enrollments" ("student_id")
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "class_enrollments_notebook_idx"
    ON "class_enrollments" ("notebook_id")
  `);

  // 6. Backfill join_code cho các notebook cũ chưa có mã lớp
  const missingCodes = await db
    .select({ id: notebooks.id })
    .from(notebooks)
    .where(isNull(notebooks.joinCode));
  for (const row of missingCodes) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateJoinCode(8);
      try {
        await db.execute(sql`
          UPDATE "notebooks"
          SET "join_code" = ${code}
          WHERE "id" = ${row.id} AND "join_code" IS NULL
        `);
        break;
      } catch {
        // Retry on rare collision
      }
    }
  }
}
