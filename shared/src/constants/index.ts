import type { ExamSessionStatus, ViolationType } from '../types/index';

export const BRAND_NAME = 'Certie';
export const BRAND_TITLE = 'Certie: Online Certification Monitoring System';
export const BRAND_TAGLINE = 'Secure. Monitor. Certify.';

export const MAX_VIOLATIONS = 3;
export const DEFAULT_EXAM_DURATION_MINUTES = 30;
export const DEFAULT_TOTAL_QUESTIONS = 10;

// Deduplication window (ms) to prevent a single user action (e.g., switching tab
// triggering tabs.onActivated + windows.onFocusChanged + window.blur + visibilitychange)
// from recording multiple violations.
export const VIOLATION_COOLDOWN_MS = 2500;

export const READINESS_ACKNOWLEDGEMENTS = [
  'I understand that this examination uses browser-based monitoring.',
  'I understand that switching browser tabs may result in a recorded violation.',
  'I understand that fullscreen exits may result in a recorded violation.',
  'I understand that certain browser interactions may be restricted during the examination.',
  'I understand that three recorded violations will automatically terminate my examination.',
  'I agree to the examination monitoring rules.',
  'I am ready to begin.',
] as const;

export const VIOLATION_META: Record<
  ViolationType,
  { label: string; defaultDescription: string; severity: 'warning' | 'critical' }
> = {
  TAB_SWITCH: {
    label: 'Tab Switch',
    defaultDescription: 'Student switched away from the active examination tab.',
    severity: 'critical',
  },
  WINDOW_BLUR: {
    label: 'Window Focus Lost',
    defaultDescription: 'Examination browser window lost active focus.',
    severity: 'warning',
  },
  FULLSCREEN_EXIT: {
    label: 'Fullscreen Exited',
    defaultDescription: 'Student exited required fullscreen examination mode.',
    severity: 'critical',
  },
  COPY_ATTEMPT: {
    label: 'Copy Attempt',
    defaultDescription: 'Restricted clipboard copy or cut attempt detected.',
    severity: 'warning',
  },
  PASTE_ATTEMPT: {
    label: 'Paste Attempt',
    defaultDescription: 'Restricted clipboard paste attempt detected.',
    severity: 'warning',
  },
  SHORTCUT_ATTEMPT: {
    label: 'Restricted Shortcut',
    defaultDescription: 'Restricted keyboard or developer-tools shortcut detected.',
    severity: 'warning',
  },
};

export const STATUS_META: Record<
  ExamSessionStatus,
  { label: string; tone: 'info' | 'warning' | 'success' | 'danger' | 'neutral' }
> = {
  READY: { label: 'Ready', tone: 'neutral' },
  IN_PROGRESS: { label: 'In Progress', tone: 'info' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  FLAGGED: { label: 'Flagged', tone: 'danger' },
  TIMED_OUT: { label: 'Timed Out', tone: 'warning' },
};

export const SAMPLE_CERTIFICATION_TITLES = [
  'Cybersecurity Fundamentals',
  'Networking Fundamentals',
  'Information Technology Essentials',
  'Computer Hardware and Troubleshooting',
  'Database Management Fundamentals',
] as const;
