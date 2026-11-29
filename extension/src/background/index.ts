import {
  isUrlAllowedForDomains,
  type Certification,
  type Enrollment,
  type MonitoringEvent,
  type MonitoringEventType,
  type MonitoringSession,
  type Profile,
} from '@certie/shared';
import {
  computeElapsedSeconds,
  enqueueMonitoringEvent,
  flushMonitoringQueue,
} from '../monitoring/eventQueue';
import {
  EMPTY_MONITORING_STATE,
  getMonitoringState,
  setIgnoreBlurUntil,
  setMonitoringState,
  updateMonitoringState,
} from '../services/storage';

const PORTAL_PAGE_PREFIX = chrome.runtime.getURL('portal.html');
const SYNC_ALARM_NAME = 'certie-sync-alarm';

export interface TrackingStartPayload {
  student: Profile;
  enrollment: Enrollment;
  certification: Certification;
  session: MonitoringSession;
  events: MonitoringEvent[];
  redirectCurrentTab?: boolean;
}

export type BackgroundMessage =
  | { type: 'CERTIE_PING' }
  | { type: 'CERTIE_START_FROM_TRACKING'; payload: TrackingStartPayload }
  | { type: 'CERTIE_OPEN_PORTAL' }
  | { type: 'CERTIE_REGISTER_PORTAL_TAB' }
  | { type: 'CERTIE_LAUNCH_COURSE'; url: string; requireFullscreen: boolean }
  | { type: 'CERTIE_FOCUS_COURSE_TAB' }
  | { type: 'CERTIE_RESTORE_FULLSCREEN' }
  | {
      type: 'CERTIE_RECORD_EVENT';
      eventType: MonitoringEventType;
      description?: string;
      targetUrl?: string | null;
      forceViolation?: boolean;
    }
  | { type: 'CERTIE_FLUSH_QUEUE' };

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(SYNC_ALARM_NAME, { periodInMinutes: 1 });
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create(SYNC_ALARM_NAME, { periodInMinutes: 1 });
  void flushMonitoringQueue();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SYNC_ALARM_NAME) {
    void flushMonitoringQueue();
  }
});

async function openOrFocusPortalTab(): Promise<void> {
  const existing = await chrome.tabs.query({ url: `${PORTAL_PAGE_PREFIX}*` });
  if (existing.length > 0 && existing[0].id !== undefined) {
    await chrome.tabs.update(existing[0].id, { active: true });
    if (existing[0].windowId !== undefined) {
      await chrome.windows.update(existing[0].windowId, { focused: true });
    }
    return;
  }
  const created = await chrome.tabs.create({ url: PORTAL_PAGE_PREFIX, active: true });
  await updateMonitoringState((prev) => ({
    ...prev,
    portalTabId: created.id ?? prev.portalTabId,
    windowId: created.windowId ?? prev.windowId,
  }));
}

async function checkFullscreenIntegrity(windowId: number | null): Promise<void> {
  if (windowId === null) return;
  const state = await getMonitoringState();
  const session = state.activeSession;
  if (
    !session ||
    session.status !== 'ACTIVE' ||
    !state.requireFullscreen ||
    state.windowId !== windowId
  ) {
    return;
  }

  try {
    const win = await chrome.windows.get(windowId);
    if (win.state && win.state !== 'fullscreen') {
      await enqueueMonitoringEvent({
        eventType: 'FULLSCREEN_EXIT',
        description:
          'Browser window exited required fullscreen mode during assessment monitoring.',
        forceViolation: true,
      });
    }
  } catch {
    // Window closed
  }
}

async function ensureWindowFullscreen(windowId: number): Promise<void> {
  try {
    await chrome.windows.update(windowId, { state: 'fullscreen' });
  } catch {
    // Retry once shortly after tab update finishes
    setTimeout(() => {
      chrome.windows.update(windowId, { state: 'fullscreen' }).catch(() => {});
    }, 350);
  }
}

async function launchExternalCourseTab(
  url: string,
  requireFullscreen: boolean,
  senderTab?: chrome.tabs.Tab
): Promise<{ tabId: number | null; windowId: number | null }> {
  await setIgnoreBlurUntil(Date.now() + 2000);

  const windowId = senderTab?.windowId ?? undefined;
  const created = await chrome.tabs.create({
    url,
    active: true,
    windowId,
  });

  const resolvedWindowId = created.windowId ?? windowId ?? null;
  if (requireFullscreen && resolvedWindowId !== null) {
    await ensureWindowFullscreen(resolvedWindowId);
  }

  await updateMonitoringState((prev) => ({
    ...prev,
    portalTabId: senderTab?.id ?? prev.portalTabId,
    courseTabId: created.id ?? null,
    windowId: resolvedWindowId,
    requireFullscreen,
  }));

  await enqueueMonitoringEvent({
    eventType: 'ALLOWED_DOMAIN_VISIT',
    description: `Opened assigned external course URL.`,
    targetUrl: url,
    forceViolation: false,
  });

  return {
    tabId: created.id ?? null,
    windowId: resolvedWindowId,
  };
}

