import type {
  Certification,
  CompletionEvidence,
  Enrollment,
  MonitoringEvent,
  MonitoringSession,
  Profile,
  QueuedMonitoringEvent,
  StudentAssignmentItem,
} from '@certie/shared';
import { getSupabaseClient } from './supabase';

export interface IdentifyStudentInput {
  studentId: string;
  fullName: string;
  section: string;
  email?: string;
}

export interface CreateSessionResponse {
  session: MonitoringSession;
  enrollment: Enrollment;
  certification: Certification;
  events: MonitoringEvent[];
}

export interface SyncEventsResponse {
  session: MonitoringSession;
  flagged: boolean;
}

export interface SubmitEvidenceInput {
  enrollmentId: string;
  studentProfileId: string;
  certificateUrl?: string;
  evidenceFileName?: string;
  evidenceFileMime?: string;
  evidenceFileData?: string;
  completionNotes?: string;
  completedOn?: string;
}

export async function identifyStudentProfile(
  input: IdentifyStudentInput
): Promise<Profile> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('identify_student_profile', {
    p_student_id: input.studentId.trim(),
    p_full_name: input.fullName.trim(),
    p_section: input.section.trim(),
    p_email: input.email?.trim() || null,
  });

  if (error) {
    throw new Error(error.message || 'Unable to identify student profile.');
  }
  return data as Profile;
}

export async function fetchStudentAssignments(
  studentProfileId: string
): Promise<StudentAssignmentItem[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('get_student_assignments', {
    p_student_profile_id: studentProfileId,
  });

  if (error) {
    throw new Error(error.message || 'Unable to load assigned certifications.');
  }
  return (data ?? []) as StudentAssignmentItem[];
}

export async function createOrResumeMonitoringSession(
  enrollmentId: string,
  studentProfileId: string
): Promise<CreateSessionResponse> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('create_or_resume_monitoring_session', {
    p_enrollment_id: enrollmentId,
    p_student_profile_id: studentProfileId,
  });

  if (error) {
    throw new Error(error.message || 'Unable to initialize monitoring session.');
  }
  return data as CreateSessionResponse;
}

export async function startMonitoringSession(
  sessionId: string
): Promise<MonitoringSession> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('start_monitoring_session', {
    p_session_id: sessionId,
  });

  if (error) {
    throw new Error(error.message || 'Unable to start monitoring session.');
  }
  return data as MonitoringSession;
}

export async function syncMonitoringEventsRpc(
  sessionId: string,
  events: QueuedMonitoringEvent[],
  elapsedSeconds: number
): Promise<SyncEventsResponse> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('sync_monitoring_events', {
    p_session_id: sessionId,
    p_events: events,
    p_elapsed_seconds: elapsedSeconds,
  });

  if (error) {
    throw new Error(error.message || 'Failed to sync monitoring events.');
  }
  return data as SyncEventsResponse;
}

export async function endMonitoringSessionRpc(
  sessionId: string,
  targetStatus: 'PAUSED' | 'ENDED',
  elapsedSeconds: number
): Promise<MonitoringSession> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('end_monitoring_session', {
    p_session_id: sessionId,
    p_target_status: targetStatus,
    p_elapsed_seconds: elapsedSeconds,
  });

  if (error) {
    throw new Error(error.message || 'Unable to update session status.');
  }
  return data as MonitoringSession;
}

export async function submitCompletionEvidenceRpc(
  input: SubmitEvidenceInput
): Promise<{ enrollment: Enrollment; evidence: CompletionEvidence }> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('submit_completion_evidence', {
    p_enrollment_id: input.enrollmentId,
    p_student_profile_id: input.studentProfileId,
    p_certificate_url: input.certificateUrl?.trim() || null,
    p_evidence_file_name: input.evidenceFileName || null,
    p_evidence_file_mime: input.evidenceFileMime || null,
    p_evidence_file_data: input.evidenceFileData || null,
    p_completion_notes: input.completionNotes?.trim() || null,
    p_completed_on: input.completedOn || null,
  });

  if (error) {
    throw new Error(error.message || 'Unable to submit completion evidence.');
  }
  return data as { enrollment: Enrollment; evidence: CompletionEvidence };
}
