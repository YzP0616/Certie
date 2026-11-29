import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileUp,
  Globe,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Square,
  WifiOff,
} from 'lucide-react';
import {
  BRAND_TAGLINE,
  EVENT_META,
  MONITORING_POLICY_META,
  PLATFORM_META,
  type LocalMonitoringState,
  type StudentAssignmentItem,
} from '@certie/shared';
import { CertieLogo } from '../components/CertieLogo';
import { StatusBadge } from '../components/StatusBadge';
import { computeElapsedSeconds, flushMonitoringQueue } from '../monitoring/eventQueue';
import { usePortalMonitor } from '../monitoring/usePortalMonitor';
import {
  endMonitoringSessionRpc,
  startMonitoringSession,
} from '../services/monitoringService';
import { setMonitoringState } from '../services/storage';
import { EvidenceModal } from './EvidenceModal';

interface ActiveSessionViewProps {
  state: LocalMonitoringState;
  onExitToAssignments: () => void;
  onEvidenceUpdated: () => void;
}

function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(
    secs
  ).padStart(2, '0')}`;
}

export const ActiveSessionView: React.FC<ActiveSessionViewProps> = ({
  state,
  onExitToAssignments,
  onEvidenceUpdated,
}) => {
  const session = state.activeSession!;
  const cert = state.activeCertification!;
  const enrollment = state.activeEnrollment!;
  const student = state.student!;

  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [showEvidence, setShowEvidence] = useState(false);

  usePortalMonitor({
    active: session.status === 'ACTIVE',
    policy: session.policy_snapshot,
  });

  useEffect(() => {
    if (session.status !== 'ACTIVE') return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [session.status]);

  void tick;
  const elapsedSeconds = computeElapsedSeconds(state);
  const isAssessment = session.policy_snapshot === 'ASSESSMENT';
  const isEnded = session.status === 'ENDED' || session.status === 'FLAGGED';

  const focusCourseTab = async () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      await chrome.runtime.sendMessage({ type: 'CERTIE_FOCUS_COURSE_TAB' });
    } else {
      window.open(cert.external_url, '_blank', 'noopener,noreferrer');
    }
  };

  const restoreFullscreen = async () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      await chrome.runtime.sendMessage({ type: 'CERTIE_RESTORE_FULLSCREEN' });
    }
  };

  const handleSyncNow = async () => {
    setBusy(true);
    setSyncMsg(null);
    const res = await flushMonitoringQueue();
    setSyncMsg(
      res.error
        ? res.error
        : res.syncedCount > 0
        ? `Synced ${res.syncedCount} queued event(s) to backend.`
        : 'All monitoring events are up to date.'
    );
    setBusy(false);
  };

  const handlePauseOrResume = async () => {
    if (busy || isEnded) return;
    setBusy(true);
    try {
      await flushMonitoringQueue();
      if (session.status === 'ACTIVE') {
        const paused = await endMonitoringSessionRpc(
          session.id,
          'PAUSED',
          elapsedSeconds
        );
        await setMonitoringState({
          ...state,
          activeSession: paused,
          pausedAt: new Date().toISOString(),
        });
      } else {
        const resumed = await startMonitoringSession(session.id);
        const addedPause = state.pausedAt
          ? Math.max(0, Date.now() - Date.parse(state.pausedAt))
          : 0;
        await setMonitoringState({
          ...state,
          activeSession: resumed,
          pausedAt: null,
          totalPausedMs: state.totalPausedMs + addedPause,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEndSession = async () => {
    if (busy || isEnded) return;
    setBusy(true);
    try {
      await flushMonitoringQueue();
      const ended = await endMonitoringSessionRpc(session.id, 'ENDED', elapsedSeconds);
      await setMonitoringState({
        ...state,
        activeSession: ended,
        pausedAt: null,
        courseTabId: null,
        requireFullscreen: false,
      });
    } catch {
      await setMonitoringState({
        ...state,
        activeSession: {
          ...session,
          status: 'ENDED',
          ended_at: new Date().toISOString(),
          total_monitored_seconds: elapsedSeconds,
        },
        pausedAt: null,
        courseTabId: null,
        requireFullscreen: false,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveToAssignments = async () => {
    await setMonitoringState({
      ...state,
      activeSession: null,
      activeEnrollment: null,
      activeCertification: null,
      events: [],
      courseTabId: null,
      requireFullscreen: false,
      pausedAt: null,
      totalPausedMs: 0,
    });
    onExitToAssignments();
  };

  const evidenceItem: StudentAssignmentItem = {
    enrollment,
    certification: cert,
    latestSession: session,
    evidence: null,
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <CertieLogo size={34} subtitle={BRAND_TAGLINE} />
            <div className="hidden sm:block border-l border-slate-200 pl-3.5">
              <div className="text-xs font-semibold text-blue-600">
                {PLATFORM_META[cert.platform].label}
              </div>
              <div className="text-sm font-bold text-slate-900">{cert.title}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <StatusBadge kind="session" value={session.status} />

            <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 text-white px-3 py-1.5 font-mono text-sm font-bold">
              <Clock className="w-4 h-4 text-cyan-400" />
              {formatDuration(elapsedSeconds)}
            </div>

            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                session.status === 'FLAGGED'
                  ? 'bg-red-50 text-red-700 border-red-200'
                  : session.violation_count > 0
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              Violations: {session.violation_count}
              {cert.auto_terminate ? ` / ${cert.violation_threshold}` : ''}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Student-Facing Monitoring Notification Banner */}
        {session.status === 'FLAGGED' ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 flex items-start gap-3 text-red-900">
            <AlertOctagon className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold">
                Session Flagged & Automatically Terminated
              </h2>
              <p className="text-sm mt-1">
                {session.termination_reason ||
                  'Your session reached the configured Assessment Monitoring violation threshold.'}
              </p>
            </div>
          </div>
        ) : session.status === 'ENDED' ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-emerald-900">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold">Monitoring Session Ended</h2>
                <p className="text-sm mt-0.5">
                  Total monitored time: <strong>{formatDuration(elapsedSeconds)}</strong>.
                  If you completed the external course, submit your completion evidence
                  for instructor verification.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowEvidence(true)}
              className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2.5"
            >
              <FileUp className="w-4 h-4" />
              Submit Completion Evidence
            </button>
          </div>
        ) : (
          <div
            className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm ${
              isAssessment
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {isAssessment ? (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              )}
              <div>
                <span className="font-bold">
                  {MONITORING_POLICY_META[session.policy_snapshot].label} Active:{' '}
                </span>
                {isAssessment
                  ? `Fullscreen, tab switches, and off-domain visits are strictly tracked (${session.violation_count}/${cert.violation_threshold}).`
                  : 'Browser navigation and tab activity are logged for instructor review without auto-terminating for ordinary tab switches.'}
              </div>
            </div>

            {isAssessment && (
              <button
                type="button"
                onClick={restoreFullscreen}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3 py-1.5"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Fullscreen Window
              </button>
            )}
          </div>
        )}

        {/* Action Controls + Sync Status */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            {!isEnded && (
              <>
                <button
                  type="button"
                  onClick={focusCourseTab}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 shadow-sm"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open / Focus Course Tab
                </button>

                <button
                  type="button"
                  onClick={handlePauseOrResume}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold px-4 py-2.5"
                >
                  {session.status === 'ACTIVE' ? (
                    <>
                      <Pause className="w-4 h-4" /> Pause Session
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" /> Resume Session
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleEndSession}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold px-4 py-2.5"
                >
                  <Square className="w-3.5 h-3.5 fill-current" /> End Monitoring Session
                </button>
              </>
            )}

            {isEnded && (
              <button
                type="button"
                onClick={handleLeaveToAssignments}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold px-4 py-2.5"
              >
                <ArrowLeft className="w-4 h-4" />
                Return to Assigned Certifications
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowEvidence(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs sm:text-sm font-semibold px-4 py-2.5"
            >
              <FileUp className="w-4 h-4" />
              Submit Completion Evidence
            </button>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            {state.queuedEvents.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 font-semibold text-amber-800">
                <WifiOff className="w-3.5 h-3.5" />
                {state.queuedEvents.length} queued offline
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Events synced
              </span>
            )}
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={busy}
              className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
        </section>

        {syncMsg && (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700">
            {syncMsg}
          </div>
        )}

        {/* Visited URLs + Live Event Log */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-600" />
              External URLs Visited ({session.urls_visited.length})
            </h3>
            {session.urls_visited.length === 0 ? (
              <p className="text-xs text-slate-500">
                No external URLs recorded yet. Click &ldquo;Open / Focus Course Tab&rdquo;
                to begin.
              </p>
            ) : (
              <ul className="space-y-2 max-h-72 overflow-y-auto">
                {session.urls_visited.map((u) => (
                  <li
                    key={u}
                    className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-mono text-slate-700 break-all"
                  >
                    {u}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Recent Browser Activity ({state.events.length})
            </h3>
            {state.events.length === 0 ? (
              <p className="text-xs text-slate-500">No monitoring events logged yet.</p>
            ) : (
              <ul className="space-y-2 max-h-72 overflow-y-auto">
                {[...state.events].reverse().map((evt) => (
                  <li
                    key={evt.id}
                    className={`rounded-xl border px-3 py-2 text-xs flex items-start justify-between gap-2 ${
                      evt.is_violation
                        ? 'bg-red-50/70 border-red-200 text-red-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div>
                      <span className="font-bold">
                        {EVENT_META[evt.event_type]?.label ?? evt.event_type}
                      </span>
                      <p className="mt-0.5">{evt.description}</p>
                    </div>
                    <span className="font-mono text-[11px] shrink-0 opacity-75">
                      {new Date(evt.occurred_at).toLocaleTimeString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>

      {showEvidence && (
        <EvidenceModal
          item={evidenceItem}
          studentProfileId={student.id}
          onClose={() => setShowEvidence(false)}
          onSubmitted={() => {
            setShowEvidence(false);
            onEvidenceUpdated();
          }}
        />
      )}
    </div>
  );
};
