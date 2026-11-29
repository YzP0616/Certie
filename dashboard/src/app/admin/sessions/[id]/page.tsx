import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  AlertOctagon,
  ArrowLeft,
  Award,
  CheckCircle2,
  Globe,
  ShieldAlert,
  User,
} from 'lucide-react';
import {
  EVENT_META,
  MONITORING_POLICY_META,
  PLATFORM_META,
  isUrlAllowedForDomains,
} from '@certie/shared';
import { AdminShell } from '@/components/AdminShell';
import { EvidenceReviewCard } from '@/components/EvidenceReviewCard';
import { StatusBadge } from '@/components/StatusBadge';
import { getInstructorSession } from '@/lib/auth';
import { fetchMonitoringSessionDetail } from '@/lib/queries';

export const dynamic = 'force-dynamic';

function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  return `${mins}m ${secs}s`;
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
  const detail = await fetchMonitoringSessionDetail(id, session.instructorProfileId);
  if (!detail) {
    notFound();
  }

  const policyMeta = MONITORING_POLICY_META[detail.policy_snapshot];
  const platformMeta = PLATFORM_META[detail.certification.platform];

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
              Back to Student Monitoring
            </Link>
            <h1 className="text-2xl font-bold text-slate-900">
              Monitoring Session Audit
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="enrollment" value={detail.enrollment.enrollment_status} />
            <StatusBadge kind="session" value={detail.status} />
          </div>
        </div>

        {detail.status === 'FLAGGED' && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 flex items-start gap-3 text-sm text-red-900">
            <AlertOctagon className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Session Flagged Under Assessment Monitoring</p>
              {detail.termination_reason && (
                <p className="text-xs mt-0.5">{detail.termination_reason}</p>
              )}
            </div>
          </div>
        )}

        {/* Metadata Cards */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <User className="w-4 h-4 text-blue-600" />
              Student Information
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Full Name</dt>
                <dd className="font-semibold text-slate-900">
                  {detail.student.full_name}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Student ID</dt>
                <dd className="font-mono font-semibold text-slate-900">
                  {detail.student.student_id}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Section</dt>
                <dd className="font-semibold text-slate-900">{detail.student.section}</dd>
              </div>
            </dl>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <Award className="w-4 h-4 text-cyan-600" />
              External Certification
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Title</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  {detail.certification.title}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Platform</dt>
                <dd className="font-semibold text-blue-700">{platformMeta.label}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Policy</dt>
                <dd className="font-semibold text-slate-900">{policyMeta.label}</dd>
              </div>
            </dl>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <ShieldAlert className="w-4 h-4 text-blue-600" />
              Session Telemetry
            </h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Duration</dt>
                <dd className="font-mono font-bold text-slate-900">
                  {formatDuration(detail.total_monitored_seconds)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Violations</dt>
                <dd
                  className={`font-bold ${
                    detail.violation_count > 0 ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {detail.violation_count}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Start Time</dt>
                <dd className="text-xs text-slate-700">
                  {detail.started_at
                    ? new Date(detail.started_at).toLocaleString()
                    : '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">End Time</dt>
                <dd className="text-xs text-slate-700">
                  {detail.ended_at ? new Date(detail.ended_at).toLocaleString() : 'Active'}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* External URLs Visited */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Globe className="w-4 h-4 text-blue-600" />
            External URLs Visited ({detail.urls_visited.length})
          </h2>
          {detail.urls_visited.length === 0 ? (
            <p className="text-sm text-slate-500">No external URLs recorded yet.</p>
          ) : (
            <ul className="space-y-2">
              {detail.urls_visited.map((u) => {
                const allowed = isUrlAllowedForDomains(
                  u,
                  detail.certification.allowed_domains ?? []
                );
                return (
                  <li
                    key={u}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-mono text-slate-800 break-all">{u}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold border shrink-0 ${
                        allowed
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {allowed ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" /> Allowed Domain
                        </>
                      ) : (
                        'Off-Domain URL'
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Chronological Event Audit Trail */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Chronological Event Timeline
            </h2>
            <span className="text-xs font-semibold text-slate-500">
              {detail.events.length} event{detail.events.length === 1 ? '' : 's'}
            </span>
          </div>

          {detail.events.length === 0 ? (
            <p className="text-sm text-slate-500">No monitoring events logged.</p>
          ) : (
            <ol className="relative border-l-2 border-slate-200 ml-3 space-y-4 pl-6 py-1">
              {detail.events.map((evt) => {
                const meta = EVENT_META[evt.event_type];
                return (
                  <li key={evt.id} className="relative">
                    <span
                      className={`absolute -left-[31px] top-0.5 w-4 h-4 rounded-full border-2 border-white shadow ${
                        evt.is_violation
                          ? 'bg-red-600'
                          : evt.event_type === 'SESSION_START' ||
                            evt.event_type === 'SESSION_END'
                          ? 'bg-blue-600'
                          : 'bg-emerald-500'
                      }`}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-slate-500">
                        {new Date(evt.occurred_at).toLocaleTimeString()}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          evt.is_violation
                            ? 'bg-red-100 text-red-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {evt.is_violation && evt.sequence_number
                          ? `Violation #${evt.sequence_number} • `
                          : ''}
                        {meta?.label ?? evt.event_type}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-1">
                      {evt.description}
                    </p>
                    {evt.target_url && (
                      <p className="text-xs font-mono text-slate-500 mt-0.5 break-all">
                        {evt.target_url}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Completion Evidence Verification */}
        {detail.evidence && <EvidenceReviewCard evidence={detail.evidence} />}
      </div>
    </AdminShell>
  );
}
