import type {
  Certification,
  ExamSession,
  ExtensionExamResult,
  Question,
  Student,
  ViolationLog,
  ViolationType,
} from '@certie/shared';
import { getSupabaseClient } from './supabase';

export interface CreateSessionInput {
  studentId: string;
  fullName: string;
  section: string;
  certificationId: string;
}

export interface CreateSessionResponse {
  resumed: boolean;
  student: Student;
  certification: Certification;
  session: ExamSession;
}

export interface RecordViolationRpcResponse {
  ignored: boolean;
  terminated: boolean;
  session: ExamSession;
  violation: ViolationLog | null;
  grade: {
    score: number;
    correctAnswers: number;
    incorrectAnswers: number;
    unansweredCount: number;
    totalQuestions: number;
  } | null;
}

export interface FinalizeSessionResponse {
  alreadyFinalized: boolean;
  session: ExamSession;
  grade: {
    score: number;
    correctAnswers: number;
    incorrectAnswers: number;
    unansweredCount: number;
    totalQuestions: number;
  };
}

export interface AuthoritativeSessionState {
  session: ExamSession;
  student: Student;
  certification: Certification;
  selectedAnswers: Record<string, string>;
  violations: ViolationLog[];
  grade: {
    score: number;
    correctAnswers: number;
    incorrectAnswers: number;
    unansweredCount: number;
    totalQuestions: number;
  } | null;
}

export async function fetchCertifications(): Promise<Certification[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('certifications')
    .select('id, title, description, duration_minutes, total_questions, created_at')
    .order('title', { ascending: true });

  if (error) {
    throw new Error(`Unable to load certifications: ${error.message}`);
  }
  return (data ?? []) as Certification[];
}

export async function fetchCertificationQuestions(certificationId: string): Promise<Question[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('questions')
    .select(
      `
      id,
      certification_id,
      question_text,
      category,
      question_order,
      created_at,
      options:question_options (
        id,
        question_id,
        option_text,
        option_label,
        created_at
      )
    `
    )
    .eq('certification_id', certificationId)
    .order('question_order', { ascending: true });

  if (error) {
    throw new Error(`Unable to load examination questions: ${error.message}`);
  }

  return (data ?? []).map((q) => ({
    ...q,
    options: [...(q.options ?? [])].sort((a, b) =>
      a.option_label.localeCompare(b.option_label)
    ),
  })) as Question[];
}

export async function createOrResumeSession(
  input: CreateSessionInput
): Promise<CreateSessionResponse> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('create_or_resume_exam_session', {
    p_student_id: input.studentId.trim(),
    p_full_name: input.fullName.trim(),
    p_section: input.section.trim(),
    p_certification_id: input.certificationId,
  });

  if (error) {
    throw new Error(error.message || 'Unable to create examination session.');
  }
  return data as CreateSessionResponse;
}

export async function startExamSession(sessionId: string): Promise<ExamSession> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('start_exam_session', {
    p_session_id: sessionId,
  });

  if (error) {
    throw new Error(error.message || 'Unable to start examination session.');
  }
  return data as ExamSession;
}

export async function saveExamAnswer(
  sessionId: string,
  questionId: string,
  selectedOptionId: string
): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('save_exam_answer', {
    p_session_id: sessionId,
    p_question_id: questionId,
    p_selected_option_id: selectedOptionId,
  });

  if (error) {
    throw new Error(error.message || 'Failed to save answer.');
  }
}

export async function recordViolationRpc(
  sessionId: string,
  violationType: ViolationType,
  description: string,
  occurredAt: string
): Promise<RecordViolationRpcResponse> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('record_exam_violation', {
    p_session_id: sessionId,
    p_violation_type: violationType,
    p_description: description,
    p_occurred_at: occurredAt,
  });

  if (error) {
    throw new Error(error.message || 'Failed to record violation.');
  }
  return data as RecordViolationRpcResponse;
}

export async function finalizeExamSession(
  sessionId: string,
  mode: 'COMPLETED' | 'TIMED_OUT' = 'COMPLETED'
): Promise<FinalizeSessionResponse> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('finalize_exam_session', {
    p_session_id: sessionId,
    p_mode: mode,
  });

  if (error) {
    throw new Error(error.message || 'Failed to finalize examination.');
  }
  return data as FinalizeSessionResponse;
}

export async function fetchAuthoritativeSessionState(
  sessionId: string
): Promise<AuthoritativeSessionState> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('get_exam_session_state', {
    p_session_id: sessionId,
  });

  if (error) {
    throw new Error(error.message || 'Unable to load session state.');
  }
  return data as AuthoritativeSessionState;
}

export function buildExamResult(
  session: ExamSession,
  grade: {
    score: number;
    correctAnswers: number;
    incorrectAnswers: number;
    unansweredCount: number;
    totalQuestions: number;
  }
): ExtensionExamResult {
  const startMs = session.started_at ? Date.parse(session.started_at) : 0;
  const endMs = session.ended_at ? Date.parse(session.ended_at) : Date.now();
  const durationSeconds = startMs > 0 ? Math.max(0, Math.round((endMs - startMs) / 1000)) : 0;

  return {
    sessionId: session.id,
    status: session.status,
    score: grade.score,
    correctAnswers: grade.correctAnswers,
    incorrectAnswers: grade.incorrectAnswers,
    unansweredCount: grade.unansweredCount,
    totalQuestions: grade.totalQuestions,
    violationCount: session.violation_count,
    startedAt: session.started_at,
    endedAt: session.ended_at,
    durationSeconds,
    terminationReason: session.termination_reason,
  };
}
