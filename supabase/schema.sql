-- =============================================================================
-- Certie: External Certification Monitoring System
-- Complete Supabase PostgreSQL Schema, RLS Policies, and Trusted RPCs
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. TABLES
-- -----------------------------------------------------------------------------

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
  tracking_token TEXT UNIQUE,
  tracking_active BOOLEAN NOT NULL DEFAULT false,
  tracking_created_at TIMESTAMPTZ,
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

-- -----------------------------------------------------------------------------
-- 2. INDEXES & TRIGGERS
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_student_id ON public.profiles(student_id);
CREATE INDEX IF NOT EXISTS idx_profiles_section ON public.profiles(section);
CREATE INDEX IF NOT EXISTS idx_certifications_status ON public.certifications(status);
CREATE INDEX IF NOT EXISTS idx_certifications_platform ON public.certifications(platform);
CREATE INDEX IF NOT EXISTS idx_certifications_tracking_token
  ON public.certifications(tracking_token)
  WHERE tracking_token IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON public.enrollments(student_profile_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_cert ON public.enrollments(certification_id);
CREATE INDEX IF NOT EXISTS idx_monitoring_sessions_enrollment ON public.monitoring_sessions(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_monitoring_sessions_student ON public.monitoring_sessions(student_profile_id);
CREATE INDEX IF NOT EXISTS idx_monitoring_sessions_status ON public.monitoring_sessions(status);
CREATE INDEX IF NOT EXISTS idx_monitoring_events_session_time ON public.monitoring_events(session_id, occurred_at ASC);
CREATE INDEX IF NOT EXISTS idx_completion_evidence_status ON public.completion_evidence(verification_status);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_certifications_updated_at ON public.certifications;
CREATE TRIGGER trg_certifications_updated_at
  BEFORE UPDATE ON public.certifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_completion_evidence_updated_at ON public.completion_evidence;
CREATE TRIGGER trg_completion_evidence_updated_at
  BEFORE UPDATE ON public.completion_evidence
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monitoring_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monitoring_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.completion_evidence ENABLE ROW LEVEL SECURITY;

-- Profiles: authenticated users only read/update their own profile
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid())
  WITH CHECK (auth_user_id = auth.uid());

-- Certifications: instructors manage their own (or unassigned seed) certifications;
-- students read only published certifications they are enrolled in.
DROP POLICY IF EXISTS "Instructors manage own certifications" ON public.certifications;
CREATE POLICY "Instructors manage own certifications"
  ON public.certifications FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.auth_user_id = auth.uid()
        AND p.role = 'INSTRUCTOR'
        AND (certifications.instructor_id = p.id OR certifications.instructor_id IS NULL)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.auth_user_id = auth.uid()
        AND p.role = 'INSTRUCTOR'
    )
  );

DROP POLICY IF EXISTS "Students read assigned published certifications" ON public.certifications;
CREATE POLICY "Students read assigned published certifications"
  ON public.certifications FOR SELECT TO authenticated
  USING (
    status = 'PUBLISHED'
    AND EXISTS (
      SELECT 1 FROM public.enrollments e
      JOIN public.profiles p ON p.id = e.student_profile_id
      WHERE e.certification_id = certifications.id
        AND p.auth_user_id = auth.uid()
    )
  );

-- Enrollments
DROP POLICY IF EXISTS "Students read own enrollments" ON public.enrollments;
CREATE POLICY "Students read own enrollments"
  ON public.enrollments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = enrollments.student_profile_id AND p.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Instructors manage assigned enrollments" ON public.enrollments;
CREATE POLICY "Instructors manage assigned enrollments"
  ON public.enrollments FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.certifications c
      JOIN public.profiles p ON p.auth_user_id = auth.uid() AND p.role = 'INSTRUCTOR'
      WHERE c.id = enrollments.certification_id
        AND (c.instructor_id = p.id OR c.instructor_id IS NULL)
    )
  );

-- Monitoring sessions
DROP POLICY IF EXISTS "Students read own sessions" ON public.monitoring_sessions;
CREATE POLICY "Students read own sessions"
  ON public.monitoring_sessions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = monitoring_sessions.student_profile_id AND p.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Instructors read managed sessions" ON public.monitoring_sessions;
