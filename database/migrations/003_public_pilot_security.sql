-- Public-pilot security hardening.
-- Apply after 001_initial_schema.sql and 002_pgvector_rag.sql.
-- Take a database backup before applying this migration.

BEGIN;

ALTER TABLE public.lectures
    ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.lectures
    ADD COLUMN IF NOT EXISTS document_path TEXT;
ALTER TABLE public.lectures
    ADD COLUMN IF NOT EXISTS video_path TEXT;
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS email TEXT;
UPDATE public.profiles profile
SET email = auth_user.email
FROM auth.users auth_user
WHERE profile.id = auth_user.id
  AND profile.email IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_email_lower
    ON public.profiles (LOWER(email))
    WHERE email IS NOT NULL;

ALTER TABLE public.video_jobs
    ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'vi';
ALTER TABLE public.video_jobs
    ADD COLUMN IF NOT EXISTS voice TEXT;
ALTER TABLE public.video_jobs
    ADD COLUMN IF NOT EXISTS add_subtitles BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.video_jobs
    ADD COLUMN IF NOT EXISTS watermark_text TEXT NOT NULL DEFAULT 'AI Class Room';
ALTER TABLE public.video_jobs
    ADD COLUMN IF NOT EXISTS attempt_count INT NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_student_answers_session_question
    ON public.student_answers(session_id, question_id);

CREATE TABLE IF NOT EXISTS public.lecture_enrollments (
    lecture_id UUID NOT NULL REFERENCES public.lectures(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (lecture_id, student_id)
);

ALTER TABLE public.lecture_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;

-- New accounts are always students. Teacher/admin promotion is an explicit
-- administrative operation and must never be controlled by signup metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, role, email)
    VALUES (
        NEW.id,
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), 'User'),
        'student',
        NEW.email
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Remove the prototype-wide read policies.
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Everyone can view lectures" ON public.lectures;
DROP POLICY IF EXISTS "Everyone can view questions" ON public.questions;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, avatar_url) ON public.profiles TO authenticated;

-- The browser uses Supabase only for Auth and its own profile. All course data
-- goes through the role-aware FastAPI service.
REVOKE ALL ON public.lectures FROM anon, authenticated;
REVOKE ALL ON public.lecture_enrollments FROM anon, authenticated;
REVOKE ALL ON public.quizzes FROM anon, authenticated;
REVOKE ALL ON public.quiz_sessions FROM anon, authenticated;
REVOKE ALL ON public.video_progress FROM anon, authenticated;
REVOKE ALL ON public.chat_messages FROM anon, authenticated;

DROP POLICY IF EXISTS "Users can view accessible lectures" ON public.lectures;
CREATE POLICY "Users can view accessible lectures"
    ON public.lectures FOR SELECT
    USING (
        auth.uid() = teacher_id
        OR (
            is_published
            AND EXISTS (
                SELECT 1
                FROM public.lecture_enrollments enrollment
                WHERE enrollment.lecture_id = lectures.id
                  AND enrollment.student_id = auth.uid()
            )
        )
    );

DROP POLICY IF EXISTS "Students view own enrollments" ON public.lecture_enrollments;
CREATE POLICY "Students view own enrollments"
    ON public.lecture_enrollments FOR SELECT
    USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Teachers manage lecture enrollments" ON public.lecture_enrollments;
CREATE POLICY "Teachers manage lecture enrollments"
    ON public.lecture_enrollments FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.lectures
            WHERE lectures.id = lecture_enrollments.lecture_id
              AND lectures.teacher_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.lectures
            WHERE lectures.id = lecture_enrollments.lecture_id
              AND lectures.teacher_id = auth.uid()
        )
    );

-- Questions and answer keys are served by the API with role-aware projections.
-- Direct PostgREST access is disabled to avoid column-level answer leakage.
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.questions FROM anon, authenticated;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.quiz_questions FROM anon, authenticated;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.student_answers FROM anon, authenticated;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.document_chunks FROM anon, authenticated;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.video_jobs FROM anon, authenticated;

DROP POLICY IF EXISTS "Users view accessible quizzes" ON public.quizzes;
CREATE POLICY "Users view accessible quizzes"
    ON public.quizzes FOR SELECT
    USING (
        EXISTS (
            SELECT 1
            FROM public.lectures
            WHERE lectures.id = quizzes.lecture_id
              AND (
                  lectures.teacher_id = auth.uid()
                  OR (
                      lectures.is_published
                      AND quizzes.is_published
                      AND EXISTS (
                          SELECT 1
                          FROM public.lecture_enrollments enrollment
                          WHERE enrollment.lecture_id = lectures.id
                            AND enrollment.student_id = auth.uid()
                      )
                  )
              )
        )
    );

-- Pilot documents/videos are private. The API creates signed URLs when access
-- has been checked. Existing public URLs must be considered compromised.
UPDATE storage.buckets
SET public = FALSE
WHERE id IN ('documents', 'videos', 'avatars');

COMMIT;
