CREATE TABLE IF NOT EXISTS video_watch_progress (
  video_id uuid NOT NULL REFERENCES studio_outputs(id) ON DELETE CASCADE,
  student_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  watched jsonb NOT NULL,
  position_ms integer NOT NULL,
  PRIMARY KEY (video_id, student_id)
);