CREATE POLICY "Instructors read managed sessions"
  ON public.monitoring_sessions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.certifications c
      JOIN public.profiles p ON p.auth_user_id = auth.uid() AND p.role = 'INSTRUCTOR'
      WHERE c.id = monitoring_sessions.certification_id
        AND (c.instructor_id = p.id OR c.instructor_id IS NULL)
    )
  );

-- Monitoring events
DROP POLICY IF EXISTS "Students read own events" ON public.monitoring_events;
CREATE POLICY "Students read own events"
  ON public.monitoring_events FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.monitoring_sessions ms
      JOIN public.profiles p ON p.id = ms.student_profile_id
      WHERE ms.id = monitoring_events.session_id AND p.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Instructors read managed events" ON public.monitoring_events;
CREATE POLICY "Instructors read managed events"
  ON public.monitoring_events FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.monitoring_sessions ms
      JOIN public.certifications c ON c.id = ms.certification_id
      JOIN public.profiles p ON p.auth_user_id = auth.uid() AND p.role = 'INSTRUCTOR'
      WHERE ms.id = monitoring_events.session_id
        AND (c.instructor_id = p.id OR c.instructor_id IS NULL)
    )
  );

-- Completion evidence
DROP POLICY IF EXISTS "Students read own evidence" ON public.completion_evidence;
CREATE POLICY "Students read own evidence"
  ON public.completion_evidence FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = completion_evidence.student_profile_id AND p.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Instructors review managed evidence" ON public.completion_evidence;
CREATE POLICY "Instructors review managed evidence"
  ON public.completion_evidence FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.certifications c
      JOIN public.profiles p ON p.auth_user_id = auth.uid() AND p.role = 'INSTRUCTOR'
      WHERE c.id = completion_evidence.certification_id
        AND (c.instructor_id = p.id OR c.instructor_id IS NULL)
    )
  );

-- -----------------------------------------------------------------------------
-- 4. TRUSTED SERVER RPCs (SECURITY DEFINER)
-- -----------------------------------------------------------------------------

