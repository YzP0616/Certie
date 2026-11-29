import {
  EVENT_META,
  URL_LOG_COOLDOWN_MS,
  VIOLATION_COOLDOWN_MS,
  type LocalMonitoringState,
  type MonitoringEvent,
  type MonitoringEventType,
  type QueuedMonitoringEvent,
} from '@certie/shared';
import { syncMonitoringEventsRpc } from '../services/monitoringService';
import {
  getIgnoreBlurUntil,
  getLastUrlLogTimestamp,
  getLastViolationTimestamp,
  getMonitoringState,
  setLastUrlLogTimestamp,
  setLastViolationTimestamp,
  setMonitoringState,
} from '../services/storage';
import { isSupabaseConfigured } from '../services/supabase';

let queueMutex: Promise<unknown> = Promise.resolve();

export function computeElapsedSeconds(state: LocalMonitoringState, nowMs = Date.now()): number {
  const session = state.activeSession;
  if (!session?.started_at) return session?.total_monitored_seconds ?? 0;
  const startMs = Date.parse(session.started_at);
  if (Number.isNaN(startMs)) return session.total_monitored_seconds;

  const endMs =
    session.ended_at && (session.status === 'ENDED' || session.status === 'FLAGGED')
      ? Date.parse(session.ended_at)
      : state.pausedAt
      ? Date.parse(state.pausedAt)
      : nowMs;

  const derived = Math.max(0, Math.floor((endMs - startMs - state.totalPausedMs) / 1000));
  return Math.max(session.total_monitored_seconds, derived);
}

export interface RecordEventParams {
  eventType: MonitoringEventType;
  description?: string;
  targetUrl?: string | null;
  forceViolation?: boolean;
}

export interface RecordEventResult {
  recorded: boolean;
  flagged: boolean;
  reason?: string;
  state: LocalMonitoringState;
}

export function enqueueMonitoringEvent(params: RecordEventParams): Promise<RecordEventResult> {
  const next = queueMutex.then(
    () => processMonitoringEvent(params),
    () => processMonitoringEvent(params)
  );
  queueMutex = next;
  return next;
}

export function flushMonitoringQueue(): Promise<{
  syncedCount: number;
  flagged: boolean;
  error?: string;
}> {
  const next = queueMutex.then(
    () => processFlushQueue(),
    () => processFlushQueue()
  );
  queueMutex = next;
  return next;
}

function shouldTreatAsViolation(
  state: LocalMonitoringState,
  eventType: MonitoringEventType,
  explicit?: boolean
): boolean {
  if (typeof explicit === 'boolean') return explicit;
  const policy = state.activeCertification?.monitoring_policy ?? 'COURSE';

  if (policy === 'COURSE') {
    // Course monitoring logs ordinary tab switches & focus shifts as activity without
    // treating them as terminating violations; off-domain navigation & restricted
    // shortcuts are still flagged for instructor visibility.
    return (
      eventType === 'OFF_DOMAIN_NAVIGATION' ||
      eventType === 'COPY_ATTEMPT' ||
      eventType === 'PASTE_ATTEMPT' ||
      eventType === 'SHORTCUT_ATTEMPT'
    );
  }

  // Assessment monitoring treats integrity events as policy violations
  return (
    eventType === 'TAB_SWITCH' ||
    eventType === 'WINDOW_BLUR' ||
    eventType === 'FULLSCREEN_EXIT' ||
    eventType === 'OFF_DOMAIN_NAVIGATION' ||
    eventType === 'COPY_ATTEMPT' ||
    eventType === 'PASTE_ATTEMPT' ||
    eventType === 'SHORTCUT_ATTEMPT'
  );
}

