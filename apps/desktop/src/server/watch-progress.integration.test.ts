import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import type { PlatformAdapter } from "../../../../packages/server/src/adapter";
import { appRouter } from "../../../../packages/server/src/trpc/router";

test("persisted watch coverage survives new callers and merges overlapping concurrent writes", async () => {
  const pg = new PGlite();
  const nb = "11111111-1111-4111-8111-111111111111";
  const video = "22222222-2222-4222-8222-222222222222";
  const privateVideo = "33333333-3333-4333-8333-333333333333";
  try {
    await pg.exec(`
      CREATE TABLE "user" (id text PRIMARY KEY, name text);
      CREATE TABLE notebooks (id uuid PRIMARY KEY, user_id text, title text,
        description text, join_code text, is_enrollment_open boolean, allow_student_ai_chat boolean,
        created_at timestamp DEFAULT now(), updated_at timestamp DEFAULT now());
      CREATE TABLE class_enrollments (id uuid DEFAULT gen_random_uuid(), notebook_id uuid, student_id text, status text);
      CREATE TABLE studio_outputs (id uuid PRIMARY KEY, notebook_id uuid, title text, kind text, content jsonb, status text, is_published boolean);
      INSERT INTO "user" VALUES ('teacher','Teacher'),('other','Other'),('student','Student'),('second','Second');
      INSERT INTO notebooks (id,user_id,title,allow_student_ai_chat) VALUES ('${nb}','teacher','QA',false);
      INSERT INTO class_enrollments (notebook_id,student_id,status)
        VALUES ('${nb}','student','active'), ('${nb}','second','active');
      INSERT INTO studio_outputs VALUES
        ('${video}','${nb}','Video','video-lecture','{"totalDurationSeconds":10}','ready',true),
        ('${privateVideo}','${nb}','Draft','video-lecture','{"totalDurationSeconds":10}','ready',false);
      ALTER TABLE studio_outputs ADD COLUMN asset_url text, ADD COLUMN progress jsonb, ADD COLUMN created_at timestamp DEFAULT now();
    `);
    await pg.exec(
      await readFile(
        new URL(
          "../../../web/migrations/20261116_video_watch_progress.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const adapter = { db: drizzle(pg) } as unknown as PlatformAdapter;
    const caller = (id: string, role = "student") =>
      appRouter.createCaller({
        adapter,
        session: { id: "qa", userId: id },
        user: { id, role },
      }).studio;
    const student = caller("student");
    await student.saveVideoProgress({
      id: video,
      positionMs: 9900,
      watched: [],
    });
    const status = (await student.myVideoProgress({ notebookId: nb }))[0];
    assert.equal(status?.watchedSeconds, 0);
    await Promise.all([
      student.saveVideoProgress({
        id: video,
        positionMs: 5000,
        watched: [0, 1, 2, 3, 4],
      }),
      student.saveVideoProgress({
        id: video,
        positionMs: 9000,
        watched: [3, 4, 5, 6, 7, 8],
      }),
    ]);
    const saved = (
      await caller("student").myVideoProgress({ notebookId: nb })
    )[0];
    assert.equal(saved?.watchedSeconds, 9);
    assert.equal(saved?.percent, 90);
    assert.ok(saved?.positionMs === 5000 || saved?.positionMs === 9000);
    assert.deepEqual(
      await caller("second").myVideoProgress({ notebookId: nb }),
      [],
    );
    await assert.rejects(
      student.saveVideoProgress({
        id: privateVideo,
        positionMs: 1000,
        watched: [0],
      }),
      { code: "NOT_FOUND" },
    );
    await assert.rejects(caller("other").myVideoProgress({ notebookId: nb }), {
      code: "NOT_FOUND",
    });
    await assert.rejects(
      caller("other", "teacher").classVideoProgress({ notebookId: nb }),
      { code: "NOT_FOUND" },
    );
    await assert.rejects(
      student.askVideo({
        id: video,
        question: "What is in the video?",
        language: "en",
      }),
      { code: "FORBIDDEN" },
    );
    const report = await caller("teacher", "teacher").classVideoProgress({
      notebookId: nb,
    });
    assert.equal(report[0]?.studentName, "Student");
    assert.equal(report[0]?.percent, 90);
  } finally {
    await pg.close();
  }
});
