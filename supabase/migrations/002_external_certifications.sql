-- =============================================================================
-- Migration 002: External Certification Monitoring System
-- Transitions legacy in-house quiz tables to external certification monitoring.
-- =============================================================================

-- Clean up obsolete in-house multiple-choice exam tables & RPCs if present
DROP FUNCTION IF EXISTS public._grade_exam_session(UUID);
DROP FUNCTION IF EXISTS public.create_or_resume_exam_session(TEXT, TEXT, TEXT, UUID);
DROP FUNCTION IF EXISTS public.start_exam_session(UUID);
DROP FUNCTION IF EXISTS public.save_exam_answer(UUID, UUID, UUID);
DROP FUNCTION IF EXISTS public.record_exam_violation(UUID, TEXT, TEXT, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS public.finalize_exam_session(UUID, TEXT);
DROP FUNCTION IF EXISTS public.get_exam_session_state(UUID);

DROP TABLE IF EXISTS public.violation_logs CASCADE;
DROP TABLE IF EXISTS public.exam_answers CASCADE;
DROP TABLE IF EXISTS public.exam_sessions CASCADE;
DROP TABLE IF EXISTS public.question_answer_keys CASCADE;
DROP TABLE IF EXISTS public.question_options CASCADE;
DROP TABLE IF EXISTS public.questions CASCADE;
DROP TABLE IF EXISTS public.students CASCADE;
DROP TABLE IF EXISTS public.certifications CASCADE;

-- Re-create clean External Certification Monitoring tables, policies, and RPCs
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  role TEXT NOT NULL DEFAULT 'STUDENT',
  student_id TEXT UNIQUE,
  full_name TEXT NOT NULL,
  section TEXT,
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT profiles_role_valid CHECK (role IN ('INSTRUCTOR', 'STUDENT')),
  CONSTRAINT profiles_full_name_nonempty CHECK (char_length(trim(full_name)) > 0)
);

CREATE TABLE IF NOT EXISTS public.certifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'OTHER',
  external_url TEXT NOT NULL,
  allowed_domains TEXT[] NOT NULL DEFAULT '{}',
  target_sections TEXT[] NOT NULL DEFAULT '{}',
  monitoring_policy TEXT NOT NULL DEFAULT 'COURSE',
  violation_threshold INTEGER NOT NULL DEFAULT 3,
  auto_terminate BOOLEAN NOT NULL DEFAULT false,
  deadline TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'PUBLISHED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT certifications_title_unique UNIQUE (title),
  CONSTRAINT certifications_platform_valid CHECK (
    platform IN ('CISCO_NETACAD', 'IBM_SKILLSBUILD', 'WORKATO_ACADEMY', 'OTHER')
  ),
  CONSTRAINT certifications_policy_valid CHECK (
    monitoring_policy IN ('COURSE', 'ASSESSMENT')
  ),
  CONSTRAINT certifications_status_valid CHECK (
    status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')
  ),
  CONSTRAINT certifications_threshold_valid CHECK (
    violation_threshold >= 1 AND violation_threshold <= 50
  )
);

CREATE TABLE IF NOT EXISTS public.enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certification_id UUID NOT NULL REFERENCES public.certifications(id) ON DELETE CASCADE,
  student_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_section TEXT,
  enrollment_status TEXT NOT NULL DEFAULT 'ASSIGNED',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT enrollments_unique_cert_student UNIQUE (certification_id, student_profile_id),
  CONSTRAINT enrollments_status_valid CHECK (
    enrollment_status IN ('ASSIGNED', 'IN_PROGRESS', 'COMPLETED')
  )
);

