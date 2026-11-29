import type {
  Certification,
  CompletionEvidence,
  DashboardMetrics,
  Enrollment,
  EnrollmentMonitoringRow,
  EnrollmentStatus,
  MonitoringEvent,
  MonitoringSession,
  MonitoringSessionDetail,
  Profile,
  TrackingAssignmentPublicInfo,
} from '@certie/shared';
import { getSupabaseAdminClient, isDashboardSupabaseConfigured } from './supabaseAdmin';

export interface DashboardOverviewData {
  configured: boolean;
  error?: string;
  metrics: DashboardMetrics;
  rows: EnrollmentMonitoringRow[];
  certifications: Certification[];
}

export interface EnrolledStudentSummary {
  enrollmentId: string;
  studentId: string | null;
  fullName: string;
  section: string | null;
  enrollmentStatus: EnrollmentStatus;
  assignedAt: string;
}

export interface CertificationWithCounts extends Certification {
  enrollmentCount: number;
  assignedCount: number;
  inProgressCount: number;
  completedCount: number;
  verifiedCount: number;
  flaggedCount: number;
  target_sections?: string[];
  enrolledStudents: EnrolledStudentSummary[];
}

export interface EvidenceQueueItem {
  evidence: CompletionEvidence;
  student: Profile;
  certification: Certification;
  enrollment: Enrollment;
  latestSessionId: string | null;
}

function canManageCertification(
  certInstructorId: string | null,
  instructorProfileId: string | null
): boolean {
  if (!instructorProfileId) return true; // Demo PIN academic mode
  return certInstructorId === null || certInstructorId === instructorProfileId;
}

export async function fetchDashboardOverview(
  instructorProfileId: string | null
): Promise<DashboardOverviewData> {
  if (!isDashboardSupabaseConfigured()) {
    return {
      configured: false,
      error:
        'Supabase credentials are not configured. Create dashboard/.env.local from dashboard/.env.example.',
      metrics: {
        totalEnrollments: 0,
        activeSessions: 0,
        flaggedSessions: 0,
        pendingVerifications: 0,
        verifiedCompletions: 0,
        totalViolations: 0,
      },
      rows: [],
      certifications: [],
    };
  }

  const supabase = getSupabaseAdminClient();

  const [certsRes, enrollmentsRes, sessionsRes, evidenceRes] = await Promise.all([
    supabase.from('certifications').select('*').order('created_at', { ascending: false }),
    supabase
      .from('enrollments')
      .select(
        `
        *,
        student:profiles!enrollments_student_profile_id_fkey (*),
        certification:certifications (*)
      `
      )
      .order('assigned_at', { ascending: false }),
    supabase
      .from('monitoring_sessions')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase.from('completion_evidence').select('*'),
  ]);

  if (certsRes.error) {
    throw new Error(`Failed to fetch certifications: ${certsRes.error.message}`);
  }
  if (enrollmentsRes.error) {
    throw new Error(`Failed to fetch enrollments: ${enrollmentsRes.error.message}`);
  }

  const allCerts = (certsRes.data ?? []) as Certification[];
  const managedCerts = allCerts.filter((c) =>
    canManageCertification(c.instructor_id, instructorProfileId)
  );
  const managedCertIds = new Set(managedCerts.map((c) => c.id));

  const sessions = ((sessionsRes.data ?? []) as MonitoringSession[]).filter((s) =>
    managedCertIds.has(s.certification_id)
  );
  const evidences = ((evidenceRes.data ?? []) as CompletionEvidence[]).filter((e) =>
    managedCertIds.has(e.certification_id)
  );

  const sessionsByEnrollment = new Map<string, MonitoringSession[]>();
  for (const s of sessions) {
    const arr = sessionsByEnrollment.get(s.enrollment_id) ?? [];
    arr.push(s);
    sessionsByEnrollment.set(s.enrollment_id, arr);
  }

  const evidenceByEnrollment = new Map<string, CompletionEvidence>();
  for (const ev of evidences) {
    evidenceByEnrollment.set(ev.enrollment_id, ev);
  }

  const rows: EnrollmentMonitoringRow[] = [];
  for (const raw of enrollmentsRes.data ?? []) {
    const cert = (Array.isArray(raw.certification)
      ? raw.certification[0]
      : raw.certification) as Certification;
    const student = (Array.isArray(raw.student)
      ? raw.student[0]
      : raw.student) as Profile;
    if (!cert || !student || !managedCertIds.has(cert.id)) continue;

    const enrollmentSessions = sessionsByEnrollment.get(raw.id) ?? [];
    const latestSession = enrollmentSessions[0] ?? null;
    const totalMonitoredSeconds = enrollmentSessions.reduce(
      (sum, s) => sum + (s.total_monitored_seconds || 0),
      0
    );
    const totalViolations = enrollmentSessions.reduce(
      (sum, s) => sum + (s.violation_count || 0),
      0
    );

    rows.push({
      enrollment: {
        id: raw.id,
        certification_id: raw.certification_id,
        student_profile_id: raw.student_profile_id,
        assigned_section: raw.assigned_section,
        enrollment_status: raw.enrollment_status,
        assigned_at: raw.assigned_at,
        completed_at: raw.completed_at,
        created_at: raw.created_at,
      },
      student,
      certification: cert,
      latestSession,
      totalMonitoredSeconds,
      totalViolations,
      evidence: evidenceByEnrollment.get(raw.id) ?? null,
    });
  }

  const metrics: DashboardMetrics = {
    totalEnrollments: rows.length,
    activeSessions: sessions.filter(
      (s) => s.status === 'ACTIVE' || s.status === 'PAUSED'
    ).length,
    flaggedSessions: sessions.filter((s) => s.status === 'FLAGGED').length,
    pendingVerifications: evidences.filter((e) => e.verification_status === 'PENDING')
      .length,
    verifiedCompletions: evidences.filter((e) => e.verification_status === 'VERIFIED')
      .length,
    totalViolations: sessions.reduce((acc, s) => acc + (s.violation_count || 0), 0),
  };

  return {
    configured: true,
    metrics,
    rows,
    certifications: managedCerts,
  };
}