// Track tab switches during ACTIVE external certification monitoring
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const state = await getMonitoringState();
  const session = state.activeSession;
  const cert = state.activeCertification;
  if (!session || !cert || session.status !== 'ACTIVE') return;

  if (state.requireFullscreen) {
    await checkFullscreenIntegrity(state.windowId);
  }

  // Switching between the Certie Portal tab and the Course tab is permitted
  if (
    activeInfo.tabId === state.courseTabId ||
    activeInfo.tabId === state.portalTabId
  ) {
    return;
  }

  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    const url = tab.url ?? '';
    if (url.startsWith(PORTAL_PAGE_PREFIX)) return;

    if (url && isUrlAllowedForDomains(url, cert.allowed_domains)) {
      // Allowed external course domain (e.g., course opened a sub-module or Credly tab)
      await enqueueMonitoringEvent({
        eventType: 'ALLOWED_DOMAIN_VISIT',
        description: 'Switched to a tab within an approved learning domain.',
        targetUrl: url,
        forceViolation: false,
      });
      return;
    }

    await enqueueMonitoringEvent({
      eventType: 'TAB_SWITCH',
      description:
        session.policy_snapshot === 'COURSE'
          ? 'Student switched to another browser tab (logged under Course Monitoring).'
          : 'Student switched away from the monitored assessment tab.',
      targetUrl: url || null,
    });
  } catch {
    await enqueueMonitoringEvent({
      eventType: 'TAB_SWITCH',
      description: 'Student switched away from the monitored course tab.',
    });
  }
});

// Track external URLs visited & detect off-domain navigation during ACTIVE monitoring
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (!changeInfo.url) return;
  const url = changeInfo.url;
  if (!url.startsWith('http://') && !url.startsWith('https://')) return;

  const state = await getMonitoringState();
  const session = state.activeSession;
  const cert = state.activeCertification;
  if (!session || !cert || session.status !== 'ACTIVE') return;

  const isMonitoredTab = tabId === state.courseTabId || tab.active;
  if (!isMonitoredTab) return;

  const allowed = isUrlAllowedForDomains(url, cert.allowed_domains);
  await enqueueMonitoringEvent({
    eventType: allowed ? 'ALLOWED_DOMAIN_VISIT' : 'OFF_DOMAIN_NAVIGATION',
    description: allowed
      ? 'Navigated within an approved course/certification domain.'
      : 'Navigated to a URL outside the assigned course and allowed domains.',
    targetUrl: url,
    forceViolation: !allowed,
  });
});

// Track browser window focus loss during ACTIVE monitoring
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  const state = await getMonitoringState();
  const session = state.activeSession;
  if (!session || session.status !== 'ACTIVE' || state.windowId === null) return;

  if (state.requireFullscreen) {
    await checkFullscreenIntegrity(state.windowId);
  }

  if (windowId === chrome.windows.WINDOW_ID_NONE || windowId !== state.windowId) {
    await enqueueMonitoringEvent({
      eventType: 'WINDOW_BLUR',
      description:
        session.policy_snapshot === 'COURSE'
          ? 'Browser window lost focus during Course Monitoring.'
          : 'Monitored browser window lost focus during Assessment Monitoring.',
    });
  }
});

// Detect window fullscreen exit in Assessment Monitoring without injecting into third-party pages
chrome.windows.onBoundsChanged.addListener(async (win) => {
  if (win.id !== undefined) {
    await checkFullscreenIntegrity(win.id);
  }
});

