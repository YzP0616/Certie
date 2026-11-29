import React from 'react';
import {
  CERTIFICATION_STATUS_META,
  ENROLLMENT_STATUS_META,
  SESSION_STATUS_META,
  VERIFICATION_STATUS_META,
} from '@certie/shared';

type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const TONE_MAP: Record<BadgeTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  info: 'bg-blue-50 text-blue-700 border-blue-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
};

interface StatusBadgeProps {
  kind: 'session' | 'enrollment' | 'verification' | 'certification';
  value: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ kind, value }) => {
  const map =
    kind === 'session'
      ? SESSION_STATUS_META
      : kind === 'enrollment'
      ? ENROLLMENT_STATUS_META
      : kind === 'verification'
      ? VERIFICATION_STATUS_META
      : CERTIFICATION_STATUS_META;

  const meta = (map as Record<string, { label: string; tone: BadgeTone }>)[value] ?? {
    label: value,
    tone: 'neutral' as BadgeTone,
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
        TONE_MAP[meta.tone]
      }`}
    >
      {meta.label}
    </span>
  );
};
