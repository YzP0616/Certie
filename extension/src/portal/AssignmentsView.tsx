import React, { useState } from 'react';
import {
  Award,
  Calendar,
  ExternalLink,
  FileUp,
  Loader2,
  LogOut,
  PlayCircle,
  RefreshCw,
  Shield,
  User,
} from 'lucide-react';
import {
  BRAND_TAGLINE,
  MONITORING_POLICY_META,
  PLATFORM_META,
  type Profile,
  type StudentAssignmentItem,
} from '@certie/shared';
import { CertieLogo } from '../components/CertieLogo';
import { StatusBadge } from '../components/StatusBadge';
import { EvidenceModal } from './EvidenceModal';

interface AssignmentsViewProps {
  student: Profile;
  assignments: StudentAssignmentItem[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSelectForMonitoring: (item: StudentAssignmentItem) => void;
  onEvidenceUpdated: () => void;
  onSignOut: () => void;
}

export const AssignmentsView: React.FC<AssignmentsViewProps> = ({
  student,
  assignments,
  loading,
  error,
  onRefresh,
  onSelectForMonitoring,
  onEvidenceUpdated,
  onSignOut,
}) => {
  const [evidenceTarget, setEvidenceTarget] = useState<StudentAssignmentItem | null>(null);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <CertieLogo size={38} subtitle={BRAND_TAGLINE} lightText />

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 rounded-full bg-slate-800 border border-slate-700 px-3.5 py-1.5 text-xs">
              <User className="w-3.5 h-3.5 text-cyan-400" />
              <span className="font-semibold">{student.full_name}</span>
              <span className="text-slate-400">
                ({student.student_id} • {student.section})
              </span>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Switch Student
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Assigned External Certifications
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Open an assigned course through Certie to monitor your session, then submit
              completion evidence for instructor verification.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="self-start inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold px-4 py-2 shadow-sm"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            Refresh
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {error}
          </div>
        )}

        {loading && assignments.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            Loading your assigned certifications...
          </div>
        ) : assignments.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
            <Award className="w-10 h-10 text-slate-300 mx-auto" />
            <h2 className="text-base font-bold text-slate-800">
              No Published Assignments Found
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              No published external certifications are currently assigned to section{' '}
              <strong>{student.section}</strong>. Ask your instructor to publish an
              assignment or verify your section code.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {assignments.map((item) => {
              const { certification, enrollment, latestSession, evidence } = item;
              const platformMeta = PLATFORM_META[certification.platform];
              const policyMeta = MONITORING_POLICY_META[certification.monitoring_policy];

              return (
                <article
                  key={enrollment.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-md bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold">
                        {platformMeta.label}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge kind="enrollment" value={enrollment.enrollment_status} />
                        {evidence && (
                          <StatusBadge
                            kind="verification"
                            value={evidence.verification_status}
                          />
                        )}
                      </div>
                    </div>

                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        {certification.title}
                      </h2>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {certification.description}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 flex items-center gap-1">
                          <Shield className="w-3.5 h-3.5 text-blue-600" /> Policy
                        </span>
                        <span className="font-semibold text-slate-800">
                          {policyMeta.label}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" /> Deadline
                        </span>
                        <span className="font-medium text-slate-800">
                          {certification.deadline
                            ? new Date(certification.deadline).toLocaleDateString()
                            : 'No deadline'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 shrink-0">Course URL</span>
                        <span className="font-mono text-[11px] text-blue-700 truncate">
                          {certification.external_url}
                        </span>
                      </div>
                      {latestSession && (
                        <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                          <span className="text-slate-500">Latest Session</span>
                          <StatusBadge kind="session" value={latestSession.status} />
                        </div>
                      )}
                    </div>

                    {evidence?.verification_notes && (
                      <div
                        className={`rounded-xl border p-3 text-xs ${
                          evidence.verification_status === 'REJECTED'
                            ? 'bg-red-50 border-red-200 text-red-900'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        }`}
                      >
                        <span className="font-bold">Instructor Note: </span>
                        {evidence.verification_notes}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onSelectForMonitoring(item)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 px-3.5 shadow-sm transition-colors"
                    >
                      {latestSession &&
                      (latestSession.status === 'ACTIVE' ||
                        latestSession.status === 'PAUSED') ? (
                        <>
                          <PlayCircle className="w-4 h-4" />
                          Resume Monitored Session
                        </>
                      ) : (
                        <>
                          <ExternalLink className="w-4 h-4" />
                          Open Course via Certie
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setEvidenceTarget(item)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold py-2.5 px-3.5 transition-colors"
                    >
                      <FileUp className="w-4 h-4 text-blue-600" />
                      {evidence ? 'Update Evidence' : 'Submit Evidence'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {evidenceTarget && (
        <EvidenceModal
          item={evidenceTarget}
          studentProfileId={student.id}
          onClose={() => setEvidenceTarget(null)}
          onSubmitted={() => {
            setEvidenceTarget(null);
            onEvidenceUpdated();
          }}
        />
      )}
    </div>
  );
};