async function startSessionFromTracking(
  payload: TrackingStartPayload,
  senderTab?: chrome.tabs.Tab
): Promise<{ ok: boolean; redirected?: boolean; error?: string }> {
  if (!payload?.session || !payload?.certification || !payload?.enrollment || !payload?.student) {
    return { ok: false, error: 'Incomplete tracking session payload.' };
  }

  const requireFullscreen = payload.certification.monitoring_policy === 'ASSESSMENT';
  const targetTabId = senderTab?.id ?? null;
  const targetWindowId = senderTab?.windowId ?? null;

  await setIgnoreBlurUntil(Date.now() + 2500);

  const prev = await getMonitoringState();
  await setMonitoringState({
    ...EMPTY_MONITORING_STATE,
    student: payload.student,
    activeSession: payload.session,
    activeEnrollment: payload.enrollment,
    activeCertification: payload.certification,
    events: payload.events ?? [],
    queuedEvents: prev.queuedEvents.filter((q) => q.sessionId === payload.session.id),
    courseTabId: targetTabId,
    portalTabId: prev.portalTabId,
    windowId: targetWindowId,
    requireFullscreen,
    pausedAt: null,
    totalPausedMs: 0,
    lastSyncedAt: new Date().toISOString(),
  });

  await enqueueMonitoringEvent({
    eventType: 'ALLOWED_DOMAIN_VISIT',
    description: 'Redirected to assigned external certification platform via tracking link.',
    targetUrl: payload.certification.external_url,
    forceViolation: false,
  });

  let redirected = false;
  if (payload.redirectCurrentTab && targetTabId !== null) {
    await chrome.tabs.update(targetTabId, { url: payload.certification.external_url });
    redirected = true;
  }

  if (requireFullscreen && targetWindowId !== null) {
    await ensureWindowFullscreen(targetWindowId);
  }

  return { ok: true, redirected };
}

chrome.runtime.onMessage.addListener((message: BackgroundMessage, sender, sendResponse) => {
  if (message.type === 'CERTIE_PING') {
    sendResponse({
      ok: true,
      version: chrome.runtime.getManifest().version,
    });
    return false;
  }

  if (message.type === 'CERTIE_START_FROM_TRACKING') {
    startSessionFromTracking(message.payload, sender.tab)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === 'CERTIE_OPEN_PORTAL') {
    openOrFocusPortalTab()
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === 'CERTIE_REGISTER_PORTAL_TAB') {
    updateMonitoringState((prev) => ({
      ...prev,
      portalTabId: sender.tab?.id ?? prev.portalTabId,
      windowId: sender.tab?.windowId ?? prev.windowId,
    }))
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === 'CERTIE_LAUNCH_COURSE') {
    launchExternalCourseTab(message.url, message.requireFullscreen, sender.tab)
      .then((res) => sendResponse({ ok: true, ...res }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === 'CERTIE_FOCUS_COURSE_TAB') {
    getMonitoringState()
      .then(async (state) => {
        if (state.courseTabId !== null) {
          try {
            const tab = await chrome.tabs.get(state.courseTabId);
            if (tab.id !== undefined) {
              await chrome.tabs.update(tab.id, { active: true });
              if (tab.windowId !== undefined) {
                await chrome.windows.update(tab.windowId, { focused: true });
              }
              return { ok: true };
            }
          } catch {
            // Course tab was closed; reopen if activeCertification exists
          }
        }
        if (state.activeCertification?.external_url) {
          await launchExternalCourseTab(
            state.activeCertification.external_url,
            state.requireFullscreen
          );
        }
        return { ok: true };
      })
      .then((r) => sendResponse(r))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === 'CERTIE_RESTORE_FULLSCREEN') {
    getMonitoringState()
      .then(async (state) => {
        if (state.windowId !== null) {
          await setIgnoreBlurUntil(Date.now() + 1000);
          await chrome.windows.update(state.windowId, { state: 'fullscreen' });
        }
        return { ok: true };
      })
      .then((r) => sendResponse(r))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === 'CERTIE_RECORD_EVENT') {
    enqueueMonitoringEvent({
      eventType: message.eventType,
      description: message.description,
      targetUrl: message.targetUrl,
      forceViolation: message.forceViolation,
    })
      .then((outcome) => sendResponse(outcome))
      .catch((err) => sendResponse({ recorded: false, flagged: false, error: String(err) }));
    return true;
  }

  if (message.type === 'CERTIE_FLUSH_QUEUE') {
    getMonitoringState()
      .then(async (state) => {
        if (state.activeSession) {
          await updateMonitoringState((prev) =>
            prev.activeSession
              ? {
                  ...prev,
                  activeSession: {
                    ...prev.activeSession,
                    total_monitored_seconds: computeElapsedSeconds(prev),
                  },
                }
              : prev
          );
        }
        return flushMonitoringQueue();
      })
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ syncedCount: 0, flagged: false, error: String(err) }));
    return true;
  }

  return false;
});
