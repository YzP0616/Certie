import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  AlertOctagon,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  PlayCircle,
  ShieldAlert,
  User,
  XCircle,
} from 'lucide-react';
import { MAX_VIOLATIONS, VIOLATION_META } from '@certie/shared';
import { AdminShell } from '@/components/AdminShell';
import { StatusBadge } from '@/components/StatusBadge';
import { getInstructorSession } from '@/lib/auth';
import { fetchSessionDetail } from '@/lib/queries';

export const dynamic = 'force-dynamic';

function formatDuration(startedAt: string | null, endedAt: string | null): string {
  if (!startedAt) return 'Not started';
  const start = Date.parse(startedAt);
  const end = endedAt ? Date.parse(endedAt) : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return '—';
  const totalSec = Math.round((end - start) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}m ${secs}s`;
}

function formatTimestamp(ts: string | null): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleString();
}

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getInstructorSession();
  if (!session) {
    redirect('/');
  }

  const { id } = await params;
  const detail = await fetchSessionDetail(id);
  if (!detail) {
    notFound();
  }

  const outcomeBanner =
    detail.status === 'FLAGGED'
      ? {
          bg: 'bg-red-50 border-red-200 text-red-900',
          icon: <AlertOctagon className="w-5 h-5 text-red-600 shrink-0" />,
          label: 'Automatic Termination (3 Violations Reached)',
        }
      : detail.status === 'TIMED_OUT'
      ? {
          bg: 'bg-amber-50 border-amber-200 text-amber-900',
          icon: <Clock className="w-5 h-5 text-amber-600 shrink-0" />,
          label: 'Time Expiration (Auto-Submitted at Time Limit)',
        }
      : detail.status === 'COMPLETED'
      ? {
          bg: 'bg-emerald-50 border-emerald-200 text-emerald-900',
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
          label: 'Normal Submission by Student',
        }
      : {
          bg: 'bg-blue-50 border-blue-200 text-blue-900',
          icon: <PlayCircle className="w-5 h-5 text-blue-600 shrink-0" />,
          label: `Session Currently ${detail.status}`,
        };

  return (
    <AdminShell instructorLabel={session.label} authMode={session.mode}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Monitoring Overview
            </Link>
            <h1 className="text-2xl font-bold text-slate-900">
              Examination Session Audit
            </h1>
          </div>

          <StatusBadge status={detail.status} />
        </div>

        {/* Submission / Termination Mode Banner */}
        <div
          className={`rounded-2xl border p-4 flex items-start gap-3 text-sm ${outcomeBanner.bg}`}
        >
          {outcomeBanner.icon}
          <div>
            <p className="font-bold">{outcomeBanner.label}</p>
            {detail.termination_reason && (
              <p className="mt-0.5 text-xs opacity-90">{detail.termination_reason}</p>
            )}
          </div>
        </div>

        {/* Student / Certification / Session Cards */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Student Information */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <User className="w-4 h-4 text-blue-600" />
              Student Information
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Full Name</dt>
                <dd className="font-semibold text-slate-900">
                  {detail.student?.full_name}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Student ID</dt>
                <dd className="font-mono font-semibold text-slate-900">
                  {detail.student?.student_id}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Section</dt>
                <dd className="font-semibold text-slate-900">
                  {detail.student?.section}
                </dd>
              </div>
            </dl>
          </div>

          {/* Certification Information */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <Award className="w-4 h-4 text-cyan-600" />
              Certification Information
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Title</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  {detail.certification?.title}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Questions</dt>
                <dd className="font-semibold text-slate-900">
                  {detail.certification?.total_questions}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Allowed Duration</dt>
                <dd className="font-semibold text-slate-900">
                  {detail.certification?.duration_minutes} minutes
                </dd>
              </div>
            </dl>
          </div>

          {/* Session Metrics */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <ShieldAlert className="w-4 h-4 text-blue-600" />
              Session Summary
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Score</dt>
                <dd className="font-bold text-slate-900">
                  {detail.score !== null ? `${detail.score}%` : 'Pending'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Violations</dt>
                <dd
                  className={`font-bold ${
                    detail.violation_count >= 3
                      ? 'text-red-700'
                      : detail.violation_count > 0
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {detail.violation_count} / {MAX_VIOLATIONS}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Duration</dt>
                <dd className="font-mono text-xs font-semibold text-slate-900">
                  {formatDuration(detail.started_at, detail.ended_at)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Started</dt>
                <dd className="text-xs text-slate-700">
                  {formatTimestamp(detail.started_at)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Ended</dt>
                <dd className="text-xs text-slate-700">
                  {formatTimestamp(detail.ended_at)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Session ID</dt>
                <dd className="font-mono text-[11px] text-slate-500 truncate max-w-[170px]">
                  {detail.id}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Chronological Audit Trail */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Chronological Audit Trail
            </h2>
            <span className="text-xs font-semibold text-slate-500">
              {detail.violations.length} violation event
              {detail.violations.length === 1 ? '' : 's'}
            </span>
          </div>

          <ol className="relative border-l-2 border-slate-200 ml-3 space-y-5 pl-6 py-1">
            {detail.started_at && (
              <li className="relative">
                <span className="absolute -left-[31px] top-0.5 w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow" />
                <div className="text-xs font-mono text-slate-500">
                  {new Date(detail.started_at).toLocaleTimeString()}
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  Examination Started
                </div>
                <p className="text-xs text-slate-600">
                  Fullscreen mode verified and countdown timer initiated.
                </p>
              </li>
            )}

            {detail.violations.length === 0 ? (
              <li className="relative">
                <span className="absolute -left-[31px] top-0.5 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white shadow" />
                <div className="text-sm font-semibold text-emerald-800">
                  No integrity violations recorded
                </div>
                <p className="text-xs text-slate-500">
                  Session remained compliant with all browser monitoring rules.
                </p>
              </li>
            ) : (
              detail.violations.map((v) => {
                const meta = VIOLATION_META[v.violation_type];
                return (
                  <li key={v.id} className="relative">
                    <span
                      className={`absolute -left-[31px] top-0.5 w-4 h-4 rounded-full border-2 border-white shadow ${
                        v.sequence_number >= 3 ? 'bg-red-600' : 'bg-amber-500'
                      }`}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-slate-500">
                        {new Date(v.occurred_at).toLocaleTimeString()}
                      </span>
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        #{v.sequence_number} {meta?.label ?? v.violation_type}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-1">
                      {v.description}
                    </p>
                  </li>
                );
              })
            )}

            {detail.ended_at && (
              <li className="relative">
                <span
                  className={`absolute -left-[31px] top-0.5 w-4 h-4 rounded-full border-2 border-white shadow ${
                    detail.status === 'FLAGGED'
                      ? 'bg-red-600'
                      : detail.status === 'TIMED_OUT'
                      ? 'bg-amber-500'
                      : 'bg-emerald-600'
                  }`}
                />
                <div className="text-xs font-mono text-slate-500">
                  {new Date(detail.ended_at).toLocaleTimeString()}
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  {detail.status === 'FLAGGED'
                    ? 'Examination Automatically Terminated'
                    : detail.status === 'TIMED_OUT'
                    ? 'Time Limit Reached — Auto-Submitted'
                    : 'Examination Submitted'}
                </div>
                {detail.termination_reason && (
                  <p className="text-xs text-slate-600">{detail.termination_reason}</p>
                )}
              </li>
            )}
          </ol>
        </section>

        {/* Recorded Student Answers */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Submitted Answers ({detail.answers.length} /{' '}
            {detail.certification?.total_questions ?? 10})
          </h2>

          {detail.answers.length === 0 ? (
            <p className="text-sm text-slate-500">No answers recorded for this session.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {detail.answers.map((ans) => (
                <div
                  key={ans.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                        Q{ans.question?.question_order ?? '?'}
                      </span>
                      <span className="text-xs text-slate-500">
                        {ans.question?.category}
                      </span>
                    </div>
                    <p className="font-medium text-slate-900">
                      {ans.question?.question_text}
                    </p>
                    <p className="text-xs text-slate-600">
                      Selected:{' '}
                      <strong>
                        {ans.selected_option?.option_label}.{' '}
                        {ans.selected_option?.option_text}
                      </strong>
                    </p>
                  </div>

                  <div className="shrink-0">
                    {ans.is_correct === true ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                      </span>
                    ) : ans.is_correct === false ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                        <XCircle className="w-3.5 h-3.5" /> Incorrect
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                        Pending Grade
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
