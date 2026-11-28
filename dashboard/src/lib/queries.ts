import type {
  Certification,
  DashboardMetrics,
  ExamSessionDetail,
  ExamSessionWithRelations,
} from '@certie/shared';
import { getSupabaseAdminClient, isDashboardSupabaseConfigured } from './supabaseAdmin';

export interface DashboardOverviewData {
  configured: boolean;
  error?: string;
  metrics: DashboardMetrics;
  sessions: ExamSessionWithRelations[];
  certifications: Certification[];
}

export interface CertificationStats extends Certification {
  totalAttempts: number;
  flaggedAttempts: number;
  avgScore: number | null;
}

export async function fetchDashboardOverview(): Promise<DashboardOverviewData> {
  if (!isDashboardSupabaseConfigured()) {
    return {
      configured: false,
      error:
        'Supabase credentials are not configured. Create dashboard/.env.local from dashboard/.env.example.',
      metrics: {
        totalAttempts: 0,
        cleanAttempts: 0,
        flaggedAttempts: 0,
        totalViolations: 0,
      },
      sessions: [],
      certifications: [],
    };
  }

  const supabase = getSupabaseAdminClient();

  const [sessionsRes, certsRes, violationsCountRes] = await Promise.all([
    supabase
      .from('exam_sessions')
      .select(
        `
        id,
        student_id,
        certification_id,
        status,
        score,
        violation_count,
        started_at,
        ended_at,
        termination_reason,
        created_at,
        student:students (
          id,
          student_id,
          full_name,
          section,
          created_at
        ),
        certification:certifications (
          id,
          title,
          description,
          duration_minutes,
          total_questions,
          created_at
        )
      `
      )
      .order('created_at', { ascending: false }),
    supabase
      .from('certifications')
      .select('id, title, description, duration_minutes, total_questions, created_at')
      .order('title', { ascending: true }),
    supabase.from('violation_logs').select('id', { count: 'exact', head: true }),
  ]);

  if (sessionsRes.error) {
    throw new Error(`Failed to fetch examination sessions: ${sessionsRes.error.message}`);
  }

  const sessions = (sessionsRes.data ?? []).map((row) => ({
    ...row,
    student: Array.isArray(row.student) ? row.student[0] : row.student,
    certification: Array.isArray(row.certification)
      ? row.certification[0]
      : row.certification,
  })) as ExamSessionWithRelations[];

  const totalAttempts = sessions.length;
  const cleanAttempts = sessions.filter(
    (s) => s.status === 'COMPLETED' && s.violation_count === 0
  ).length;
  const flaggedAttempts = sessions.filter((s) => s.status === 'FLAGGED').length;
  const totalViolations =
    violationsCountRes.count ??
    sessions.reduce((acc, s) => acc + (s.violation_count || 0), 0);

  return {
    configured: true,
    metrics: {
      totalAttempts,
      cleanAttempts,
      flaggedAttempts,
      totalViolations,
    },
    sessions,
    certifications: (certsRes.data ?? []) as Certification[],
  };
}

export async function fetchSessionDetail(id: string): Promise<ExamSessionDetail | null> {
  if (!isDashboardSupabaseConfigured()) return null;

  const supabase = getSupabaseAdminClient();
  const { data: sessionRow, error: sessionErr } = await supabase
    .from('exam_sessions')
    .select(
      `
      id,
      student_id,
      certification_id,
      status,
      score,
      violation_count,
      started_at,
      ended_at,
      termination_reason,
      created_at,
      student:students (
        id,
        student_id,
        full_name,
        section,
        created_at
      ),
      certification:certifications (
        id,
        title,
        description,
        duration_minutes,
        total_questions,
        created_at
      )
    `
    )
    .eq('id', id)
    .maybeSingle();

  if (sessionErr) {
    throw new Error(`Failed to load session detail: ${sessionErr.message}`);
  }
  if (!sessionRow) return null;

  const [answersRes, violationsRes] = await Promise.all([
    supabase
      .from('exam_answers')
      .select(
        `
        id,
        session_id,
        question_id,
        selected_option_id,
        is_correct,
        created_at,
        updated_at,
        question:questions (
          id,
          question_text,
          category,
          question_order
        ),
        selected_option:question_options (
          id,
          option_label,
          option_text
        )
      `
      )
      .eq('session_id', id),
    supabase
      .from('violation_logs')
      .select(
        'id, session_id, violation_type, description, sequence_number, occurred_at, created_at'
      )
      .eq('session_id', id)
      .order('sequence_number', { ascending: true }),
  ]);

  const normalizedAnswers = (answersRes.data ?? [])
    .map((a) => ({
      ...a,
      question: Array.isArray(a.question) ? a.question[0] : a.question,
      selected_option: Array.isArray(a.selected_option)
        ? a.selected_option[0]
        : a.selected_option,
    }))
    .sort(
      (a, b) =>
        (a.question?.question_order ?? 999) - (b.question?.question_order ?? 999)
    );

  return {
    ...sessionRow,
    student: Array.isArray(sessionRow.student)
      ? sessionRow.student[0]
      : sessionRow.student,
    certification: Array.isArray(sessionRow.certification)
      ? sessionRow.certification[0]
      : sessionRow.certification,
    answers: normalizedAnswers,
    violations: violationsRes.data ?? [],
  } as ExamSessionDetail;
}

export async function fetchCertificationCatalogStats(): Promise<{
  configured: boolean;
  certifications: CertificationStats[];
}> {
  if (!isDashboardSupabaseConfigured()) {
    return { configured: false, certifications: [] };
  }

  const supabase = getSupabaseAdminClient();
  const [certsRes, sessionsRes] = await Promise.all([
    supabase
      .from('certifications')
      .select('id, title, description, duration_minutes, total_questions, created_at')
      .order('title', { ascending: true }),
    supabase
      .from('exam_sessions')
      .select('certification_id, status, score'),
  ]);

  const certs = (certsRes.data ?? []) as Certification[];
  const sessions = sessionsRes.data ?? [];

  const stats: CertificationStats[] = certs.map((cert) => {
    const related = sessions.filter((s) => s.certification_id === cert.id);
    const scored = related.filter((s) => typeof s.score === 'number');
    const avgScore =
      scored.length > 0
        ? Math.round(
            scored.reduce((sum, s) => sum + (s.score as number), 0) / scored.length
          )
        : null;

    return {
      ...cert,
      totalAttempts: related.length,
      flaggedAttempts: related.filter((s) => s.status === 'FLAGGED').length,
      avgScore,
    };
  });

  return { configured: true, certifications: stats };
}
