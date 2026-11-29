import type {
  CertificationStatus,
  EnrollmentStatus,
  ExternalPlatform,
  MonitoringEventType,
  MonitoringPolicyType,
  MonitoringSessionStatus,
  VerificationStatus,
} from '../types/index';

export const BRAND_NAME = 'Certie';
export const BRAND_TITLE = 'Certie: External Certification Monitoring System';
export const BRAND_TAGLINE = 'Secure. Monitor. Certify.';

export const DEFAULT_ASSESSMENT_VIOLATION_THRESHOLD = 3;
export const DEFAULT_COURSE_VIOLATION_THRESHOLD = 10;
export const VIOLATION_COOLDOWN_MS = 2500;
export const URL_LOG_COOLDOWN_MS = 3000;
export const MAX_EVIDENCE_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export const READINESS_ACKNOWLEDGEMENTS = [
  'I understand that Certie monitors browser activity only during an active certification session.',
  'I understand that visited URLs/domains, tab switches, and window focus changes during the session are logged.',
  'I understand that fullscreen state and restricted actions are monitored when Assessment Monitoring is active.',
  'I understand that Certie does not read private third-party platform grades or lesson progress automatically.',
  'I understand that I must submit my completion evidence (certificate URL or file) for instructor verification.',
  'I agree to follow the assigned monitoring policy and academic integrity guidelines.',
] as const;

export const PLATFORM_META: Record<
  ExternalPlatform,
  {
    label: string;
    shortLabel: string;
    badgeTone: 'blue' | 'cyan' | 'indigo' | 'slate';
    defaultDomains: string[];
  }
> = {
  CISCO_NETACAD: {
    label: 'Cisco Networking Academy',
    shortLabel: 'Cisco NetAcad',
    badgeTone: 'blue',
    defaultDomains: ['netacad.com', 'skillsforall.com', 'credly.com'],
  },
  IBM_SKILLSBUILD: {
    label: 'IBM SkillsBuild',
    shortLabel: 'IBM SkillsBuild',
    badgeTone: 'indigo',
    defaultDomains: ['skillsbuild.org', 'yourlearning.ibm.com', 'credly.com'],
  },
  WORKATO_ACADEMY: {
    label: 'Workato Academy',
    shortLabel: 'Workato Academy',
    badgeTone: 'cyan',
    defaultDomains: ['academy.workato.com', 'workato.com', 'verify.skilljar.com'],
  },
  OTHER: {
    label: 'Other External Platform',
    shortLabel: 'External Course',
    badgeTone: 'slate',
    defaultDomains: [],
  },
};

export const MONITORING_POLICY_META: Record<
  MonitoringPolicyType,
  {
    label: string;
    summary: string;
    defaultThreshold: number;
    defaultAutoTerminate: boolean;
  }
> = {
  COURSE: {
    label: 'Course Monitoring',
    summary:
      'Logs navigation, allowed domains, and tab switches for instructor review without auto-terminating sessions for ordinary tab switches.',
    defaultThreshold: DEFAULT_COURSE_VIOLATION_THRESHOLD,
    defaultAutoTerminate: false,
  },
  ASSESSMENT: {
    label: 'Assessment Monitoring',
    summary:
      'Enforces stricter rules for tab switches, off-domain navigation, and fullscreen exits, with configurable automatic termination.',
    defaultThreshold: DEFAULT_ASSESSMENT_VIOLATION_THRESHOLD,
    defaultAutoTerminate: true,
  },
};

export const EVENT_META: Record<
  MonitoringEventType,
  { label: string; defaultDescription: string; category: 'lifecycle' | 'navigation' | 'integrity' }
> = {
  SESSION_START: {
    label: 'Session Started',
    defaultDescription: 'Student started the monitored external certification session.',
    category: 'lifecycle',
  },
  SESSION_END: {
    label: 'Session Ended',
    defaultDescription: 'Student ended the monitored certification session.',
    category: 'lifecycle',
  },
  URL_NAVIGATION: {
    label: 'URL Navigation',
    defaultDescription: 'Navigated to a URL during the active session.',
    category: 'navigation',
  },
  ALLOWED_DOMAIN_VISIT: {
    label: 'Allowed Course Domain',
    defaultDescription: 'Visited an approved external learning platform domain.',
    category: 'navigation',
  },
  OFF_DOMAIN_NAVIGATION: {
    label: 'Off-Domain Navigation',
    defaultDescription: 'Navigated outside the assigned course and allowed domains.',
    category: 'integrity',
  },
  TAB_SWITCH: {
    label: 'Tab Switch',
    defaultDescription: 'Student switched away from the monitored course tab.',
    category: 'integrity',
  },
  WINDOW_BLUR: {
    label: 'Window Focus Lost',
    defaultDescription: 'Monitored browser window lost active focus.',
    category: 'integrity',
  },
  FULLSCREEN_EXIT: {
    label: 'Fullscreen Exited',
    defaultDescription: 'Browser window exited required fullscreen mode.',
    category: 'integrity',
  },
  COPY_ATTEMPT: {
    label: 'Copy / Cut Attempt',
    defaultDescription: 'Restricted clipboard copy or cut attempt detected.',
    category: 'integrity',
  },
  PASTE_ATTEMPT: {
    label: 'Paste Attempt',
    defaultDescription: 'Restricted clipboard paste attempt detected.',
    category: 'integrity',
  },
  SHORTCUT_ATTEMPT: {
    label: 'Restricted Shortcut',
    defaultDescription: 'Restricted keyboard or developer-tools shortcut detected.',
    category: 'integrity',
  },
};

export const SESSION_STATUS_META: Record<
  MonitoringSessionStatus,
  { label: string; tone: 'info' | 'warning' | 'success' | 'danger' | 'neutral' }
> = {
  READY: { label: 'Ready', tone: 'neutral' },
  ACTIVE: { label: 'Active', tone: 'info' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  ENDED: { label: 'Ended', tone: 'success' },
  FLAGGED: { label: 'Flagged', tone: 'danger' },
};

export const CERTIFICATION_STATUS_META: Record<
  CertificationStatus,
  { label: string; tone: 'info' | 'warning' | 'success' | 'danger' | 'neutral' }
> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  PUBLISHED: { label: 'Published', tone: 'success' },
  ARCHIVED: { label: 'Archived', tone: 'warning' },
};

export const ENROLLMENT_STATUS_META: Record<
  EnrollmentStatus,
  { label: string; tone: 'info' | 'warning' | 'success' | 'danger' | 'neutral' }
> = {
  ASSIGNED: { label: 'Assigned', tone: 'neutral' },
  IN_PROGRESS: { label: 'In Progress', tone: 'info' },
  COMPLETED: { label: 'Course Completed', tone: 'success' },
};

export const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { label: string; tone: 'info' | 'warning' | 'success' | 'danger' | 'neutral' }
> = {
  PENDING: { label: 'Pending Review', tone: 'warning' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
};
