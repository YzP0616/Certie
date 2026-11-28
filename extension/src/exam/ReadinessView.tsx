import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  HelpCircle,
  Loader2,
  Maximize2,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  BRAND_TAGLINE,
  MAX_VIOLATIONS,
  READINESS_ACKNOWLEDGEMENTS,
  type LocalExamSessionState,
} from '@certie/shared';
import { CertieLogo } from '../components/CertieLogo';
import { startExamSession } from '../services/examService';
import { setExamState, setIgnoreBlurUntil } from '../services/storage';

interface ReadinessViewProps {
  sessionState: LocalExamSessionState;
  questionCount: number;
  onExamStarted: (updated: LocalExamSessionState) => void;
  onChangeDetails: () => void;
}

export const ReadinessView: React.FC<ReadinessViewProps> = ({
  sessionState,
  questionCount,
  onExamStarted,
  onChangeDetails,
}) => {
  const [checked, setChecked] = useState<boolean[]>(() =>
    READINESS_ACKNOWLEDGEMENTS.map(() => false)
  );
  const [starting, setStarting] = useState(false);
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);

  const allChecked = checked.every(Boolean);
  const checkedCount = checked.filter(Boolean).length;

  const toggleItem = (idx: number) => {
    setChecked((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  };

  const handleStartExam = async () => {
    if (!allChecked || starting) return;
    setFullscreenError(null);
    setStarting(true);

    try {
      // Suppress transient window blur during browser fullscreen animation
      await setIgnoreBlurUntil(Date.now() + 1000);

      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }

      if (!document.fullscreenElement) {
        throw new Error('Fullscreen mode did not activate.');
      }

      const startedSession = await startExamSession(sessionState.sessionId);

      let tabId: number | null = null;
      let windowId: number | null = null;
      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        try {
          const reg = (await chrome.runtime.sendMessage({
            type: 'CERTIE_REGISTER_EXAM_TAB',
          })) as { tabId?: number | null; windowId?: number | null } | undefined;
          tabId = reg?.tabId ?? null;
          windowId = reg?.windowId ?? null;
        } catch {
          // Non-fatal
        }
      }

      const updated: LocalExamSessionState = {
        ...sessionState,
        status: 'IN_PROGRESS',
        startedAt: startedSession.started_at ?? new Date().toISOString(),
        pausedAt: null,
        totalPausedMs: 0,
        examTabId: tabId,
        examWindowId: windowId,
        lastSyncedAt: new Date().toISOString(),
      };

      await setExamState(updated);
      onExamStarted(updated);
    } catch (err) {
      setFullscreenError(
        err instanceof Error && err.message.includes('Fullscreen')
          ? err.message
          : 'Fullscreen activation failed or was declined. Fullscreen mode is required to begin the examination — please allow fullscreen and click retry.'
      );
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <CertieLogo size={38} subtitle={BRAND_TAGLINE} lightText />
          <span className="text-xs font-medium text-cyan-200 bg-cyan-500/10 border border-cyan-400/30 rounded-full px-3 py-1">
            Step 2 of 2 — Pre-Examination Readiness
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Candidate & Exam Details Card */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Examination Verification
              </p>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">
                {sessionState.certification.title}
              </h1>
            </div>
            <button
              type="button"
              onClick={onChangeDetails}
              className="self-start text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-300 rounded-lg px-3 py-1.5 transition-colors"
            >
              Change Student Details
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-5">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <User className="w-3.5 h-3.5 text-blue-600" /> Student
              </div>
              <div className="text-sm font-bold text-slate-900 mt-1 truncate">
                {sessionState.student.full_name}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">Student ID</div>
              <div className="text-sm font-bold text-slate-900 mt-1 font-mono">
                {sessionState.student.student_id}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">Section</div>
              <div className="text-sm font-bold text-slate-900 mt-1">
                {sessionState.student.section}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <Clock className="w-3.5 h-3.5 text-blue-600" /> Duration
              </div>
              <div className="text-sm font-bold text-slate-900 mt-1">
                {sessionState.certification.duration_minutes} minutes
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <HelpCircle className="w-3.5 h-3.5 text-cyan-600" /> Questions
              </div>
              <div className="text-sm font-bold text-slate-900 mt-1">
                {questionCount} items
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Monitoring Disclosure & Rules */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Eye className="w-5 h-5 text-blue-600" />
              Browser Monitoring Disclosure
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              During your active examination session, Certie monitors specific browser
              events to uphold academic integrity:
            </p>
            <ul className="space-y-2.5 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                <span>
                  <strong>Fullscreen Enforcement:</strong> Exiting fullscreen pauses the
                  assessment and records a violation.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                <span>
                  <strong>Tab & Focus Tracking:</strong> Switching tabs or changing browser
                  window focus is detected and logged.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                <span>
                  <strong>Interaction Restrictions:</strong> Right-click, copy/cut/paste,
                  and developer-tool shortcuts are restricted.
                </span>
              </li>
            </ul>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <strong>Three-Violation Policy:</strong> Violation 1 issues a warning,
                Violation 2 issues a final warning, and Violation{' '}
                <strong>{MAX_VIOLATIONS}</strong> immediately locks and submits your
                examination as <strong>FLAGGED</strong>.
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600">
              <strong>Privacy Guarantee:</strong> Certie does <em>not</em> access your
              webcam, microphone, continuous screen video, keystrokes outside the exam, or
              browsing history. Monitoring stops automatically upon submission.
            </div>
          </section>

          {/* Readiness Checklist */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-blue-600" />
                  Readiness Acknowledgements
                </h2>
                <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full">
                  {checkedCount} / {READINESS_ACKNOWLEDGEMENTS.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {READINESS_ACKNOWLEDGEMENTS.map((statement, idx) => (
                  <label
                    key={statement}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-sm cursor-pointer transition-colors ${
                      checked[idx]
                        ? 'border-blue-300 bg-blue-50/50 text-slate-900'
                        : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked[idx]}
                      onChange={() => toggleItem(idx)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="leading-snug">{statement}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100">
              {fullscreenError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{fullscreenError}</span>
                </div>
              )}

              <button
                type="button"
                disabled={!allChecked || starting}
                onClick={handleStartExam}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold text-sm py-3.5 px-5 shadow-sm transition-colors"
              >
                {starting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Activating Fullscreen & Starting Exam...
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-4 h-4" />
                    Enter Fullscreen & Start Exam
                  </>
                )}
              </button>

              {!allChecked && (
                <p className="text-center text-xs text-slate-500 flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                  Acknowledge all {READINESS_ACKNOWLEDGEMENTS.length} statements above to
                  enable exam launch.
                </p>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
