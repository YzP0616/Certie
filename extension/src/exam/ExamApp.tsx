import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { LocalExamSessionState, Question } from '@certie/shared';
import {
  buildExamResult,
  fetchAuthoritativeSessionState,
  fetchCertificationQuestions,
} from '../services/examService';
import {
  getExamState,
  setExamState,
  subscribeExamState,
} from '../services/storage';
import { isSupabaseConfigured } from '../services/supabase';
import { EntryView } from './EntryView';
import { ExamView } from './ExamView';
import { ReadinessView } from './ReadinessView';
import { ResultView } from './ResultView';

export const ExamApp: React.FC = () => {
  const [sessionState, setSessionState] = useState<LocalExamSessionState | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const params = new URLSearchParams(window.location.search);
    const forceEntry = params.get('view') === 'entry';

    const hydrate = async () => {
      try {
        const stored = await getExamState();
        if (!stored) {
          if (mounted) setLoading(false);
          return;
        }

        // If user clicked "Start Certification Exam" after a finalized exam, open fresh entry
        const isFinalized =
          stored.status === 'COMPLETED' ||
          stored.status === 'FLAGGED' ||
          stored.status === 'TIMED_OUT';

        if (forceEntry && isFinalized) {
          await setExamState(null);
          if (mounted) {
            setSessionState(null);
            setLoading(false);
          }
          return;
        }

        // Reconcile with Supabase authoritative state on reload so terminated/submitted
        // sessions can never be bypassed or reopened
        let effectiveState = stored;
        if (isSupabaseConfigured()) {
          try {
            const authState = await fetchAuthoritativeSessionState(stored.sessionId);
            effectiveState = {
              ...stored,
              status: authState.session.status,
              startedAt: authState.session.started_at,
              endedAt: authState.session.ended_at,
              violationCount: authState.session.violation_count,
              violations: authState.violations ?? stored.violations,
              selectedAnswers:
                Object.keys(authState.selectedAnswers ?? {}).length > 0
                  ? authState.selectedAnswers
                  : stored.selectedAnswers,
              terminationReason: authState.session.termination_reason,
              result: authState.grade
                ? buildExamResult(authState.session, authState.grade)
                : stored.result,
              lastSyncedAt: new Date().toISOString(),
            };
            await setExamState(effectiveState);
          } catch {
            // Keep local state if offline
          }
        }

        if (
          effectiveState.status === 'READY' ||
          effectiveState.status === 'IN_PROGRESS'
        ) {
          const loadedQuestions = await fetchCertificationQuestions(
            effectiveState.certification.id
          );
          if (mounted) setQuestions(loadedQuestions);
        }

        if (mounted) setSessionState(effectiveState);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void hydrate();

    const unsubscribe = subscribeExamState((next) => {
      if (mounted) setSessionState(next);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Restoring Certie examination session...</p>
      </div>
    );
  }

  if (!sessionState) {
    return (
      <EntryView
        onSessionReady={(state, loadedQuestions) => {
          setQuestions(loadedQuestions);
          setSessionState(state);
        }}
      />
    );
  }

  if (sessionState.status === 'READY') {
    return (
      <ReadinessView
        sessionState={sessionState}
        questionCount={questions.length || sessionState.certification.total_questions}
        onExamStarted={(updated) => setSessionState(updated)}
        onChangeDetails={async () => {
          await setExamState(null);
          setQuestions([]);
          setSessionState(null);
        }}
      />
    );
  }

  if (sessionState.status === 'IN_PROGRESS') {
    return (
      <ExamView
        sessionState={sessionState}
        questions={questions}
        onFinalized={(updated) => setSessionState(updated)}
      />
    );
  }

  return (
    <ResultView
      sessionState={sessionState}
      onStartNewExam={async () => {
        await setExamState(null);
        setQuestions([]);
        setSessionState(null);
      }}
    />
  );
};
