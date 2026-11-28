import {
  MAX_VIOLATIONS,
  VIOLATION_COOLDOWN_MS,
  VIOLATION_META,
  type LocalExamSessionState,
  type ViolationLog,
  type ViolationType,
} from '@certie/shared';
import {
  buildExamResult,
  recordViolationRpc,
  saveExamAnswer,
} from '../services/examService';
import {
  getExamState,
  getIgnoreBlurUntil,
  getLastViolationTimestamp,
  setExamState,
  setLastViolationTimestamp,
} from '../services/storage';

// Serialized promise queue prevents concurrent events from racing past cooldown checks.
let violationQueue: Promise<ViolationReportOutcome> = Promise.resolve({
  recorded: false,
  terminated: false,
  state: null,
});

export interface ViolationReportOutcome {
  recorded: boolean;
  terminated: boolean;
  reason?: string;
  violation?: ViolationLog;
  state: LocalExamSessionState | null;
}

export function enqueueCentralViolation(
  violationType: ViolationType,
  customDescription?: string
): Promise<ViolationReportOutcome> {
  const task = violationQueue.then(
    () => processCentralViolation(violationType, customDescription),
    () => processCentralViolation(violationType, customDescription)
  );
  violationQueue = task;
  return task;
}

async function processCentralViolation(
  violationType: ViolationType,
  customDescription?: string
): Promise<ViolationReportOutcome> {
  const state = await getExamState();
  if (!state || state.status !== 'IN_PROGRESS') {
    return { recorded: false, terminated: false, reason: 'No active exam', state };
  }

  if (state.violationCount >= MAX_VIOLATIONS) {
    return { recorded: false, terminated: true, reason: 'Already at max violations', state };
  }

  const now = Date.now();

  // Ignore transient window blur triggered while fullscreen prompt/transition settles
  if (violationType === 'WINDOW_BLUR') {
    const ignoreUntil = await getIgnoreBlurUntil();
    if (now < ignoreUntil) {
      return { recorded: false, terminated: false, reason: 'Blur guard active', state };
    }
  }

  // Correlated event deduplication (e.g., tab switch + blur + visibilitychange)
  const lastTs = await getLastViolationTimestamp();
  if (now - lastTs < VIOLATION_COOLDOWN_MS) {
    return {
      recorded: false,
      terminated: false,
      reason: 'Deduplicated within cooldown window',
      state,
    };
  }

  await setLastViolationTimestamp(now);

  const occurredAt = new Date(now).toISOString();
  const description = customDescription || VIOLATION_META[violationType].defaultDescription;
  const nextSeq = Math.min(state.violationCount + 1, MAX_VIOLATIONS);

  // If this is the 3rd violation, ensure any pending selected answers are flushed first
  if (nextSeq >= MAX_VIOLATIONS) {
    await Promise.allSettled(
      Object.entries(state.selectedAnswers).map(([questionId, optionId]) =>
        saveExamAnswer(state.sessionId, questionId, optionId)
      )
    );
  }

  let recordedViolation: ViolationLog = {
    id: crypto.randomUUID(),
    session_id: state.sessionId,
    violation_type: violationType,
    description,
    sequence_number: nextSeq,
    occurred_at: occurredAt,
    created_at: occurredAt,
  };

  let terminated = nextSeq >= MAX_VIOLATIONS;
  let updatedState: LocalExamSessionState = {
    ...state,
    violationCount: nextSeq,
    violations: [...state.violations, recordedViolation],
    lastSyncedAt: occurredAt,
  };

  try {
    const rpcRes = await recordViolationRpc(
      state.sessionId,
      violationType,
      description,
      occurredAt
    );

    if (rpcRes.ignored && rpcRes.session.status !== 'FLAGGED') {
      return { recorded: false, terminated: false, reason: 'Session already closed', state };
    }

    if (rpcRes.violation) {
      recordedViolation = rpcRes.violation;
      updatedState.violations = [...state.violations, rpcRes.violation];
    }

    updatedState.violationCount = rpcRes.session.violation_count;
    terminated = rpcRes.terminated || rpcRes.session.status === 'FLAGGED';

    if (terminated) {
      updatedState = {
        ...updatedState,
        status: 'FLAGGED',
        endedAt: rpcRes.session.ended_at ?? occurredAt,
        pausedAt: null,
        terminationReason:
          rpcRes.session.termination_reason ??
          'Automatically terminated after reaching 3 recorded violations.',
        result: rpcRes.grade
          ? buildExamResult(rpcRes.session, rpcRes.grade)
          : {
              sessionId: state.sessionId,
              status: 'FLAGGED',
              score: rpcRes.session.score ?? 0,
              correctAnswers: 0,
              incorrectAnswers: 0,
              unansweredCount: state.certification.total_questions,
              totalQuestions: state.certification.total_questions,
              violationCount: MAX_VIOLATIONS,
              startedAt: state.startedAt,
              endedAt: rpcRes.session.ended_at ?? occurredAt,
              durationSeconds: 0,
              terminationReason:
                rpcRes.session.termination_reason ??
                'Automatically terminated after reaching 3 recorded violations.',
            },
      };
    }
  } catch (err) {
    console.warn('[Certie] Violation RPC sync failed, persisted locally:', err);
    if (terminated) {
      updatedState = {
        ...updatedState,
        status: 'FLAGGED',
        endedAt: occurredAt,
        pausedAt: null,
        terminationReason: 'Automatically terminated after reaching 3 recorded violations.',
        result: {
          sessionId: state.sessionId,
          status: 'FLAGGED',
          score: 0,
          correctAnswers: 0,
          incorrectAnswers: 0,
          unansweredCount: state.certification.total_questions,
          totalQuestions: state.certification.total_questions,
          violationCount: MAX_VIOLATIONS,
          startedAt: state.startedAt,
          endedAt: occurredAt,
          durationSeconds: state.startedAt
            ? Math.max(0, Math.round((now - Date.parse(state.startedAt)) / 1000))
            : 0,
          terminationReason: 'Automatically terminated after reaching 3 recorded violations.',
        },
      };
    }
  }

  await setExamState(updatedState);

  return {
    recorded: true,
    terminated,
    violation: recordedViolation,
    state: updatedState,
  };
}
