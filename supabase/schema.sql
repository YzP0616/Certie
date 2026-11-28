-- =============================================================================
-- Certie: Online Certification Monitoring System
-- Supabase PostgreSQL Schema, Row Level Security, and Trusted Server RPCs
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  section TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT students_student_id_unique UNIQUE (student_id),
  CONSTRAINT students_student_id_nonempty CHECK (char_length(trim(student_id)) > 0),
  CONSTRAINT students_full_name_nonempty CHECK (char_length(trim(full_name)) > 0),
  CONSTRAINT students_section_nonempty CHECK (char_length(trim(section)) > 0)
);

CREATE TABLE IF NOT EXISTS public.certifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  total_questions INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT certifications_title_unique UNIQUE (title),
  CONSTRAINT certifications_duration_positive CHECK (duration_minutes > 0 AND duration_minutes <= 240),
  CONSTRAINT certifications_total_questions_positive CHECK (total_questions > 0 AND total_questions <= 200)
);

CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certification_id UUID NOT NULL REFERENCES public.certifications(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  category TEXT NOT NULL,
  question_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT questions_text_nonempty CHECK (char_length(trim(question_text)) > 0),
  CONSTRAINT questions_order_positive CHECK (question_order > 0)
);

CREATE TABLE IF NOT EXISTS public.question_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  option_text TEXT NOT NULL,
  option_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT question_options_label_valid CHECK (option_label IN ('A', 'B', 'C', 'D')),
  CONSTRAINT question_options_unique_label UNIQUE (question_id, option_label)
);

