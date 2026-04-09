-- ================================================
-- AI Class Room - Initial Database Schema
-- Run this in Supabase SQL Editor
-- ================================================

-- Enable pgvector extension for RAG embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================
-- PROFILES (extends Supabase Auth)
-- ============================
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    role TEXT CHECK (role IN ('teacher', 'student', 'admin')) DEFAULT 'student',
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, role)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', 'User'),
        COALESCE(NEW.raw_user_meta_data->>'role', 'student')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================
-- LECTURES
-- ============================
CREATE TABLE IF NOT EXISTS lectures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    pdf_url TEXT,
    video_url TEXT,
    transcript TEXT,
    embedding_status TEXT CHECK (embedding_status IN ('pending', 'processing', 'done', 'failed')) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- QUESTIONS
-- ============================
CREATE TABLE IF NOT EXISTS questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    type TEXT CHECK (type IN ('mcq', 'short_answer', 'true_false')) DEFAULT 'mcq',
    bloom_level TEXT CHECK (bloom_level IN ('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create')),
    options JSONB,
    correct_answer TEXT NOT NULL,
    explanation TEXT,
    difficulty INT CHECK (difficulty BETWEEN 1 AND 5) DEFAULT 3,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- QUIZZES
-- ============================
CREATE TABLE IF NOT EXISTS quizzes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    time_limit_minutes INT DEFAULT 15,
    total_questions INT DEFAULT 10,
    is_published BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quiz_questions (
    quiz_id UUID REFERENCES quizzes(id) ON DELETE CASCADE,
    question_id UUID REFERENCES questions(id) ON DELETE CASCADE,
    order_index INT,
    PRIMARY KEY (quiz_id, question_id)
);

-- ============================
-- QUIZ SESSIONS
-- ============================
CREATE TABLE IF NOT EXISTS quiz_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    quiz_id UUID REFERENCES quizzes(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    score DECIMAL(5,2),
    total_correct INT DEFAULT 0,
    total_questions INT DEFAULT 0,
    status TEXT CHECK (status IN ('in_progress', 'completed', 'abandoned')) DEFAULT 'in_progress'
);

-- ============================
-- STUDENT ANSWERS
-- ============================
CREATE TABLE IF NOT EXISTS student_answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES quiz_sessions(id) ON DELETE CASCADE,
    question_id UUID REFERENCES questions(id) ON DELETE CASCADE,
    student_answer TEXT,
    is_correct BOOLEAN,
    ai_feedback TEXT,
    graded_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- VIDEO PROGRESS
-- ============================
CREATE TABLE IF NOT EXISTS video_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    watch_time_seconds INT DEFAULT 0,
    total_duration_seconds INT,
    last_position_seconds INT DEFAULT 0,
    completion_percent DECIMAL(5,2) DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(student_id, lecture_id)
);

-- ============================
-- CHAT MESSAGES
-- ============================
CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    role TEXT CHECK (role IN ('user', 'assistant')) NOT NULL,
    content TEXT NOT NULL,
    source_references JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- DOCUMENT CHUNKS (RAG)
-- ============================
CREATE TABLE IF NOT EXISTS document_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    chunk_text TEXT NOT NULL,
    chunk_index INT,
    page_number INT,
    embedding VECTOR(768),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- VIDEO JOBS
-- ============================
CREATE TABLE IF NOT EXISTS video_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecture_id UUID REFERENCES lectures(id) ON DELETE CASCADE,
    teacher_id UUID REFERENCES profiles(id),
    script_text TEXT NOT NULL,
    teacher_image_url TEXT,
    voice_sample_url TEXT,
    status TEXT CHECK (status IN ('queued', 'processing', 'completed', 'failed')) DEFAULT 'queued',
    output_video_url TEXT,
    error_message TEXT,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================
-- INDEXES
-- ============================
CREATE INDEX IF NOT EXISTS idx_lectures_teacher ON lectures(teacher_id);
CREATE INDEX IF NOT EXISTS idx_questions_lecture ON questions(lecture_id);
CREATE INDEX IF NOT EXISTS idx_quiz_sessions_student ON quiz_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_student_lecture ON chat_messages(student_id, lecture_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_lecture ON document_chunks(lecture_id);
CREATE INDEX IF NOT EXISTS idx_video_jobs_status ON video_jobs(status);

-- ============================
-- ROW LEVEL SECURITY (RLS)
-- ============================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE lectures ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_jobs ENABLE ROW LEVEL SECURITY;

-- Profiles: users can read all, update own
CREATE POLICY "Profiles are viewable by everyone" ON profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- Lectures: teachers CRUD own, students read published
CREATE POLICY "Teachers can manage own lectures" ON lectures FOR ALL USING (auth.uid() = teacher_id);
CREATE POLICY "Everyone can view lectures" ON lectures FOR SELECT USING (true);

-- Questions: teachers manage, students read
CREATE POLICY "Teachers manage questions" ON questions FOR ALL USING (
    EXISTS (SELECT 1 FROM lectures WHERE lectures.id = questions.lecture_id AND lectures.teacher_id = auth.uid())
);
CREATE POLICY "Everyone can view questions" ON questions FOR SELECT USING (true);

-- Quiz sessions: students manage own
CREATE POLICY "Students manage own sessions" ON quiz_sessions FOR ALL USING (auth.uid() = student_id);
CREATE POLICY "Teachers view quiz sessions" ON quiz_sessions FOR SELECT USING (
    EXISTS (SELECT 1 FROM quizzes JOIN lectures ON quizzes.lecture_id = lectures.id
            WHERE quizzes.id = quiz_sessions.quiz_id AND lectures.teacher_id = auth.uid())
);

-- Chat messages: users manage own
CREATE POLICY "Users manage own chat" ON chat_messages FOR ALL USING (auth.uid() = student_id);

-- Video progress: students manage own
CREATE POLICY "Students manage own progress" ON video_progress FOR ALL USING (auth.uid() = student_id);

RAISE NOTICE '✅ AI Class Room schema created successfully!';
