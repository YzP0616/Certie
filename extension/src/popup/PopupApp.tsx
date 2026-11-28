import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  PlayCircle,
  ShieldCheck,
  Award,
} from 'lucide-react';
import {
  BRAND_TAGLINE,
  MAX_VIOLATIONS,
  type LocalExamSessionState,
} from '@certie/shared';
import { CertieLogo } from '../components/CertieLogo';
import { StatusBadge } from '../components/StatusBadge';
import { computeRemainingSeconds, formatCountdown } from '../hooks/useExamTimer';
import {
  getExamState,
  setExamState,
  subscribeExamState,
} from '../services/storage';

export const PopupApp: React.FC = () => {
  const [sessionState, setSessionState] = useState<LocalExamSessionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let mounted = true;
    getExamState()
      .then((s) => {
        if (mounted) {
          setSessionState(s);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const unsubscribe = subscribeExamState((next) => {
      if (mounted) setSessionState(next);
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const isActiveSession =
    sessionState !== null &&
    (sessionState.status === 'READY' || sessionState.status === 'IN_PROGRESS');

  const isFinalizedSession =
    sessionState !== null &&
    (sessionState.status === 'COMPLETED' ||
      sessionState.status === 'FLAGGED' ||
      sessionState.status === 'TIMED_OUT');

  useEffect(() => {
    if (!sessionState || sessionState.status !== 'IN_PROGRESS') return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [sessionState]);

  const openExamPage = async (forceEntry = false) => {
    if (forceEntry && isFinalizedSession) {
      await setExamState(null);
    }

    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      await chrome.runtime.sendMessage({
        type: 'CERTIE_OPEN_OR_FOCUS_EXAM',
        forceEntry,
      });
      window.close();
      return;
    }

    const url = forceEntry ? 'exam.html?view=entry' : 'exam.html';
    window.open(url, '_blank');
  };

  void tick;
  const remainingSeconds =
    sessionState?.status === 'IN_PROGRESS'
      ? computeRemainingSeconds(
          sessionState.startedAt,
          sessionState.pausedAt,
          sessionState.totalPausedMs,
          sessionState.certification.duration_minutes
        )
      : (sessionState?.certification.duration_minutes ?? 30) * 60;

  return (
    <div className="w-[370px] bg-slate-50 text-slate-900">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-blue-800 px-5 py-4 text-white">
        <div className="flex items-center justify-between">
          <CertieLogo size={38} subtitle={BRAND_TAGLINE} lightText />
          <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 px-2.5 py-0.5 text-[11px] font-medium text-cyan-200">
            <ShieldCheck className="w-3.5 h-3.5" />
            MV3 Active
          </span>
        </div>
        <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">
          Browser-monitored online certification assessment environment for academic
          evaluations.
        </p>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3.5">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
            Checking examination session...
          </div>
        ) : isActiveSession && sessionState ? (
          <div className="rounded-xl border border-blue-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
                  Active Session Detected
                </p>
                <h2 className="text-sm font-bold text-slate-900 mt-0.5">
                  {sessionState.certification.title}
                </h2>
              </div>
              <StatusBadge status={sessionState.status} />
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Student</span>
                <span className="font-medium text-slate-800">
                  {sessionState.student.full_name} ({sessionState.student.student_id})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Section</span>
                <span className="font-medium text-slate-800">
                  {sessionState.student.section}
                </span>
              </div>
              {sessionState.status === 'IN_PROGRESS' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Remaining
                    </span>
                    <span className="font-mono font-semibold text-blue-700">
                      {formatCountdown(remainingSeconds)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Violations
                    </span>
                    <span
                      className={`font-semibold ${
                        sessionState.violationCount >= 2
                          ? 'text-red-600'
                          : sessionState.violationCount === 1
                          ? 'text-amber-600'
                          : 'text-slate-700'
                      }`}
                    >
                      {sessionState.violationCount} / {MAX_VIOLATIONS}
                    </span>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => openExamPage(false)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-semibold py-2.5 px-4 shadow-sm transition-colors"
            >
              <PlayCircle className="w-4 h-4" />
              Resume Examination
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {isFinalizedSession && sessionState && (
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-blue-600" />
                    Last Examination
                  </span>
                  <StatusBadge status={sessionState.status} />
                </div>
                <p className="text-xs text-slate-600 truncate">
                  {sessionState.certification.title} • Score:{' '}
                  <span className="font-semibold text-slate-900">
                    {sessionState.result?.score ?? 0}%
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => openExamPage(false)}
                  className="w-full text-xs font-medium text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg py-1.5 px-3 transition-colors"
                >
                  View Previous Result
                </button>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Ready for Your Assessment?
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Click below to enter your student credentials, select a certification
                  track, and launch the fullscreen monitored environment.
                </p>
              </div>

              <button
                type="button"
                onClick={() => openExamPage(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-semibold py-2.5 px-4 shadow-sm transition-colors"
              >
                Start Certification Exam
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Instructions / Disclosure footer */}
        <div className="rounded-lg border border-slate-200 bg-slate-100/70 px-3 py-2.5 text-[11px] text-slate-600 space-y-1">
          <p className="font-semibold text-slate-700">Examination Guidelines</p>
          <ul className="list-disc pl-4 space-y-0.5">
            <li>Monitoring activates only while an exam is in progress.</li>
            <li>Tab switches, focus loss, and fullscreen exits are logged.</li>
            <li>3 recorded violations automatically terminate the session.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
