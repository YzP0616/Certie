import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Maximize2,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  MAX_VIOLATIONS,
  type LocalExamSessionState,
  type Question,
  type ViolationType,
} from '@certie/shared';
import { CertieLogo } from '../components/CertieLogo';
import { formatCountdown, useExamTimer } from '../hooks/useExamTimer';
import { useExamMonitor } from '../monitoring/useExamMonitor';
import {
  buildExamResult,
  finalizeExamSession,
  saveExamAnswer,
} from '../services/examService';
import {
  setExamState,
  setIgnoreBlurUntil,
  updateExamState,
} from '../services/storage';

interface ExamViewProps {
  sessionState: LocalExamSessionState;
  questions: Question[];
  onFinalized: (updated: LocalExamSessionState) => void;
}

export const ExamView: React.FC<ExamViewProps> = ({
  sessionState,
  questions,
  onFinalized,
}) => {
  const [currentIdx, setCurrentIdx] = useState<number>(
    Math.min(
      Math.max(0, sessionState.currentQuestionIndex),
      Math.max(0, questions.length - 1)
    )
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    Boolean(document.fullscreenElement)
  );
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [warningBanner, setWarningBanner] = useState<{
    level: 1 | 2;
    title: string;
    message: string;
  } | null>(null);

  const finalizingRef = useRef(false);
  const lastShownViolationCountRef = useRef(sessionState.violationCount);

  const currentQuestion = questions[currentIdx];
  const totalQuestions = questions.length;
  const answeredCount = questions.filter((q) =>
    Boolean(sessionState.selectedAnswers[q.id])
  ).length;
  const unansweredCount = totalQuestions - answeredCount;

  // Show warning banner whenever violation count increases to 1 or 2
  useEffect(() => {
    const count = sessionState.violationCount;
    if (count > lastShownViolationCountRef.current) {
      lastShownViolationCountRef.current = count;
      if (count === 1) {
        setWarningBanner({
          level: 1,
          title: 'Warning 1 of 3',
          message:
            'A potential examination integrity violation was detected. Your activity has been recorded.',
        });
      } else if (count === 2) {
        setWarningBanner({
          level: 2,
          title: 'Final Warning – 2 of 3 Violations',
          message:
            'One more recorded violation will automatically terminate your examination.',
        });
      }
    }
  }, [sessionState.violationCount]);

  // If browser reloaded while IN_PROGRESS (fullscreen dropped), pause timer cleanly until restored
  useEffect(() => {
    if (!document.fullscreenElement && !sessionState.pausedAt) {
      const nowIso = new Date().toISOString();
      void updateExamState((prev) =>
        prev && prev.status === 'IN_PROGRESS' && !prev.pausedAt
          ? { ...prev, pausedAt: nowIso }
          : prev
      );
    }
  }, [sessionState.pausedAt]);

  const handleFullscreenLost = useCallback(() => {
    setIsFullscreen(false);
    const nowIso = new Date().toISOString();
    void updateExamState((prev) =>
      prev && prev.status === 'IN_PROGRESS' && !prev.pausedAt
        ? { ...prev, pausedAt: nowIso }
        : prev
    );
  }, []);

  const handleViolationRecorded = useCallback(
    (_type: ViolationType, count: number, terminated: boolean) => {
      if (terminated || count >= MAX_VIOLATIONS) {
        setShowSubmitModal(false);
      }
    },
    []
  );

  const handleReturnFocus = useCallback(() => {
    if (sessionState.violationCount === 1) {
      setWarningBanner({
        level: 1,
        title: 'Warning 1 of 3',
        message:
          'A potential examination integrity violation was detected. Your activity has been recorded.',
      });
    } else if (sessionState.violationCount === 2) {
      setWarningBanner({
        level: 2,
        title: 'Final Warning – 2 of 3 Violations',
        message:
          'One more recorded violation will automatically terminate your examination.',
      });
    }
  }, [sessionState.violationCount]);

  useExamMonitor({
    active: sessionState.status === 'IN_PROGRESS',
    onFullscreenLost: handleFullscreenLost,
    onViolationRecorded: handleViolationRecorded,
    onReturnFocus: handleReturnFocus,
  });

  const finalizeExam = useCallback(
    async (mode: 'COMPLETED' | 'TIMED_OUT') => {
      if (finalizingRef.current || sessionState.status !== 'IN_PROGRESS') return;
      finalizingRef.current = true;
      setSubmitting(true);
      setShowSubmitModal(false);

      try {
        // Flush all selected answers to guarantee consistency
        await Promise.allSettled(
          Object.entries(sessionState.selectedAnswers).map(([qId, optId]) =>
            saveExamAnswer(sessionState.sessionId, qId, optId)
          )
        );

        const res = await finalizeExamSession(sessionState.sessionId, mode);
        const result = buildExamResult(res.session, res.grade);
        const finalizedState: LocalExamSessionState = {
          ...sessionState,
          status: res.session.status,
          endedAt: res.session.ended_at ?? new Date().toISOString(),
          pausedAt: null,
          terminationReason: res.session.termination_reason,
          violationCount: res.session.violation_count,
          result,
          lastSyncedAt: new Date().toISOString(),
        };
        await setExamState(finalizedState);
        onFinalized(finalizedState);
      } catch (err) {
        finalizingRef.current = false;
        setSubmitting(false);
        setSaveError(
          err instanceof Error ? err.message : 'Unable to submit exam. Please try again.'
        );
      }
    },
    [onFinalized, sessionState]
  );

  const remainingSeconds = useExamTimer({
    startedAt: sessionState.startedAt,
    pausedAt: sessionState.pausedAt,
    totalPausedMs: sessionState.totalPausedMs,
    durationMinutes: sessionState.certification.duration_minutes,
    active: sessionState.status === 'IN_PROGRESS',
    onExpire: () => {
      void finalizeExam('TIMED_OUT');
    },
  });

  const handleRestoreFullscreen = async () => {
    try {
      await setIgnoreBlurUntil(Date.now() + 1000);
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);

      await updateExamState((prev) => {
        if (!prev || prev.status !== 'IN_PROGRESS') return prev;
        const addedPause = prev.pausedAt
          ? Math.max(0, Date.now() - Date.parse(prev.pausedAt))
          : 0;
        return {
          ...prev,
          pausedAt: null,
          totalPausedMs: prev.totalPausedMs + addedPause,
        };
      });
    } catch {
      // User cancelled fullscreen prompt; keep blocking overlay visible
    }
  };

  const handleSelectOption = async (questionId: string, optionId: string) => {
    if (sessionState.status !== 'IN_PROGRESS' || !isFullscreen) return;
    setSaveError(null);

    await updateExamState((prev) =>
      prev
        ? {
            ...prev,
            selectedAnswers: { ...prev.selectedAnswers, [questionId]: optionId },
          }
        : null
    );

    setSavingQuestionId(questionId);
    try {
      await saveExamAnswer(sessionState.sessionId, questionId, optionId);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? `Answer saved locally; sync warning: ${err.message}`
          : 'Answer saved locally; network sync pending.'
      );
    } finally {
      setSavingQuestionId(null);
    }
  };

  const goToQuestion = (idx: number) => {
    const clamped = Math.max(0, Math.min(totalQuestions - 1, idx));
    setCurrentIdx(clamped);
    void updateExamState((prev) =>
      prev ? { ...prev, currentQuestionIndex: clamped } : null
    );
  };

  const violationBadgeStyle =
    sessionState.violationCount >= 3
      ? 'bg-red-100 text-red-800 border-red-300'
      : sessionState.violationCount === 2
      ? 'bg-orange-100 text-orange-800 border-orange-300 animate-pulse'
      : sessionState.violationCount === 1
      ? 'bg-amber-100 text-amber-800 border-amber-300'
      : 'bg-slate-100 text-slate-700 border-slate-200';

  const violationLabel =
    sessionState.violationCount >= 3
      ? 'Flagged'
      : sessionState.violationCount === 2
      ? 'Final Warning'
      : sessionState.violationCount === 1
      ? 'Warning'
      : 'Normal';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col exam-protected">
      {/* Sticky Examination Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <CertieLogo size={32} showText={false} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900">
                  {sessionState.certification.title}
                </h1>
                <span className="text-xs font-medium text-slate-500">
                  • {sessionState.student.full_name} ({sessionState.student.student_id}) •{' '}
                  {sessionState.student.section}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Progress: <strong className="text-slate-700">{answeredCount}</strong> of{' '}
                {totalQuestions} answered
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {/* Timer */}
            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-sm font-bold ${
                sessionState.pausedAt
                  ? 'bg-amber-50 text-amber-700 border-amber-300'
                  : remainingSeconds <= 120
                  ? 'bg-red-50 text-red-700 border-red-300 animate-pulse'
                  : 'bg-slate-900 text-white border-slate-900'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatCountdown(remainingSeconds)}</span>
              {sessionState.pausedAt && (
                <span className="text-[10px] font-sans uppercase tracking-wider ml-1">
                  Paused
                </span>
              )}
            </div>

            {/* Violation Counter */}
            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${violationBadgeStyle}`}
              title={`Monitoring Status: ${violationLabel}`}
            >
              <ShieldAlert className="w-4 h-4" />
              <span>
                Violations: {sessionState.violationCount} / {MAX_VIOLATIONS}
              </span>
              <span className="hidden md:inline font-medium opacity-80">
                ({violationLabel})
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 shadow-sm transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              Finish & Submit
            </button>
          </div>
        </div>
      </header>

      {/* Warning Banner */}
      {warningBanner && (
        <div
          className={`border-b px-4 py-3 ${
            warningBanner.level === 2
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="max-w-7xl mx-auto flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm">
              <AlertTriangle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  warningBanner.level === 2 ? 'text-red-600' : 'text-amber-600'
                }`}
              />
              <div>
                <span className="font-bold">{warningBanner.title}: </span>
                <span>{warningBanner.message}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWarningBanner(null)}
              className="p-1 rounded-md hover:bg-black/5"
              aria-label="Dismiss warning"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Question Area */}
        <section className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          {currentQuestion ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center justify-center rounded-lg bg-blue-600 text-white text-xs font-bold px-2.5 py-1">
                    Question {currentIdx + 1} of {totalQuestions}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-cyan-50 text-cyan-700 border border-cyan-200 text-xs font-semibold px-2.5 py-0.5">
                    {currentQuestion.category}
                  </span>
                </div>

                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  {savingQuestionId === currentQuestion.id ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                      Saving...
                    </>
                  ) : sessionState.selectedAnswers[currentQuestion.id] ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Answer saved
                    </>
                  ) : (
                    <span>Select one option</span>
                  )}
                </div>
              </div>

              <h2 className="text-lg sm:text-xl font-semibold text-slate-900 leading-relaxed">
                {currentQuestion.question_text}
              </h2>

              <div className="space-y-3">
                {currentQuestion.options.map((opt) => {
                  const isSelected =
                    sessionState.selectedAnswers[currentQuestion.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectOption(currentQuestion.id, opt.id)}
                      className={`w-full text-left flex items-start gap-3.5 rounded-xl border p-4 transition-all ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20'
                          : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50 bg-white'
                      }`}
                    >
                      <span
                        className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold border ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {opt.option_label}
                      </span>
                      <span className="text-sm sm:text-base text-slate-800 pt-0.5 leading-snug">
                        {opt.option_text}
                      </span>
                    </button>
                  );
                })}
              </div>

              {saveError && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  {saveError}
                </div>
              )}

              {/* Prev / Next Footer */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => goToQuestion(currentIdx - 1)}
                  disabled={currentIdx === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 text-sm font-semibold px-4 py-2.5 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>

                {currentIdx < totalQuestions - 1 ? (
                  <button
                    type="button"
                    onClick={() => goToQuestion(currentIdx + 1)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold px-5 py-2.5 transition-colors"
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowSubmitModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    Finish & Submit
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="text-sm text-slate-500">No questions loaded.</div>
          )}
        </section>

        {/* Question Navigation Sidebar */}
        <aside className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Question Navigation</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Question {currentIdx + 1} of {totalQuestions}
            </p>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIdx;
              const isAnswered = Boolean(sessionState.selectedAnswers[q.id]);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => goToQuestion(idx)}
                  className={`h-10 rounded-lg text-xs font-bold border transition-all ${
                    isCurrent
                      ? 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-500/30'
                      : isAnswered
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-100 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-blue-600 inline-block" /> Current
              </span>
              <span className="font-semibold text-slate-900">#{currentIdx + 1}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-400 inline-block" />{' '}
                Answered
              </span>
              <span className="font-semibold text-emerald-700">{answeredCount}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-slate-100 border border-slate-300 inline-block" />{' '}
                Unanswered
              </span>
              <span className="font-semibold text-slate-700">{unansweredCount}</span>
            </div>
          </div>

          {/* Progress bar */}
          <div className="space-y-1">
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{
                  width: `${totalQuestions ? (answeredCount / totalQuestions) * 100 : 0}%`,
                }}
              />
            </div>
            <p className="text-[11px] text-slate-500 text-right">
              {totalQuestions ? Math.round((answeredCount / totalQuestions) * 100) : 0}%
              complete
            </p>
          </div>
        </aside>
      </main>

      {/* Fullscreen Required Blocking Overlay */}
      {!isFullscreen && sessionState.status === 'IN_PROGRESS' && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-8 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
              <AlertOctagon className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Fullscreen Required</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Your examination has been paused because fullscreen mode was exited.
            </p>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
              Violations recorded:{' '}
              <strong className="text-slate-900">
                {sessionState.violationCount} / {MAX_VIOLATIONS}
              </strong>
            </div>
            <button
              type="button"
              onClick={handleRestoreFullscreen}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm py-3 px-5 shadow-sm transition-colors"
            >
              <Maximize2 className="w-4 h-4" />
              Re-enter Fullscreen to Continue
            </button>
          </div>
        </div>
      )}

      {/* Submission Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Confirm Examination Submission
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Once submitted, your answers are final and the session cannot be reopened.
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Answered questions</span>
                <span className="font-bold text-emerald-700">{answeredCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Unanswered questions</span>
                <span
                  className={`font-bold ${
                    unansweredCount > 0 ? 'text-amber-600' : 'text-slate-700'
                  }`}
                >
                  {unansweredCount}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                disabled={submitting}
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold px-4 py-2.5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void finalizeExam('COMPLETED')}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-semibold px-5 py-2.5"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  'Submit Examination'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