CREATE TABLE IF NOT EXISTS public.monitoring_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID NOT NULL REFERENCES public.enrollments(id) ON DELETE CASCADE,
  student_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  certification_id UUID NOT NULL REFERENCES public.certifications(id) ON DELETE CASCADE,
  policy_snapshot TEXT NOT NULL DEFAULT 'COURSE',
  status TEXT NOT NULL DEFAULT 'READY',
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  total_monitored_seconds INTEGER NOT NULL DEFAULT 0,
  violation_count INTEGER NOT NULL DEFAULT 0,
  urls_visited TEXT[] NOT NULL DEFAULT '{}',
  termination_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT monitoring_sessions_policy_valid CHECK (policy_snapshot IN ('COURSE', 'ASSESSMENT')),
  CONSTRAINT monitoring_sessions_status_valid CHECK (
    status IN ('READY', 'ACTIVE', 'PAUSED', 'ENDED', 'FLAGGED')
  ),
  CONSTRAINT monitoring_sessions_seconds_nonneg CHECK (total_monitored_seconds >= 0),
  CONSTRAINT monitoring_sessions_violations_nonneg CHECK (violation_count >= 0)
);

CREATE TABLE IF NOT EXISTS public.monitoring_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.monitoring_sessions(id) ON DELETE CASCADE,
  client_event_id TEXT,
  event_type TEXT NOT NULL,
  is_violation BOOLEAN NOT NULL DEFAULT false,
  description TEXT NOT NULL,
  target_url TEXT,
  sequence_number INTEGER,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT monitoring_events_type_valid CHECK (
    event_type IN (
      'SESSION_START',
      'SESSION_END',
      'URL_NAVIGATION',
      'ALLOWED_DOMAIN_VISIT',
      'OFF_DOMAIN_NAVIGATION',
      'TAB_SWITCH',
      'WINDOW_BLUR',
      'FULLSCREEN_EXIT',
      'COPY_ATTEMPT',
      'PASTE_ATTEMPT',
      'SHORTCUT_ATTEMPT'
    )
  ),
  CONSTRAINT monitoring_events_client_id_unique UNIQUE (session_id, client_event_id)
);

CREATE TABLE IF NOT EXISTS public.completion_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID NOT NULL UNIQUE REFERENCES public.enrollments(id) ON DELETE CASCADE,
  student_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  certification_id UUID NOT NULL REFERENCES public.certifications(id) ON DELETE CASCADE,
  certificate_url TEXT,
  evidence_file_name TEXT,
  evidence_file_mime TEXT,
  evidence_file_data TEXT,
  completion_notes TEXT,
  completed_on DATE,
  verification_status TEXT NOT NULL DEFAULT 'PENDING',
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verification_notes TEXT,
  verified_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT completion_evidence_status_valid CHECK (
    verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')
  )
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_student_id ON public.profiles(student_id);
CREATE INDEX IF NOT EXISTS idx_profiles_section ON public.profiles(section);
CREATE INDEX IF NOT EXISTS idx_certifications_status ON public.certifications(status);
CREATE INDEX IF NOT EXISTS idx_certifications_platform ON public.certifications(platform);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON public.enrollments(student_profile_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_cert ON public.enrollments(certification_id);
CREATE INDEX IF NOT EXISTS idx_monitoring_sessions_enrollment ON public.monitoring_sessions(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_monitoring_sessions_student ON public.monitoring_sessions(student_profile_id);
CREATE INDEX IF NOT EXISTS idx_monitoring_sessions_status ON public.monitoring_sessions(status);
CREATE INDEX IF NOT EXISTS idx_monitoring_events_session_time ON public.monitoring_events(session_id, occurred_at ASC);
CREATE INDEX IF NOT EXISTS idx_completion_evidence_status ON public.completion_evidence(verification_status);

DROP TRIGGER IF EXISTS trg_certifications_updated_at ON public.certifications;
CREATE TRIGGER trg_certifications_updated_at
  BEFORE UPDATE ON public.certifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_completion_evidence_updated_at ON public.completion_evidence;
CREATE TRIGGER trg_completion_evidence_updated_at
  BEFORE UPDATE ON public.completion_evidence
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monitoring_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monitoring_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.completion_evidence ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth_user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth_user_id = auth.uid()) WITH CHECK (auth_user_id = auth.uid());

DROP POLICY IF EXISTS "Instructors manage own certifications" ON public.certifications;
CREATE POLICY "Instructors manage own certifications" ON public.certifications FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.auth_user_id = auth.uid() AND p.role = 'INSTRUCTOR' AND (certifications.instructor_id = p.id OR certifications.instructor_id IS NULL)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.auth_user_id = auth.uid() AND p.role = 'INSTRUCTOR'));

