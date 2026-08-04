CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  grade INTEGER NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS test_attempts (
  id SERIAL PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id),
  subject TEXT NOT NULL,
  grade INTEGER NOT NULL,
  score INTEGER NOT NULL,
  xp_earned INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tracks which questions a student has already been asked, so tests don't
-- repeat a question until every question in that subject has been used once.
CREATE TABLE IF NOT EXISTS seen_questions (
  student_id TEXT NOT NULL REFERENCES students(id),
  question_id TEXT NOT NULL,
  seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, question_id)
);

INSERT INTO students (id, name, grade, xp) VALUES
  ('isabel', 'Isabel', 6, 0),
  ('delila', 'Delila', 4, 0)
ON CONFLICT (id) DO NOTHING;