-- Identify or register a student profile and auto-sync section-targeted assignments
CREATE OR REPLACE FUNCTION public.identify_student_profile(
  p_student_id TEXT,
  p_full_name TEXT,
  p_section TEXT,
  p_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_student_id TEXT := upper(trim(p_student_id));
  v_clean_name TEXT := trim(p_full_name);
  v_clean_section TEXT := upper(trim(p_section));
  v_profile public.profiles%ROWTYPE;
BEGIN
  IF char_length(v_clean_student_id) < 2 OR char_length(v_clean_name) < 2 OR char_length(v_clean_section) < 1 THEN
    RAISE EXCEPTION 'Student ID, Full Name, and Section are required.';
  END IF;

  INSERT INTO public.profiles (role, student_id, full_name, section, email)
  VALUES ('STUDENT', v_clean_student_id, v_clean_name, v_clean_section, NULLIF(trim(COALESCE(p_email, '')), ''))
  ON CONFLICT (student_id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        section = EXCLUDED.section,
        email = COALESCE(EXCLUDED.email, public.profiles.email)
  RETURNING * INTO v_profile;

  -- Auto-enroll student into published certifications targeting their section or ALL sections
  INSERT INTO public.enrollments (certification_id, student_profile_id, assigned_section, enrollment_status)
  SELECT c.id, v_profile.id, v_clean_section, 'ASSIGNED'
  FROM public.certifications c
  WHERE c.status = 'PUBLISHED'
    AND (
      v_clean_section = ANY(c.target_sections)
      OR 'ALL' = ANY(c.target_sections)
    )
  ON CONFLICT (certification_id, student_profile_id) DO NOTHING;

  RETURN to_jsonb(v_profile);
END;
$$;

-- Fetch assigned certifications, latest session, and evidence for a student profile
CREATE OR REPLACE FUNCTION public.get_student_assignments(p_student_profile_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'enrollment', to_jsonb(e),
        'certification', to_jsonb(c),
        'latestSession', (
          SELECT to_jsonb(ms)
          FROM public.monitoring_sessions ms
          WHERE ms.enrollment_id = e.id
          ORDER BY ms.created_at DESC
          LIMIT 1
        ),
        'evidence', (
          SELECT to_jsonb(ce)
          FROM public.completion_evidence ce
          WHERE ce.enrollment_id = e.id
          LIMIT 1
        )
      )
      ORDER BY c.deadline ASC NULLS LAST, e.assigned_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_result
  FROM public.enrollments e
  JOIN public.certifications c ON c.id = e.certification_id
  WHERE e.student_profile_id = p_student_profile_id
    AND c.status = 'PUBLISHED';

  RETURN v_result;
END;
$$;

-- Create or resume a monitoring session for an enrollment
CREATE OR REPLACE FUNCTION public.create_or_resume_monitoring_session(
  p_enrollment_id UUID,
  p_student_profile_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enrollment public.enrollments%ROWTYPE;
  v_cert public.certifications%ROWTYPE;
  v_session public.monitoring_sessions%ROWTYPE;
  v_events JSONB;
BEGIN
  SELECT * INTO v_enrollment
  FROM public.enrollments
  WHERE id = p_enrollment_id AND student_profile_id = p_student_profile_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Enrollment not found for this student.';
  END IF;

  SELECT * INTO v_cert
  FROM public.certifications
  WHERE id = v_enrollment.certification_id AND status = 'PUBLISHED';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Certification assignment is not currently published.';
  END IF;

  -- Resume existing READY, ACTIVE, or PAUSED session to avoid duplicates
  SELECT * INTO v_session
  FROM public.monitoring_sessions
  WHERE enrollment_id = p_enrollment_id
    AND status IN ('READY', 'ACTIVE', 'PAUSED')
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    INSERT INTO public.monitoring_sessions (
      enrollment_id,
      student_profile_id,
      certification_id,
      policy_snapshot,
      status
    )
    VALUES (
      v_enrollment.id,
      p_student_profile_id,
      v_cert.id,
      v_cert.monitoring_policy,
      'READY'
    )
    RETURNING * INTO v_session;
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(me) ORDER BY me.occurred_at ASC), '[]'::jsonb)
  INTO v_events
  FROM public.monitoring_events me
  WHERE me.session_id = v_session.id;

  RETURN jsonb_build_object(
    'session', to_jsonb(v_session),
    'enrollment', to_jsonb(v_enrollment),
    'certification', to_jsonb(v_cert),
    'events', v_events
  );
END;
$$;

-- Start or resume monitoring session (READY/PAUSED -> ACTIVE)
CREATE OR REPLACE FUNCTION public.start_monitoring_session(p_session_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.monitoring_sessions%ROWTYPE;
  v_now TIMESTAMPTZ := now();
BEGIN
  SELECT * INTO v_session FROM public.monitoring_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Monitoring session not found.';
  END IF;

  IF v_session.status IN ('ENDED', 'FLAGGED') THEN
    RAISE EXCEPTION 'This monitoring session has already concluded.';
  END IF;

  UPDATE public.monitoring_sessions
  SET status = 'ACTIVE',
      started_at = COALESCE(started_at, v_now)
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  UPDATE public.enrollments
  SET enrollment_status = CASE
    WHEN enrollment_status = 'ASSIGNED' THEN 'IN_PROGRESS'
    ELSE enrollment_status
  END
  WHERE id = v_session.enrollment_id;

  INSERT INTO public.monitoring_events (
    session_id,
    client_event_id,
    event_type,
    is_violation,
    description,
    occurred_at
  )
  VALUES (
    p_session_id,
    'session-start-' || p_session_id::TEXT,
    'SESSION_START',
    false,
    'External certification monitoring session started.',
    v_now
  )
  ON CONFLICT (session_id, client_event_id) DO NOTHING;

  RETURN to_jsonb(v_session);
END;
$$;

-- Batch-sync queued monitoring events (resilient to offline/interrupted networks)
CREATE OR REPLACE FUNCTION public.sync_monitoring_events(
  p_session_id UUID,
  p_events JSONB,
  p_elapsed_seconds INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.monitoring_sessions%ROWTYPE;
  v_cert public.certifications%ROWTYPE;
  v_evt JSONB;
  v_is_violation BOOLEAN;
  v_target_url TEXT;
  v_new_violations INTEGER := 0;
  v_total_violations INTEGER;
  v_seq INTEGER;
  v_flagged BOOLEAN := false;
  v_urls TEXT[];
BEGIN
  SELECT * INTO v_session FROM public.monitoring_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Monitoring session not found.';
  END IF;

  SELECT * INTO v_cert FROM public.certifications WHERE id = v_session.certification_id;
  v_urls := COALESCE(v_session.urls_visited, '{}');
  v_total_violations := COALESCE(v_session.violation_count, 0);

  IF v_session.status IN ('ENDED', 'FLAGGED') THEN
    RETURN jsonb_build_object(
      'session', to_jsonb(v_session),
      'flagged', (v_session.status = 'FLAGGED')
    );
  END IF;

  FOR v_evt IN SELECT * FROM jsonb_array_elements(COALESCE(p_events, '[]'::jsonb))
  LOOP
    v_is_violation := COALESCE((v_evt->>'isViolation')::BOOLEAN, false);
    v_target_url := NULLIF(trim(COALESCE(v_evt->>'targetUrl', '')), '');

    IF v_target_url IS NOT NULL AND NOT (v_target_url = ANY(v_urls)) THEN
      v_urls := array_append(v_urls, v_target_url);
    END IF;

    IF v_is_violation THEN
      v_seq := v_total_violations + 1;
    ELSE
      v_seq := NULL;
    END IF;

    INSERT INTO public.monitoring_events (
      session_id,
      client_event_id,
      event_type,
      is_violation,
      description,
      target_url,
      sequence_number,
      occurred_at
    )
    VALUES (
      p_session_id,
      NULLIF(trim(COALESCE(v_evt->>'clientEventId', '')), ''),
      v_evt->>'eventType',
      v_is_violation,
      COALESCE(NULLIF(trim(COALESCE(v_evt->>'description', '')), ''), v_evt->>'eventType'),
      v_target_url,
      v_seq,
      COALESCE((v_evt->>'occurredAt')::TIMESTAMPTZ, now())
    )
    ON CONFLICT (session_id, client_event_id) DO NOTHING;

    IF FOUND AND v_is_violation THEN
      v_total_violations := v_total_violations + 1;
      v_new_violations := v_new_violations + 1;
    END IF;
  END LOOP;

  -- Enforce auto-termination ONLY when policy is ASSESSMENT and auto_terminate is enabled
  IF v_session.policy_snapshot = 'ASSESSMENT'
     AND v_cert.auto_terminate = true
     AND v_total_violations >= v_cert.violation_threshold THEN
    v_flagged := true;
    UPDATE public.monitoring_sessions
    SET status = 'FLAGGED',
        ended_at = COALESCE(ended_at, now()),
        violation_count = v_total_violations,
        urls_visited = v_urls,
        total_monitored_seconds = GREATEST(total_monitored_seconds, COALESCE(p_elapsed_seconds, 0)),
        termination_reason = format(
          'Automatically terminated under Assessment Monitoring after %s recorded violations.',
          v_total_violations
        )
    WHERE id = p_session_id
    RETURNING * INTO v_session;
  ELSE
    UPDATE public.monitoring_sessions
    SET violation_count = v_total_violations,
        urls_visited = v_urls,
        total_monitored_seconds = GREATEST(total_monitored_seconds, COALESCE(p_elapsed_seconds, 0))
    WHERE id = p_session_id
    RETURNING * INTO v_session;
  END IF;

  RETURN jsonb_build_object(
    'session', to_jsonb(v_session),
    'flagged', v_flagged
  );
END;
$$;

-- Pause or end a monitoring session
CREATE OR REPLACE FUNCTION public.end_monitoring_session(
  p_session_id UUID,
  p_target_status TEXT DEFAULT 'ENDED',
  p_elapsed_seconds INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.monitoring_sessions%ROWTYPE;
  v_now TIMESTAMPTZ := now();
BEGIN
  IF p_target_status NOT IN ('PAUSED', 'ENDED') THEN
    RAISE EXCEPTION 'Invalid target session status: %', p_target_status;
  END IF;

  SELECT * INTO v_session FROM public.monitoring_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Monitoring session not found.';
  END IF;

  IF v_session.status IN ('ENDED', 'FLAGGED') THEN
    RETURN to_jsonb(v_session);
  END IF;

  UPDATE public.monitoring_sessions
  SET status = p_target_status,
      ended_at = CASE WHEN p_target_status = 'ENDED' THEN COALESCE(ended_at, v_now) ELSE ended_at END,
      total_monitored_seconds = GREATEST(total_monitored_seconds, COALESCE(p_elapsed_seconds, 0))
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  IF p_target_status = 'ENDED' THEN
    INSERT INTO public.monitoring_events (
      session_id,
      client_event_id,
      event_type,
      is_violation,
      description,
      occurred_at
    )
    VALUES (
      p_session_id,
      'session-end-' || p_session_id::TEXT,
      'SESSION_END',
      false,
      'Student ended the monitoring session.',
      v_now
    )
    ON CONFLICT (session_id, client_event_id) DO NOTHING;
  END IF;

  RETURN to_jsonb(v_session);
END;
$$;

-- Submit or update completion evidence (keeps enrollment COMPLETED separate from verification PENDING)
CREATE OR REPLACE FUNCTION public.submit_completion_evidence(
  p_enrollment_id UUID,
  p_student_profile_id UUID,
  p_certificate_url TEXT DEFAULT NULL,
  p_evidence_file_name TEXT DEFAULT NULL,
  p_evidence_file_mime TEXT DEFAULT NULL,
  p_evidence_file_data TEXT DEFAULT NULL,
  p_completion_notes TEXT DEFAULT NULL,
  p_completed_on DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enrollment public.enrollments%ROWTYPE;
  v_clean_url TEXT := NULLIF(trim(COALESCE(p_certificate_url, '')), '');
  v_clean_file TEXT := NULLIF(trim(COALESCE(p_evidence_file_data, '')), '');
  v_evidence public.completion_evidence%ROWTYPE;
BEGIN
  IF v_clean_url IS NULL AND v_clean_file IS NULL THEN
    RAISE EXCEPTION 'Please provide a public certificate/badge URL or upload an image/PDF file.';
  END IF;

  SELECT * INTO v_enrollment
  FROM public.enrollments
  WHERE id = p_enrollment_id AND student_profile_id = p_student_profile_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Enrollment not found for this student.';
  END IF;

  INSERT INTO public.completion_evidence (
    enrollment_id,
    student_profile_id,
    certification_id,
    certificate_url,
    evidence_file_name,
    evidence_file_mime,
    evidence_file_data,
    completion_notes,
    completed_on,
    verification_status,
    verified_by,
    verification_notes,
    verified_at,
    submitted_at
  )
  VALUES (
    v_enrollment.id,
    p_student_profile_id,
    v_enrollment.certification_id,
    v_clean_url,
    NULLIF(trim(COALESCE(p_evidence_file_name, '')), ''),
    NULLIF(trim(COALESCE(p_evidence_file_mime, '')), ''),
    v_clean_file,
    NULLIF(trim(COALESCE(p_completion_notes, '')), ''),
    COALESCE(p_completed_on, CURRENT_DATE),
    'PENDING',
    NULL,
    NULL,
    NULL,
    now()
  )
  ON CONFLICT (enrollment_id) DO UPDATE
    SET certificate_url = EXCLUDED.certificate_url,
        evidence_file_name = EXCLUDED.evidence_file_name,
        evidence_file_mime = EXCLUDED.evidence_file_mime,
        evidence_file_data = EXCLUDED.evidence_file_data,
        completion_notes = EXCLUDED.completion_notes,
        completed_on = EXCLUDED.completed_on,
        verification_status = 'PENDING',
        verified_by = NULL,
        verification_notes = NULL,
        verified_at = NULL,
        submitted_at = now()
  RETURNING * INTO v_evidence;

  -- Course completion status is distinct from instructor verification_status
  UPDATE public.enrollments
  SET enrollment_status = 'COMPLETED',
      completed_at = COALESCE(completed_at, now())
  WHERE id = v_enrollment.id
  RETURNING * INTO v_enrollment;

  RETURN jsonb_build_object(
    'enrollment', to_jsonb(v_enrollment),
    'evidence', to_jsonb(v_evidence)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.identify_student_profile(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_student_assignments(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_or_resume_monitoring_session(UUID, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_monitoring_session(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_monitoring_events(UUID, JSONB, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.end_monitoring_session(UUID, TEXT, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_completion_evidence(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, DATE) TO anon, authenticated;