-- Isolated answer key table so anonymous/student clients cannot query correct answers.
CREATE TABLE IF NOT EXISTS public.question_answer_keys (
  question_id UUID PRIMARY KEY REFERENCES public.questions(id) ON DELETE CASCADE,
  correct_option_id UUID NOT NULL REFERENCES public.question_options(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exam_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  certification_id UUID NOT NULL REFERENCES public.certifications(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'READY',
  score INTEGER,
  violation_count INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  termination_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT exam_sessions_status_valid CHECK (
    status IN ('READY', 'IN_PROGRESS', 'COMPLETED', 'FLAGGED', 'TIMED_OUT')
  ),
  CONSTRAINT exam_sessions_score_range CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  CONSTRAINT exam_sessions_violation_range CHECK (violation_count >= 0 AND violation_count <= 3)
);

CREATE TABLE IF NOT EXISTS public.exam_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  selected_option_id UUID NOT NULL REFERENCES public.question_options(id) ON DELETE RESTRICT,
  is_correct BOOLEAN,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT exam_answers_session_question_unique UNIQUE (session_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.violation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.exam_sessions(id) ON DELETE CASCADE,
  violation_type TEXT NOT NULL,
  description TEXT NOT NULL,
  sequence_number INTEGER NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT violation_logs_type_valid CHECK (
    violation_type IN (
      'TAB_SWITCH',
      'WINDOW_BLUR',
      'FULLSCREEN_EXIT',
      'COPY_ATTEMPT',
      'PASTE_ATTEMPT',
      'SHORTCUT_ATTEMPT'
    )
  ),
  CONSTRAINT violation_logs_sequence_range CHECK (sequence_number >= 1 AND sequence_number <= 3),
  CONSTRAINT violation_logs_session_sequence_unique UNIQUE (session_id, sequence_number)
);

-- -----------------------------------------------------------------------------
-- 2. INDEXES
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_students_student_id ON public.students(student_id);
CREATE INDEX IF NOT EXISTS idx_students_section ON public.students(section);
CREATE INDEX IF NOT EXISTS idx_questions_cert_order ON public.questions(certification_id, question_order);
CREATE INDEX IF NOT EXISTS idx_question_options_question_id ON public.question_options(question_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_student_id ON public.exam_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_cert_id ON public.exam_sessions(certification_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_status ON public.exam_sessions(status);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_created_at ON public.exam_sessions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_answers_session_id ON public.exam_answers(session_id);
CREATE INDEX IF NOT EXISTS idx_violation_logs_session_seq ON public.violation_logs(session_id, sequence_number);

-- -----------------------------------------------------------------------------
-- 3. UPDATED_AT TRIGGER
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_exam_answers_updated_at ON public.exam_answers;
CREATE TRIGGER trg_exam_answers_updated_at
  BEFORE UPDATE ON public.exam_answers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.violation_logs ENABLE ROW LEVEL SECURITY;

-- Public catalog read policies (questions and options without answer keys)
DROP POLICY IF EXISTS "Public read certifications" ON public.certifications;
CREATE POLICY "Public read certifications"
  ON public.certifications FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read questions" ON public.questions;
CREATE POLICY "Public read questions"
  ON public.questions FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read question options" ON public.question_options;
CREATE POLICY "Public read question options"
  ON public.question_options FOR SELECT
  TO anon, authenticated
  USING (true);

-- Authenticated instructors can read all monitoring tables; anon cannot dump them
-- or mutate scores/violations/sessions directly. All student mutations go through
-- SECURITY DEFINER RPC functions below.
DROP POLICY IF EXISTS "Authenticated read students" ON public.students;
CREATE POLICY "Authenticated read students"
  ON public.students FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated read exam sessions" ON public.exam_sessions;
CREATE POLICY "Authenticated read exam sessions"
  ON public.exam_sessions FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated read exam answers" ON public.exam_answers;
CREATE POLICY "Authenticated read exam answers"
  ON public.exam_answers FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated read violation logs" ON public.violation_logs;
CREATE POLICY "Authenticated read violation logs"
  ON public.violation_logs FOR SELECT
  TO authenticated
  USING (true);

-- Explicit deny-all for anon on answer keys (only SECURITY DEFINER RPCs & service_role access it)
DROP POLICY IF EXISTS "No direct access to answer keys" ON public.question_answer_keys;
CREATE POLICY "No direct access to answer keys"
  ON public.question_answer_keys FOR SELECT
  TO anon, authenticated
  USING (false);

-- -----------------------------------------------------------------------------
-- 5. TRUSTED BACKEND RPC FUNCTIONS (SECURITY DEFINER)
-- -----------------------------------------------------------------------------

-- Internal helper to grade answers and compute session result
CREATE OR REPLACE FUNCTION public._grade_exam_session(p_session_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.exam_sessions%ROWTYPE;
  v_cert public.certifications%ROWTYPE;
  v_total_questions INTEGER;
  v_correct_count INTEGER;
  v_answered_count INTEGER;
  v_score INTEGER;
BEGIN
  SELECT * INTO v_session FROM public.exam_sessions WHERE id = p_session_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Examination session not found';
  END IF;

  SELECT * INTO v_cert FROM public.certifications WHERE id = v_session.certification_id;

  -- Evaluate each recorded answer against question_answer_keys on the server
  UPDATE public.exam_answers ea
  SET is_correct = (ea.selected_option_id = qak.correct_option_id)
  FROM public.question_answer_keys qak
  WHERE ea.session_id = p_session_id
    AND ea.question_id = qak.question_id;

  SELECT COUNT(*) INTO v_total_questions
  FROM public.questions
  WHERE certification_id = v_session.certification_id;

  IF v_total_questions = 0 THEN
    v_total_questions := GREATEST(v_cert.total_questions, 1);
  END IF;

  SELECT
    COUNT(*) FILTER (WHERE is_correct = true),
    COUNT(*)
  INTO v_correct_count, v_answered_count
  FROM public.exam_answers
  WHERE session_id = p_session_id;

  v_score := ROUND((v_correct_count::NUMERIC * 100.0) / v_total_questions::NUMERIC)::INTEGER;

  RETURN jsonb_build_object(
    'score', v_score,
    'correctAnswers', v_correct_count,
    'incorrectAnswers', GREATEST(v_answered_count - v_correct_count, 0),
    'unansweredCount', GREATEST(v_total_questions - v_answered_count, 0),
    'totalQuestions', v_total_questions
  );
END;
$$;

-- Create student or resume active session (prevents duplicate active sessions)
CREATE OR REPLACE FUNCTION public.create_or_resume_exam_session(
  p_student_id TEXT,
  p_full_name TEXT,
  p_section TEXT,
  p_certification_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_student_id TEXT := upper(trim(p_student_id));
  v_clean_full_name TEXT := trim(p_full_name);
  v_clean_section TEXT := trim(p_section);
  v_student public.students%ROWTYPE;
  v_cert public.certifications%ROWTYPE;
  v_existing public.exam_sessions%ROWTYPE;
  v_session public.exam_sessions%ROWTYPE;
BEGIN
  IF char_length(v_clean_student_id) = 0 OR char_length(v_clean_full_name) = 0 OR char_length(v_clean_section) = 0 THEN
    RAISE EXCEPTION 'Student ID, Full Name, and Section are required.';
  END IF;

  SELECT * INTO v_cert FROM public.certifications WHERE id = p_certification_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected certification examination does not exist.';
  END IF;

  INSERT INTO public.students (student_id, full_name, section)
  VALUES (v_clean_student_id, v_clean_full_name, v_clean_section)
  ON CONFLICT (student_id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        section = EXCLUDED.section
  RETURNING * INTO v_student;

  -- Check for an active IN_PROGRESS or READY session for this student
  SELECT * INTO v_existing
  FROM public.exam_sessions
  WHERE student_id = v_student.id
    AND status IN ('IN_PROGRESS', 'READY')
  ORDER BY created_at DESC
  LIMIT 1;

  IF FOUND THEN
    -- If it's IN_PROGRESS or READY for the same certification, return it to prevent duplicates
    IF v_existing.status = 'IN_PROGRESS' OR v_existing.certification_id = p_certification_id THEN
      SELECT * INTO v_cert FROM public.certifications WHERE id = v_existing.certification_id;
      RETURN jsonb_build_object(
        'resumed', true,
        'student', to_jsonb(v_student),
        'certification', to_jsonb(v_cert),
        'session', to_jsonb(v_existing)
      );
    END IF;
  END IF;

  INSERT INTO public.exam_sessions (student_id, certification_id, status, violation_count)
  VALUES (v_student.id, p_certification_id, 'READY', 0)
  RETURNING * INTO v_session;

  RETURN jsonb_build_object(
    'resumed', false,
    'student', to_jsonb(v_student),
    'certification', to_jsonb(v_cert),
    'session', to_jsonb(v_session)
  );
END;
$$;

-- Start examination (READY -> IN_PROGRESS)
CREATE OR REPLACE FUNCTION public.start_exam_session(p_session_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.exam_sessions%ROWTYPE;
BEGIN
  SELECT * INTO v_session
  FROM public.exam_sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Examination session not found.';
  END IF;

  IF v_session.status IN ('COMPLETED', 'FLAGGED', 'TIMED_OUT') THEN
    RAISE EXCEPTION 'This examination session has already been finalized and cannot be reopened.';
  END IF;

  IF v_session.status = 'READY' THEN
    UPDATE public.exam_sessions
    SET status = 'IN_PROGRESS',
        started_at = COALESCE(started_at, now())
    WHERE id = p_session_id
    RETURNING * INTO v_session;
  END IF;

  RETURN to_jsonb(v_session);
END;
$$;

-- Save a single answer during an IN_PROGRESS session
CREATE OR REPLACE FUNCTION public.save_exam_answer(
  p_session_id UUID,
  p_question_id UUID,
  p_selected_option_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.exam_sessions%ROWTYPE;
  v_valid_question BOOLEAN;
  v_valid_option BOOLEAN;
  v_answer public.exam_answers%ROWTYPE;
BEGIN
  SELECT * INTO v_session
  FROM public.exam_sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Examination session not found.';
  END IF;

  IF v_session.status <> 'IN_PROGRESS' THEN
    RAISE EXCEPTION 'Answers can only be modified while an examination is in progress.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.questions
    WHERE id = p_question_id AND certification_id = v_session.certification_id
  ) INTO v_valid_question;

  IF NOT v_valid_question THEN
    RAISE EXCEPTION 'Question does not belong to this certification examination.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.question_options
    WHERE id = p_selected_option_id AND question_id = p_question_id
  ) INTO v_valid_option;

  IF NOT v_valid_option THEN
    RAISE EXCEPTION 'Selected option does not belong to this question.';
  END IF;

  INSERT INTO public.exam_answers (session_id, question_id, selected_option_id)
  VALUES (p_session_id, p_question_id, p_selected_option_id)
  ON CONFLICT (session_id, question_id) DO UPDATE
    SET selected_option_id = EXCLUDED.selected_option_id,
        updated_at = now()
  RETURNING * INTO v_answer;

  RETURN jsonb_build_object(
    'id', v_answer.id,
    'question_id', v_answer.question_id,
    'selected_option_id', v_answer.selected_option_id,
    'updated_at', v_answer.updated_at
  );
END;
$$;

-- Record a violation and enforce the 3-violation automatic termination rule on the backend
CREATE OR REPLACE FUNCTION public.record_exam_violation(
  p_session_id UUID,
  p_violation_type TEXT,
  p_description TEXT,
  p_occurred_at TIMESTAMPTZ DEFAULT now()
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.exam_sessions%ROWTYPE;
  v_next_seq INTEGER;
  v_log public.violation_logs%ROWTYPE;
  v_grade JSONB := NULL;
  v_terminated BOOLEAN := false;
BEGIN
  IF p_violation_type NOT IN (
    'TAB_SWITCH',
    'WINDOW_BLUR',
    'FULLSCREEN_EXIT',
    'COPY_ATTEMPT',
    'PASTE_ATTEMPT',
    'SHORTCUT_ATTEMPT'
  ) THEN
    RAISE EXCEPTION 'Invalid violation type: %', p_violation_type;
  END IF;

  SELECT * INTO v_session
  FROM public.exam_sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Examination session not found.';
  END IF;

  IF v_session.status <> 'IN_PROGRESS' THEN
    RETURN jsonb_build_object(
      'ignored', true,
      'terminated', (v_session.status = 'FLAGGED'),
      'session', to_jsonb(v_session),
      'violation', NULL,
      'grade', NULL
    );
  END IF;

  v_next_seq := LEAST(v_session.violation_count + 1, 3);

  INSERT INTO public.violation_logs (
    session_id,
    violation_type,
    description,
    sequence_number,
    occurred_at
  )
  VALUES (
    p_session_id,
    p_violation_type,
    COALESCE(NULLIF(trim(p_description), ''), p_violation_type),
    v_next_seq,
    COALESCE(p_occurred_at, now())
  )
  ON CONFLICT (session_id, sequence_number) DO NOTHING
  RETURNING * INTO v_log;

  IF v_next_seq >= 3 THEN
    v_terminated := true;
    v_grade := public._grade_exam_session(p_session_id);

    UPDATE public.exam_sessions
    SET violation_count = 3,
        status = 'FLAGGED',
        score = (v_grade->>'score')::INTEGER,
        ended_at = now(),
        termination_reason = 'Automatically terminated after reaching 3 recorded violations.'
    WHERE id = p_session_id
    RETURNING * INTO v_session;
  ELSE
    UPDATE public.exam_sessions
    SET violation_count = v_next_seq
    WHERE id = p_session_id
    RETURNING * INTO v_session;
  END IF;

  RETURN jsonb_build_object(
    'ignored', false,
    'terminated', v_terminated,
    'session', to_jsonb(v_session),
    'violation', to_jsonb(v_log),
    'grade', v_grade
  );
END;
$$;

-- Finalize exam session (normal submission or timeout)
CREATE OR REPLACE FUNCTION public.finalize_exam_session(
  p_session_id UUID,
  p_mode TEXT DEFAULT 'COMPLETED'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.exam_sessions%ROWTYPE;
  v_grade JSONB;
  v_reason TEXT;
BEGIN
  IF p_mode NOT IN ('COMPLETED', 'TIMED_OUT') THEN
    RAISE EXCEPTION 'Invalid finalization mode: %', p_mode;
  END IF;

  SELECT * INTO v_session
  FROM public.exam_sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Examination session not found.';
  END IF;

  -- Idempotency: already finalized sessions cannot be overwritten or reopened
  IF v_session.status IN ('COMPLETED', 'FLAGGED', 'TIMED_OUT') THEN
    v_grade := public._grade_exam_session(p_session_id);
    RETURN jsonb_build_object(
      'alreadyFinalized', true,
      'session', to_jsonb(v_session),
      'grade', v_grade
    );
  END IF;

  IF v_session.status <> 'IN_PROGRESS' THEN
    RAISE EXCEPTION 'Only an in-progress examination can be submitted.';
  END IF;

  v_grade := public._grade_exam_session(p_session_id);
  v_reason := CASE
    WHEN p_mode = 'TIMED_OUT' THEN 'Time limit reached; examination automatically submitted.'
    ELSE NULL
  END;

  UPDATE public.exam_sessions
  SET status = p_mode,
      score = (v_grade->>'score')::INTEGER,
      ended_at = now(),
      termination_reason = v_reason
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  RETURN jsonb_build_object(
    'alreadyFinalized', false,
    'session', to_jsonb(v_session),
    'grade', v_grade
  );
END;
$$;

-- Fetch authoritative session state for recovery on reload/reopen
CREATE OR REPLACE FUNCTION public.get_exam_session_state(p_session_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.exam_sessions%ROWTYPE;
  v_student public.students%ROWTYPE;
  v_cert public.certifications%ROWTYPE;
  v_answers JSONB;
  v_violations JSONB;
  v_grade JSONB := NULL;
BEGIN
  SELECT * INTO v_session FROM public.exam_sessions WHERE id = p_session_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Examination session not found.';
  END IF;

  SELECT * INTO v_student FROM public.students WHERE id = v_session.student_id;
  SELECT * INTO v_cert FROM public.certifications WHERE id = v_session.certification_id;

  SELECT COALESCE(
    jsonb_object_agg(question_id::TEXT, selected_option_id::TEXT),
    '{}'::jsonb
  ) INTO v_answers
  FROM public.exam_answers
  WHERE session_id = p_session_id;

  SELECT COALESCE(
    jsonb_agg(to_jsonb(vl) ORDER BY vl.sequence_number ASC),
    '[]'::jsonb
  ) INTO v_violations
  FROM public.violation_logs vl
  WHERE vl.session_id = p_session_id;

  IF v_session.status IN ('COMPLETED', 'FLAGGED', 'TIMED_OUT') THEN
    v_grade := public._grade_exam_session(p_session_id);
  END IF;

  RETURN jsonb_build_object(
    'session', to_jsonb(v_session),
    'student', to_jsonb(v_student),
    'certification', to_jsonb(v_cert),
    'selectedAnswers', v_answers,
    'violations', v_violations,
    'grade', v_grade
  );
END;
$$;

-- Grant execute permissions on public RPCs to anon and authenticated roles
REVOKE ALL ON FUNCTION public._grade_exam_session(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_or_resume_exam_session(TEXT, TEXT, TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_exam_session(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_exam_answer(UUID, UUID, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_exam_violation(UUID, TEXT, TEXT, TIMESTAMPTZ) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_exam_session(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_exam_session_state(UUID) TO anon, authenticated;
