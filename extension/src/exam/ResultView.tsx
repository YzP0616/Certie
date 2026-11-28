import React, { useEffect } from 'react';
import {
  AlertOctagon,
  Award,
  CheckCircle2,
  Clock,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  BRAND_TAGLINE,
  MAX_VIOLATIONS,
  VIOLATION_META,
  type LocalExamSessionState,
} from '@certie/shared';
import { CertieLogo } from '../components/CertieLogo';
import { StatusBadge } from '../components/StatusBadge';

interface ResultViewProps {
  sessionState: LocalExamSessionState;
  onStartNewExam: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export const ResultView: React.FC<ResultViewProps> = ({
  sessionState,
  onStartNewExam,
}) => {
  useEffect(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {
        // Ignore if already exited
      });
    }
  }, []);

  const result = sessionState.result;
  const status = sessionState.status;

  const isFlagged = status === 'FLAGGED';
  const isTimedOut = status === 'TIMED_OUT';

  const bannerConfig = isFlagged
    ? {
        bg: 'bg-red-50 border-red-200',
        iconBg: 'bg-red-100 text-red-600',
        icon: <AlertOctagon className="w-7 h-7" />,
        title: 'Examination Automatically Terminated',
        subtitle:
          'Your examination was automatically submitted after reaching the maximum number of recorded violations.',
        titleColor: 'text-red-900',
      }
    : isTimedOut
    ? {
        bg: 'bg-amber-50 border-amber-200',
        iconBg: 'bg-amber-100 text-amber-600',
        icon: <Clock className="w-7 h-7" />,
        title: 'Time Limit Reached',
        subtitle:
          'Your examination time limit expired and your saved answers were automatically submitted.',
        titleColor: 'text-amber-900',
      }
    : {
        bg: 'bg-emerald-50 border-emerald-200',
        iconBg: 'bg-emerald-100 text-emerald-600',
        icon: <CheckCircle2 className="w-7 h-7" />,
        title: 'Examination Submitted Successfully',
        subtitle:
          'Your responses have been recorded and graded. You may review your summary below.',
        titleColor: 'text-emerald-900',
      };

  const totalQuestions = result?.totalQuestions ?? sessionState.certification.total_questions;
  const correctAnswers = result?.correctAnswers ?? 0;
  const incorrectAnswers = result?.incorrectAnswers ?? 0;
  const unansweredCount = result?.unansweredCount ?? 0;
  const score = result?.score ?? 0;
  const durationSeconds = result?.durationSeconds ?? 0;
  const submittedAt = sessionState.endedAt
    ? new Date(sessionState.endedAt).toLocaleString()
    : 'Just now';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <CertieLogo size={38} subtitle={BRAND_TAGLINE} lightText />
          <StatusBadge status={status} />
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Status Banner */}
        <section
          className={`rounded-2xl border p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 ${bannerConfig.bg}`}
        >
          <div className={`p-3 rounded-xl shrink-0 ${bannerConfig.iconBg}`}>
            {bannerConfig.icon}
          </div>
          <div className="flex-1">
            <h1 className={`text-xl font-bold ${bannerConfig.titleColor}`}>
              {bannerConfig.title}
            </h1>
            <p className="text-sm text-slate-700 mt-1">{bannerConfig.subtitle}</p>
            {sessionState.terminationReason && (
              <p className="text-xs font-semibold text-slate-700 mt-2">
                Reason: {sessionState.terminationReason}
              </p>
            )}
          </div>
        </section>

        {/* Score & Breakdown */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
              <Award className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Final Score
            </p>
            <div className="text-4xl font-extrabold text-slate-900 mt-1">{score}%</div>
            <p className="text-xs text-slate-500 mt-1">
              {correctAnswers} of {totalQuestions} correct
            </p>
          </div>

          <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3.5">
              <div className="text-xs text-emerald-700 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Correct
              </div>
              <div className="text-2xl font-bold text-emerald-800 mt-1">
                {correctAnswers}
              </div>
            </div>

            <div className="rounded-xl bg-red-50/70 border border-red-100 p-3.5">
              <div className="text-xs text-red-700 font-medium flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" /> Incorrect
              </div>
              <div className="text-2xl font-bold text-red-800 mt-1">
                {incorrectAnswers}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="text-xs text-slate-600 font-medium">Unanswered</div>
              <div className="text-2xl font-bold text-slate-800 mt-1">
                {unansweredCount}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="text-xs text-slate-600 font-medium">Duration</div>
              <div className="text-base font-bold text-slate-900 mt-1">
                {formatDuration(durationSeconds)}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="text-xs text-slate-600 font-medium flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" /> Violations
              </div>
              <div
                className={`text-base font-bold mt-1 ${
                  sessionState.violationCount > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {sessionState.violationCount} / {MAX_VIOLATIONS}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="text-xs text-slate-600 font-medium">Total Questions</div>
              <div className="text-base font-bold text-slate-900 mt-1">
                {totalQuestions}
              </div>
            </div>
          </div>
        </section>

        {/* Student & Session Metadata */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Session Record</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Student Name</span>
              <span className="font-semibold text-slate-900">
                {sessionState.student.full_name}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Student ID</span>
              <span className="font-mono font-semibold text-slate-900">
                {sessionState.student.student_id}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Section</span>
              <span className="font-semibold text-slate-900">
                {sessionState.student.section}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Certification</span>
              <span className="font-semibold text-slate-900">
                {sessionState.certification.title}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Submitted At</span>
              <span className="font-medium text-slate-800">{submittedAt}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Session ID</span>
              <span className="font-mono text-xs text-slate-600">
                {sessionState.sessionId}
              </span>
            </div>
          </div>

          {sessionState.violations.length > 0 && (
            <div className="pt-3 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Recorded Monitoring Events
              </h3>
              <ul className="space-y-2">
                {sessionState.violations.map((v) => (
                  <li
                    key={v.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800">
                        #{v.sequence_number} {VIOLATION_META[v.violation_type]?.label ?? v.violation_type}
                      </span>
                      <span className="text-slate-600 ml-2">— {v.description}</span>
                    </div>
                    <span className="font-mono text-slate-500 shrink-0 ml-2">
                      {new Date(v.occurred_at).toLocaleTimeString()}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onStartNewExam}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-semibold px-4 py-2.5 shadow-sm transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Take Another Certification
          </button>
        </div>
      </main>
    </div>
  );
};
