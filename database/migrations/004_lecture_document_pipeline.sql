-- Mirror of InsForge migration 20260809034059_lecture-document-pipeline
-- Lecture document pipeline: queued status, summary, progress, error

ALTER TABLE public.lectures
  DROP CONSTRAINT IF EXISTS lectures_embedding_status_check;

ALTER TABLE public.lectures
  ADD CONSTRAINT lectures_embedding_status_check
  CHECK (embedding_status IN ('pending', 'queued', 'processing', 'done', 'failed'));

ALTER TABLE public.lectures
  ADD COLUMN IF NOT EXISTS summary TEXT;

ALTER TABLE public.lectures
  ADD COLUMN IF NOT EXISTS process_error TEXT;

ALTER TABLE public.lectures
  ADD COLUMN IF NOT EXISTS process_progress INT NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'lectures_process_progress_check'
  ) THEN
    ALTER TABLE public.lectures
      ADD CONSTRAINT lectures_process_progress_check
      CHECK (process_progress BETWEEN 0 AND 100);
  END IF;
END $$;
