-- ================================================
-- Video Progress Table
-- Track student watch time for video lectures
-- ================================================

-- Table: video_progress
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

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_video_progress_student ON video_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_video_progress_lecture ON video_progress(lecture_id);

-- RLS: Students can only see their own progress
ALTER TABLE video_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own video progress" ON video_progress
    FOR SELECT USING (auth.uid() = student_id);

CREATE POLICY "Users can update own video progress" ON video_progress
    FOR UPDATE USING (auth.uid() = student_id);

CREATE POLICY "Users can insert own video progress" ON video_progress
    FOR INSERT WITH CHECK (auth.uid() = student_id);

-- Comments
COMMENT ON TABLE video_progress IS 'Track video watch progress for students';
COMMENT ON COLUMN video_progress.watch_time_seconds IS 'Total seconds watched in this session';
COMMENT ON COLUMN video_progress.total_duration_seconds IS 'Total video duration in seconds';
COMMENT ON COLUMN video_progress.last_position_seconds IS 'Last watched position';
COMMENT ON COLUMN video_progress.completion_percent IS 'Watch completion percentage (0-100)';