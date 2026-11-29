export type UserRole = 'INSTRUCTOR' | 'STUDENT';

export type ExternalPlatform =
  | 'CISCO_NETACAD'
  | 'IBM_SKILLSBUILD'
  | 'WORKATO_ACADEMY'
  | 'OTHER';

export type MonitoringPolicyType = 'COURSE' | 'ASSESSMENT';

export type CertificationStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type EnrollmentStatus = 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED';

export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export type MonitoringSessionStatus =
  | 'READY'
  | 'ACTIVE'
  | 'PAUSED'
  | 'ENDED'
  | 'FLAGGED';

export type MonitoringEventType =
  | 'SESSION_START'
  | 'SESSION_END'
  | 'URL_NAVIGATION'
  | 'ALLOWED_DOMAIN_VISIT'
  | 'OFF_DOMAIN_NAVIGATION'
  | 'TAB_SWITCH'
  | 'WINDOW_BLUR'
  | 'FULLSCREEN_EXIT'
  | 'COPY_ATTEMPT'
  | 'PASTE_ATTEMPT'
  | 'SHORTCUT_ATTEMPT';

export interface Profile {
  id: string;
  auth_user_id: string | null;
  role: UserRole;
  student_id: string | null;
  full_name: string;
  section: string | null;
  email: string | null;
  created_at: string;
}

export interface Certification {
  id: string;
  instructor_id: string | null;
  title: string;
  description: string;
  platform: ExternalPlatform;
  external_url: string;
  allowed_domains: string[];
  monitoring_policy: MonitoringPolicyType;
  violation_threshold: number;
  auto_terminate: boolean;
  deadline: string | null;
  status: CertificationStatus;
  tracking_token?: string | null;
  tracking_active?: boolean;
  tracking_created_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Enrollment {
  id: string;
  certification_id: string;
  student_profile_id: string;
  assigned_section: string | null;
  enrollment_status: EnrollmentStatus;
  assigned_at: string;
  completed_at: string | null;
  created_at: string;
}

export interface MonitoringSession {
  id: string;
  enrollment_id: string;
  student_profile_id: string;
  certification_id: string;
  policy_snapshot: MonitoringPolicyType;
  status: MonitoringSessionStatus;
  started_at: string | null;
  ended_at: string | null;
  total_monitored_seconds: number;
  violation_count: number;
  urls_visited: string[];
  termination_reason: string | null;
  created_at: string;
}

export interface MonitoringEvent {
  id: string;
  session_id: string;
  client_event_id?: string | null;
  event_type: MonitoringEventType;
  is_violation: boolean;
  description: string;
  target_url: string | null;
  sequence_number: number | null;
  occurred_at: string;
  created_at: string;
}

export interface CompletionEvidence {
  id: string;
  enrollment_id: string;
  student_profile_id: string;
  certification_id: string;
  certificate_url: string | null;
  evidence_file_name: string | null;
  evidence_file_mime: string | null;
  evidence_file_data: string | null;
  completion_notes: string | null;
  completed_on: string | null;
  verification_status: VerificationStatus;
  verified_by: string | null;
  verification_notes: string | null;
  verified_at: string | null;
  submitted_at: string;
  updated_at: string;
}

export interface StudentAssignmentItem {
  enrollment: Enrollment;
  certification: Certification;
  latestSession: MonitoringSession | null;
  evidence: CompletionEvidence | null;
}

export interface MonitoringSessionWithRelations extends MonitoringSession {
  student: Profile;
  certification: Certification;
  enrollment: Enrollment;
  evidence: CompletionEvidence | null;
}

export interface MonitoringSessionDetail extends MonitoringSessionWithRelations {
  events: MonitoringEvent[];
}

export interface EnrollmentMonitoringRow {
  enrollment: Enrollment;
  student: Profile;
  certification: Certification;
  latestSession: MonitoringSession | null;
  totalMonitoredSeconds: number;
  totalViolations: number;
  evidence: CompletionEvidence | null;
}

export interface DashboardMetrics {
  totalEnrollments: number;
  activeSessions: number;
  flaggedSessions: number;
  pendingVerifications: number;
  verifiedCompletions: number;
  totalViolations: number;
}

export interface QueuedMonitoringEvent {
  clientEventId: string;
  sessionId: string;
  eventType: MonitoringEventType;
  isViolation: boolean;
  description: string;
  targetUrl: string | null;
  occurredAt: string;
}

export interface LocalMonitoringState {
  student: Profile | null;
  activeSession: MonitoringSession | null;
  activeEnrollment: Enrollment | null;
  activeCertification: Certification | null;
  events: MonitoringEvent[];
  queuedEvents: QueuedMonitoringEvent[];
  courseTabId: number | null;
  portalTabId: number | null;
  windowId: number | null;
  requireFullscreen: boolean;
  pausedAt: string | null;
  totalPausedMs: number;
  lastSyncedAt: string | null;
}

export interface TrackingAssignmentPublicInfo {
  certificationId: string;
  title: string;
  description: string;
  platform: ExternalPlatform;
  monitoringPolicy: MonitoringPolicyType;
  violationThreshold: number;
  autoTerminate: boolean;
  deadline: string | null;
  allowedDomains: string[];
}