async function processMonitoringEvent(params: RecordEventParams): Promise<RecordEventResult> {
  const state = await getMonitoringState();
  const session = state.activeSession;
  const cert = state.activeCertification;

  if (!session || !cert || session.status !== 'ACTIVE') {
    return { recorded: false, flagged: false, reason: 'No active session', state };
  }

  const now = Date.now();
  const isViolation = shouldTreatAsViolation(state, params.eventType, params.forceViolation);

  if (params.eventType === 'WINDOW_BLUR') {
    const ignoreUntil = await getIgnoreBlurUntil();
    if (now < ignoreUntil) {
      return { recorded: false, flagged: false, reason: 'Focus transition guard', state };
    }
  }

  // Deduplicate rapid correlated focus/tab/blur/fullscreen events without swallowing
  // distinct off-domain URL navigations like opening ChatGPT right after a tab switch.
  if (
    params.eventType === 'OFF_DOMAIN_NAVIGATION' ||
    params.eventType === 'ALLOWED_DOMAIN_VISIT' ||
    params.eventType === 'URL_NAVIGATION'
  ) {
    const lastUrlTs = await getLastUrlLogTimestamp();
    const lastMatchingUrl = [...state.events]
      .reverse()
      .find(
        (e) =>
          e.event_type === params.eventType &&
          e.target_url === (params.targetUrl ?? null)
      );
    if (
      lastMatchingUrl &&
      now - Date.parse(lastMatchingUrl.occurred_at) < URL_LOG_COOLDOWN_MS &&
      now - lastUrlTs < URL_LOG_COOLDOWN_MS
    ) {
      return { recorded: false, flagged: false, reason: 'Duplicate URL navigation', state };
    }
    await setLastUrlLogTimestamp(now);
  } else if (isViolation) {
    const lastTs = await getLastViolationTimestamp();
    if (now - lastTs < VIOLATION_COOLDOWN_MS) {
      return { recorded: false, flagged: false, reason: 'Violation cooldown', state };
    }
    await setLastViolationTimestamp(now);
  }

  const occurredAt = new Date(now).toISOString();
  const clientEventId = crypto.randomUUID();
  const nextViolations = isViolation ? session.violation_count + 1 : session.violation_count;

  const queued: QueuedMonitoringEvent = {
    clientEventId,
    sessionId: session.id,
    eventType: params.eventType,
    isViolation,
    description: params.description || EVENT_META[params.eventType].defaultDescription,
    targetUrl: params.targetUrl ?? null,
    occurredAt,
  };

  const localEvent: MonitoringEvent = {
    id: clientEventId,
    session_id: session.id,
    client_event_id: clientEventId,
    event_type: queued.eventType,
    is_violation: isViolation,
    description: queued.description,
    target_url: queued.targetUrl,
    sequence_number: isViolation ? nextViolations : null,
    occurred_at: occurredAt,
    created_at: occurredAt,
  };

  const updatedUrls =
    queued.targetUrl && !session.urls_visited.includes(queued.targetUrl)
      ? [...session.urls_visited, queued.targetUrl]
      : session.urls_visited;

  const shouldFlag =
    session.policy_snapshot === 'ASSESSMENT' &&
    cert.auto_terminate &&
    nextViolations >= cert.violation_threshold;

  const nextState: LocalMonitoringState = {
    ...state,
    activeSession: {
      ...session,
      violation_count: nextViolations,
      urls_visited: updatedUrls,
      total_monitored_seconds: computeElapsedSeconds(state, now),
      status: shouldFlag ? 'FLAGGED' : session.status,
      ended_at: shouldFlag ? occurredAt : session.ended_at,
      termination_reason: shouldFlag
        ? `Automatically terminated under Assessment Monitoring after ${nextViolations} recorded violations.`
        : session.termination_reason,
    },
    events: [...state.events, localEvent],
    queuedEvents: [...state.queuedEvents, queued],
  };

  await setMonitoringState(nextState);

  const flushRes = await processFlushQueue();
  const finalState = await getMonitoringState();

  return {
    recorded: true,
    flagged: flushRes.flagged || finalState.activeSession?.status === 'FLAGGED',
    state: finalState,
  };
}

async function processFlushQueue(): Promise<{
  syncedCount: number;
  flagged: boolean;
  error?: string;
}> {
  const state = await getMonitoringState();
  const session = state.activeSession;
  if (!session || state.queuedEvents.length === 0 || !isSupabaseConfigured()) {
    return { syncedCount: 0, flagged: false };
  }

  const batch = state.queuedEvents.filter((e) => e.sessionId === session.id);
  if (batch.length === 0) {
    return { syncedCount: 0, flagged: false };
  }

  try {
    const elapsed = computeElapsedSeconds(state);
    const res = await syncMonitoringEventsRpc(session.id, batch, elapsed);
    const syncedIds = new Set(batch.map((b) => b.clientEventId));

    const latest = await getMonitoringState();
    await setMonitoringState({
      ...latest,
      activeSession: res.session,
      queuedEvents: latest.queuedEvents.filter((q) => !syncedIds.has(q.clientEventId)),
      lastSyncedAt: new Date().toISOString(),
    });

    return { syncedCount: batch.length, flagged: res.flagged };
  } catch (err) {
    return {
      syncedCount: 0,
      flagged: false,
      error: err instanceof Error ? err.message : 'Offline — events kept in local queue.',
    };
  }
}
