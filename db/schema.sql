CREATE TABLE IF NOT EXISTS batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  options jsonb NOT NULL CHECK (jsonb_array_length(options) >= 2),
  correct_index int NOT NULL CHECK (correct_index >= 0),
  chapter int NOT NULL DEFAULT 1 CHECK (chapter >= 1),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_questions_chapter ON questions(chapter);
CREATE INDEX IF NOT EXISTS idx_questions_created ON questions(created_at DESC);

CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  college_name text NOT NULL DEFAULT '',
  roll_number text NOT NULL DEFAULT '',
  batch_id uuid REFERENCES batches(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_students_batch ON students(batch_id);
CREATE INDEX IF NOT EXISTS idx_students_created ON students(created_at DESC);

CREATE TABLE IF NOT EXISTS attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  score int NOT NULL CHECK (score >= 0),
  total int NOT NULL CHECK (total > 0),
  answers jsonb NOT NULL,
  chapter int,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (score <= total)
);
CREATE INDEX IF NOT EXISTS idx_attempts_student ON attempts(student_id);
CREATE INDEX IF NOT EXISTS idx_attempts_chapter ON attempts(chapter);
CREATE INDEX IF NOT EXISTS idx_attempts_score ON attempts(score DESC);