DROP POLICY IF EXISTS "Students read assigned published certifications" ON public.certifications;
CREATE POLICY "Students read assigned published certifications" ON public.certifications FOR SELECT TO authenticated
  USING (status = 'PUBLISHED' AND EXISTS (SELECT 1 FROM public.enrollments e JOIN public.profiles p ON p.id = e.student_profile_id WHERE e.certification_id = certifications.id AND p.auth_user_id = auth.uid()));

DROP POLICY IF EXISTS "Students read own enrollments" ON public.enrollments;
CREATE POLICY "Students read own enrollments" ON public.enrollments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = enrollments.student_profile_id AND p.auth_user_id = auth.uid()));

DROP POLICY IF EXISTS "Instructors manage assigned enrollments" ON public.enrollments;
CREATE POLICY "Instructors manage assigned enrollments" ON public.enrollments FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.certifications c JOIN public.profiles p ON p.auth_user_id = auth.uid() AND p.role = 'INSTRUCTOR' WHERE c.id = enrollments.certification_id AND (c.instructor_id = p.id OR c.instructor_id IS NULL)));

DROP POLICY IF EXISTS "Students read own sessions" ON public.monitoring_sessions;
CREATE POLICY "Students read own sessions" ON public.monitoring_sessions FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = monitoring_sessions.student_profile_id AND p.auth_user_id = auth.uid()));

DROP POLICY IF EXISTS "Instructors read managed sessions" ON public.monitoring_sessions;
CREATE POLICY "Instructors read managed sessions" ON public.monitoring_sessions FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.certifications c JOIN public.profiles p ON p.auth_user_id = auth.uid() AND p.role = 'INSTRUCTOR' WHERE c.id = monitoring_sessions.certification_id AND (c.instructor_id = p.id OR c.instructor_id IS NULL)));

DROP POLICY IF EXISTS "Students read own events" ON public.monitoring_events;
CREATE POLICY "Students read own events" ON public.monitoring_events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.monitoring_sessions ms JOIN public.profiles p ON p.id = ms.student_profile_id WHERE ms.id = monitoring_events.session_id AND p.auth_user_id = auth.uid()));

DROP POLICY IF EXISTS "Instructors read managed events" ON public.monitoring_events;
CREATE POLICY "Instructors read managed events" ON public.monitoring_events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.monitoring_sessions ms JOIN public.certifications c ON c.id = ms.certification_id JOIN public.profiles p ON p.auth_user_id = auth.uid() AND p.role = 'INSTRUCTOR' WHERE ms.id = monitoring_events.session_id AND (c.instructor_id = p.id OR c.instructor_id IS NULL)));

DROP POLICY IF EXISTS "Students read own evidence" ON public.completion_evidence;
CREATE POLICY "Students read own evidence" ON public.completion_evidence FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = completion_evidence.student_profile_id AND p.auth_user_id = auth.uid()));

DROP POLICY IF EXISTS "Instructors review managed evidence" ON public.completion_evidence;
CREATE POLICY "Instructors review managed evidence" ON public.completion_evidence FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.certifications c JOIN public.profiles p ON p.auth_user_id = auth.uid() AND p.role = 'INSTRUCTOR' WHERE c.id = completion_evidence.certification_id AND (c.instructor_id = p.id OR c.instructor_id IS NULL)));

-- See supabase/schema.sql for full SECURITY DEFINER RPC definitions if upgrading an existing DB.