export async function fetchMonitoringSessionDetail(
  id: string,
  instructorProfileId: string | null
): Promise<MonitoringSessionDetail | null> {
  if (!isDashboardSupabaseConfigured()) return null;

  const supabase = getSupabaseAdminClient();
  const { data: sessionRow, error } = await supabase
    .from('monitoring_sessions')
    .select(
      `
      *,
      student:profiles!monitoring_sessions_student_profile_id_fkey (*),
      certification:certifications (*),
      enrollment:enrollments (*)
    `
    )
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch session: ${error.message}`);
  if (!sessionRow) return null;

  const cert = (Array.isArray(sessionRow.certification)
    ? sessionRow.certification[0]
    : sessionRow.certification) as Certification;
  if (!canManageCertification(cert.instructor_id, instructorProfileId)) {
    return null;
  }

  const [eventsRes, evidenceRes] = await Promise.all([
    supabase
      .from('monitoring_events')
      .select('*')
      .eq('session_id', id)
      .order('occurred_at', { ascending: true }),
    supabase
      .from('completion_evidence')
      .select('*')
      .eq('enrollment_id', sessionRow.enrollment_id)
      .maybeSingle(),
  ]);

  return {
    ...sessionRow,
    student: (Array.isArray(sessionRow.student)
      ? sessionRow.student[0]
      : sessionRow.student) as Profile,
    certification: cert,
    enrollment: (Array.isArray(sessionRow.enrollment)
      ? sessionRow.enrollment[0]
      : sessionRow.enrollment) as Enrollment,
    evidence: (evidenceRes.data as CompletionEvidence | null) ?? null,
    events: (eventsRes.data ?? []) as MonitoringEvent[],
  };
}

export async function fetchInstructorCertifications(
  instructorProfileId: string | null
): Promise<{
  configured: boolean;
  certifications: CertificationWithCounts[];
  students: Profile[];
}> {
  if (!isDashboardSupabaseConfigured()) {
    return { configured: false, certifications: [], students: [] };
  }

  const supabase = getSupabaseAdminClient();
  const [certsRes, enrollmentsRes, sessionsRes, evidenceRes, studentsRes] =
    await Promise.all([
      supabase.from('certifications').select('*').order('created_at', { ascending: false }),
      supabase
        .from('enrollments')
        .select(
          `
          id,
          certification_id,
          enrollment_status,
          assigned_at,
          student:profiles!enrollments_student_profile_id_fkey (
            id,
            student_id,
            full_name,
            section
          )
        `
        )
        .order('assigned_at', { ascending: false }),
      supabase.from('monitoring_sessions').select('certification_id, status'),
      supabase.from('completion_evidence').select('certification_id, verification_status'),
      supabase
        .from('profiles')
        .select('*')
        .eq('role', 'STUDENT')
        .order('full_name', { ascending: true }),
    ]);

  const certs = ((certsRes.data ?? []) as CertificationWithCounts[]).filter((c) =>
    canManageCertification(c.instructor_id, instructorProfileId)
  );
  const enrollments = enrollmentsRes.data ?? [];
  const sessions = sessionsRes.data ?? [];
  const evidences = evidenceRes.data ?? [];

  const enriched = certs.map((c) => {
    const certEnrollments = enrollments.filter((e) => e.certification_id === c.id);
    const enrolledStudents: EnrolledStudentSummary[] = certEnrollments.map((e) => {
      const st = (Array.isArray(e.student) ? e.student[0] : e.student) as {
        student_id: string | null;
        full_name: string;
        section: string | null;
      } | null;
      return {
        enrollmentId: e.id,
        studentId: st?.student_id ?? null,
        fullName: st?.full_name ?? 'Student',
        section: st?.section ?? null,
        enrollmentStatus: e.enrollment_status as EnrollmentStatus,
        assignedAt: e.assigned_at,
      };
    });

    return {
      ...c,
      enrollmentCount: certEnrollments.length,
      assignedCount: certEnrollments.filter((e) => e.enrollment_status === 'ASSIGNED').length,
      inProgressCount: certEnrollments.filter((e) => e.enrollment_status === 'IN_PROGRESS')
        .length,
      completedCount: certEnrollments.filter((e) => e.enrollment_status === 'COMPLETED')
        .length,
      verifiedCount: evidences.filter(
        (ev) => ev.certification_id === c.id && ev.verification_status === 'VERIFIED'
      ).length,
      flaggedCount: sessions.filter(
        (s) => s.certification_id === c.id && s.status === 'FLAGGED'
      ).length,
      enrolledStudents,
    };
  });

  return {
    configured: true,
    certifications: enriched,
    students: (studentsRes.data ?? []) as Profile[],
  };
}

export async function fetchTrackingAssignmentByToken(token: string): Promise<{
  configured: boolean;
  assignment: TrackingAssignmentPublicInfo | null;
  reason?: string;
}> {
  if (!isDashboardSupabaseConfigured()) {
    return {
      configured: false,
      assignment: null,
      reason: 'Supabase credentials are not configured on the server.',
    };
  }

  const cleanToken = token.trim();
  if (!cleanToken) {
    return { configured: true, assignment: null, reason: 'Invalid tracking link token.' };
  }

  const supabase = getSupabaseAdminClient();
  const { data: cert, error } = await supabase
    .from('certifications')
    .select('*')
    .eq('tracking_token', cleanToken)
    .maybeSingle();

  if (error || !cert) {
    return {
      configured: true,
      assignment: null,
      reason: 'This tracking link is invalid or no longer exists.',
    };
  }

  if (!cert.tracking_active) {
    return {
      configured: true,
      assignment: null,
      reason: 'This tracking link has been deactivated by the instructor.',
    };
  }

  if (cert.status !== 'PUBLISHED') {
    return {
      configured: true,
      assignment: null,
      reason: 'This certification assignment is not currently published.',
    };
  }

  return {
    configured: true,
    assignment: {
      certificationId: cert.id,
      title: cert.title,
      description: cert.description,
      platform: cert.platform,
      monitoringPolicy: cert.monitoring_policy,
      violationThreshold: cert.violation_threshold,
      autoTerminate: cert.auto_terminate,
      deadline: cert.deadline,
      allowedDomains: cert.allowed_domains ?? [],
    },
  };
}

export async function fetchEvidenceQueue(
  instructorProfileId: string | null
): Promise<{ configured: boolean; items: EvidenceQueueItem[] }> {
  if (!isDashboardSupabaseConfigured()) {
    return { configured: false, items: [] };
  }

  const supabase = getSupabaseAdminClient();
  const [evidenceRes, sessionsRes] = await Promise.all([
    supabase
      .from('completion_evidence')
      .select(
        `
        *,
        student:profiles!completion_evidence_student_profile_id_fkey (*),
        certification:certifications (*),
        enrollment:enrollments (*)
      `
      )
      .order('submitted_at', { ascending: false }),
    supabase
      .from('monitoring_sessions')
      .select('id, enrollment_id')
      .order('created_at', { ascending: false }),
  ]);

  const latestSessionByEnrollment = new Map<string, string>();
  for (const s of sessionsRes.data ?? []) {
    if (!latestSessionByEnrollment.has(s.enrollment_id)) {
      latestSessionByEnrollment.set(s.enrollment_id, s.id);
    }
  }

  const items: EvidenceQueueItem[] = [];
  for (const row of evidenceRes.data ?? []) {
    const cert = (Array.isArray(row.certification)
      ? row.certification[0]
      : row.certification) as Certification;
    const student = (Array.isArray(row.student)
      ? row.student[0]
      : row.student) as Profile;
    const enrollment = (Array.isArray(row.enrollment)
      ? row.enrollment[0]
      : row.enrollment) as Enrollment;

    if (!cert || !student || !enrollment) continue;
    if (!canManageCertification(cert.instructor_id, instructorProfileId)) continue;

    items.push({
      evidence: row as CompletionEvidence,
      student,
      certification: cert,
      enrollment,
      latestSessionId: latestSessionByEnrollment.get(enrollment.id) ?? null,
    });
  }

  return { configured: true, items };
}
