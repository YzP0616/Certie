export type ExamSessionStatus =
  | 'READY'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'FLAGGED'
  | 'TIMED_OUT';

export type ViolationType =
  | 'TAB_SWITCH'
  | 'WINDOW_BLUR'
  | 'FULLSCREEN_EXIT'
  | 'COPY_ATTEMPT'
  | 'PASTE_ATTEMPT'
  | 'SHORTCUT_ATTEMPT';

export interface Student {
  id: string;
  student_id: string;
  full_name: string;
  section: string;
  created_at: string;
}

export interface Certification {
  id: string;
  title: string;
  description: string;
  duration_minutes: number;
  total_questions: number;
  created_at: string;
}

export interface QuestionOption {
  id: string;
  question_id: string;
  option_text: string;
  option_label: 'A' | 'B' | 'C' | 'D' | string;
  created_at?: string;
}

export interface Question {
  id: string;
  certification_id: string;
  question_text: string;
  category: string;
  question_order: number;
  options: QuestionOption[];
  created_at?: string;
}

export interface ExamSession {
  id: string;
  student_id: string;
  certification_id: string;
  status: ExamSessionStatus;
  score: number | null;
  violation_count: number;
  started_at: string | null;
  ended_at: string | null;
  termination_reason: string | null;
  created_at: string;
}

export interface ExamAnswer {
  id: string;
  session_id: string;
  question_id: string;
  selected_option_id: string;
  is_correct: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface ViolationLog {
  id: string;
  session_id: string;
  violation_type: ViolationType;
  description: string;
  sequence_number: number;
  occurred_at: string;
  created_at: string;
}

export interface ExamSessionWithRelations extends ExamSession {
  student: Student;
  certification: Certification;
}

export interface ExamSessionDetail extends ExamSessionWithRelations {
  answers: Array<
    ExamAnswer & {
      question?: {
        id: string;
        question_text: string;
        category: string;
        question_order: number;
      };
      selected_option?: {
        id: string;
        option_label: string;
        option_text: string;
      };
    }
  >;
  violations: ViolationLog[];
}

export interface DashboardMetrics {
  totalAttempts: number;
  cleanAttempts: number;
  flaggedAttempts: number;
  totalViolations: number;
}

export interface ExtensionExamResult {
  sessionId: string;
  status: ExamSessionStatus;
  score: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredCount: number;
  totalQuestions: number;
  violationCount: number;
  startedAt: string | null;
  endedAt: string | null;
  durationSeconds: number;
  terminationReason: string | null;
}

export interface LocalExamSessionState {
  sessionId: string;
  student: Student;
  certification: Certification;
  status: ExamSessionStatus;
  currentQuestionIndex: number;
  selectedAnswers: Record<string, string>; // question_id -> option_id
  violationCount: number;
  violations: ViolationLog[];
  startedAt: string | null; // ISO timestamp
  endedAt: string | null; // ISO timestamp
  pausedAt: string | null; // ISO timestamp while fullscreen overlay is active
  totalPausedMs: number;
  examTabId: number | null;
  examWindowId: number | null;
  terminationReason: string | null;
  result: ExtensionExamResult | null;
  lastSyncedAt: string | null;
}
