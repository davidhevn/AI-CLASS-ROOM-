import { sql } from "drizzle-orm";
import type { Database } from "./index";

/**
 * Tạo bảng ngân hàng câu hỏi + đề thi (AI Class Room — P1).
 * Idempotent (`IF NOT EXISTS`) nên có thể chạy lại an toàn qua
 * `/api/admin/migrate?step=question-bank`.
 */
export async function createQuestionBankTables(db: Database) {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS question_items (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      notebook_id uuid NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
      user_id text NOT NULL,
      type text NOT NULL,
      question text NOT NULL,
      options jsonb,
      answer_index integer,
      model_answer text,
      rubric text,
      bloom_level text NOT NULL,
      difficulty text NOT NULL DEFAULT 'medium',
      explanation text,
      source_chunk_id uuid,
      source_excerpt text,
      embedding jsonb,
      review_status text NOT NULL DEFAULT 'pending',
      reviewed_bloom text,
      review_note text,
      used_count integer NOT NULL DEFAULT 0,
      created_at timestamp NOT NULL DEFAULT now(),
      updated_at timestamp NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS question_items_notebook_idx
    ON question_items (notebook_id)
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS exams (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      notebook_id uuid NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
      user_id text NOT NULL,
      title text NOT NULL,
      duration_minutes integer NOT NULL DEFAULT 15,
      matrix jsonb NOT NULL,
      question_ids jsonb NOT NULL,
      created_at timestamp NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS exams_notebook_idx ON exams (notebook_id)
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS exam_attempts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      notebook_id uuid NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
      user_id text NOT NULL,
      answers jsonb NOT NULL,
      score integer NOT NULL DEFAULT 0,
      max_score integer NOT NULL DEFAULT 100,
      percent integer NOT NULL DEFAULT 0,
      grading_details jsonb NOT NULL,
      completed_at timestamp NOT NULL DEFAULT now()
    )
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS exam_attempts_exam_idx ON exam_attempts (exam_id)
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS exam_attempts_notebook_idx ON exam_attempts (notebook_id)
  `);
}
