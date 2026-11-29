import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  ExternalLink,
  PlayCircle,
  ShieldCheck,
  Square,
  User,
} from 'lucide-react';
import {
  BRAND_TAGLINE,
  MONITORING_POLICY_META,
  PLATFORM_META,
  type LocalMonitoringState,
} from '@certie/shared';
import { CertieLogo } from '../components/CertieLogo';
import { StatusBadge } from '../components/StatusBadge';
import { computeElapsedSeconds, flushMonitoringQueue } from '../monitoring/eventQueue';
import { endMonitoringSessionRpc } from '../services/monitoringService';
import {
  EMPTY_MONITORING_STATE,
  getMonitoringState,
  setMonitoringState,
  subscribeMonitoringState,
} from '../services/storage';

function formatElapsed(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PopupApp: React.FC = () => {
  const [state, setState] = useState<LocalMonitoringState>(EMPTY_MONITORING_STATE);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const [ending, setEnding] = useState(false);

  useEffect(() => {
    let mounted = true;
    getMonitoringState()
      .then((s) => {
        if (mounted) {
          setState(s);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const unsub = subscribeMonitoringState((next) => {
      if (mounted) setState(next);
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (state.activeSession?.status !== 'ACTIVE') return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [state.activeSession?.status]);

  void tick;

  const openPortal = async () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      await chrome.runtime.sendMessage({ type: 'CERTIE_OPEN_PORTAL' });
      window.close();
      return;
    }
    window.open('portal.html', '_blank');
  };

  const focusCourseTab = async () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      await chrome.runtime.sendMessage({ type: 'CERTIE_FOCUS_COURSE_TAB' });
      window.close();
    }
  };

  const handleEndSession = async () => {
    if (!state.activeSession || ending) return;
    setEnding(true);
    try {
      await flushMonitoringQueue();
      const elapsed = computeElapsedSeconds(state);
      const ended = await endMonitoringSessionRpc(state.activeSession.id, 'ENDED', elapsed);
      await setMonitoringState({
        ...state,
        activeSession: ended,
        pausedAt: null,
        courseTabId: null,
        requireFullscreen: false,
      });
    } catch {
      // If offline, mark ended locally and sync later
      await setMonitoringState({
        ...state,
        activeSession: {
          ...state.activeSession,
          status: 'ENDED',
          ended_at: new Date().toISOString(),
          total_monitored_seconds: computeElapsedSeconds(state),
        },
        pausedAt: null,
        courseTabId: null,
        requireFullscreen: false,
      });
    } finally {
      setEnding(false);
    }
  };

  const session = state.activeSession;
  const cert = state.activeCertification;
  const isOngoing =
    session && (session.status === 'ACTIVE' || session.status === 'PAUSED' || session.status === 'READY');
  const isFlagged = session && session.status === 'FLAGGED';

  return (
    <div className="w-[380px] bg-slate-50 text-slate-900">
      <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-blue-800 px-5 py-4 text-white">
        <div className="flex items-center justify-between">
          <CertieLogo size={36} subtitle={BRAND_TAGLINE} lightText />
          <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 px-2.5 py-0.5 text-[11px] font-medium text-cyan-200">
            <ShieldCheck className="w-3.5 h-3.5" />
            MV3 Monitor
          </span>
        </div>
        <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">
          External Certification Monitoring for Cisco, IBM SkillsBuild, Workato Academy,
          and partner learning platforms.
        </p>
      </div>

      <div className="p-4 space-y-3.5">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
            Loading Certie status...
          </div>
        ) : isOngoing && session && cert ? (
          <div className="rounded-xl border border-blue-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
                  {PLATFORM_META[cert.platform].shortLabel}
                </p>
                <h2 className="text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                  {cert.title}
                </h2>
              </div>
              <StatusBadge kind="session" value={session.status} />
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Policy</span>
                <span className="font-semibold text-slate-800">
                  {MONITORING_POLICY_META[session.policy_snapshot].label}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Monitored Time
                </span>
                <span className="font-mono font-semibold text-blue-700">
                  {formatElapsed(computeElapsedSeconds(state))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Violations
                </span>
                <span
                  className={`font-semibold ${
                    session.violation_count > 0 ? 'text-red-700' : 'text-slate-700'
                  }`}
                >
                  {session.violation_count}
                  {cert.auto_terminate ? ` / ${cert.violation_threshold}` : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">URLs Logged</span>
                <span className="font-semibold text-slate-800">
                  {session.urls_visited.length}
                </span>
              </div>
              {state.queuedEvents.length > 0 ? (
                <div className="flex items-center justify-between text-[11px] text-amber-700 font-medium pt-1 border-t border-slate-200">
                  <span>{state.queuedEvents.length} event(s) pending sync</span>
                  <button
                    type="button"
                    onClick={() => void flushMonitoringQueue()}
                    className="underline font-semibold"
                  >
                    Sync now
                  </button>
                </div>
              ) : (
                <div className="text-[11px] text-emerald-700 font-medium pt-1 border-t border-slate-200">
                  Synced with backend
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={focusCourseTab}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 px-3 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Course Tab
              </button>
              <button
                type="button"
                onClick={openPortal}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold py-2 px-3 transition-colors"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                Portal
              </button>
            </div>

            <button
              type="button"
              onClick={handleEndSession}
              disabled={ending}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold py-2 px-3 transition-colors"
            >
              <Square className="w-3 h-3 fill-current" />
              {ending ? 'Ending Session...' : 'End Monitoring Session'}
            </button>
          </div>
        ) : isFlagged && session && cert ? (
          <div className="rounded-xl border border-red-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-red-600">
                  Session Flagged
                </p>
                <h2 className="text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                  {cert.title}
                </h2>
              </div>
              <StatusBadge kind="session" value={session.status} />
            </div>
            <p className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg p-2.5">
              {session.termination_reason ||
                `Assessment Monitoring recorded ${session.violation_count} violations.`}
            </p>
            <button
              type="button"
              onClick={openPortal}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2 px-3"
            >
              Open Student Portal
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            {state.student ? (
              <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2 border border-slate-200/80">
                <User className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="truncate font-medium text-slate-800">
                  {state.student.full_name} ({state.student.student_id})
                </span>
              </div>
            ) : null}

            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Student Certification Portal
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                View assigned external courses, complete the readiness check, launch a
                monitored learning session, or submit completion evidence.
              </p>
            </div>

            <button
              type="button"
              onClick={openPortal}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold py-2.5 px-4 shadow-sm transition-colors"
            >
              Open Student Portal
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="rounded-lg border border-slate-200 bg-slate-100/70 px-3 py-2.5 text-[11px] text-slate-600 space-y-1">
          <p className="font-semibold text-slate-700">Privacy & Transparency</p>
          <p>
            Certie only monitors supported browser navigation, tab switches, and window
            focus while a certification session is active.
          </p>
        </div>
      </div>
    </div>
  );
};
