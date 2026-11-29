import type { LocalMonitoringState } from '@certie/shared';

const MONITORING_STATE_KEY = 'certie_monitoring_state';
const LAST_VIOLATION_TS_KEY = 'certie_last_violation_ts';
const LAST_URL_LOG_TS_KEY = 'certie_last_url_log_ts';
const IGNORE_BLUR_UNTIL_KEY = 'certie_ignore_blur_until';

export const EMPTY_MONITORING_STATE: LocalMonitoringState = {
  student: null,
  activeSession: null,
  activeEnrollment: null,
  activeCertification: null,
  events: [],
  queuedEvents: [],
  courseTabId: null,
  portalTabId: null,
  windowId: null,
  requireFullscreen: false,
  pausedAt: null,
  totalPausedMs: 0,
  lastSyncedAt: null,
};

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

export async function getMonitoringState(): Promise<LocalMonitoringState> {
  if (hasChromeStorage()) {
    const data = await chrome.storage.local.get(MONITORING_STATE_KEY);
    return (
      (data[MONITORING_STATE_KEY] as LocalMonitoringState | undefined) ?? {
        ...EMPTY_MONITORING_STATE,
      }
    );
  }
  const raw = localStorage.getItem(MONITORING_STATE_KEY);
  return raw ? (JSON.parse(raw) as LocalMonitoringState) : { ...EMPTY_MONITORING_STATE };
}

export async function setMonitoringState(state: LocalMonitoringState): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [MONITORING_STATE_KEY]: state });
    return;
  }
  localStorage.setItem(MONITORING_STATE_KEY, JSON.stringify(state));
}

export async function updateMonitoringState(
  updater: (prev: LocalMonitoringState) => LocalMonitoringState
): Promise<LocalMonitoringState> {
  const current = await getMonitoringState();
  const next = updater(current);
  await setMonitoringState(next);
  return next;
}

export async function getLastViolationTimestamp(): Promise<number> {
  if (hasChromeStorage()) {
    const data = await chrome.storage.local.get(LAST_VIOLATION_TS_KEY);
    return Number(data[LAST_VIOLATION_TS_KEY] ?? 0);
  }
  return Number(localStorage.getItem(LAST_VIOLATION_TS_KEY) ?? 0);
}

export async function setLastViolationTimestamp(ts: number): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [LAST_VIOLATION_TS_KEY]: ts });
    return;
  }
  localStorage.setItem(LAST_VIOLATION_TS_KEY, String(ts));
}

export async function getLastUrlLogTimestamp(): Promise<number> {
  if (hasChromeStorage()) {
    const data = await chrome.storage.local.get(LAST_URL_LOG_TS_KEY);
    return Number(data[LAST_URL_LOG_TS_KEY] ?? 0);
  }
  return Number(localStorage.getItem(LAST_URL_LOG_TS_KEY) ?? 0);
}

export async function setLastUrlLogTimestamp(ts: number): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [LAST_URL_LOG_TS_KEY]: ts });
    return;
  }
  localStorage.setItem(LAST_URL_LOG_TS_KEY, String(ts));
}

export async function getIgnoreBlurUntil(): Promise<number> {
  if (hasChromeStorage()) {
    const data = await chrome.storage.local.get(IGNORE_BLUR_UNTIL_KEY);
    return Number(data[IGNORE_BLUR_UNTIL_KEY] ?? 0);
  }
  return Number(localStorage.getItem(IGNORE_BLUR_UNTIL_KEY) ?? 0);
}

export async function setIgnoreBlurUntil(ts: number): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [IGNORE_BLUR_UNTIL_KEY]: ts });
    return;
  }
  localStorage.setItem(IGNORE_BLUR_UNTIL_KEY, String(ts));
}

export function subscribeMonitoringState(
  callback: (state: LocalMonitoringState) => void
): () => void {
  if (hasChromeStorage() && chrome.storage.onChanged) {
    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ) => {
      if (areaName === 'local' && MONITORING_STATE_KEY in changes) {
        callback(
          (changes[MONITORING_STATE_KEY].newValue as LocalMonitoringState | undefined) ?? {
            ...EMPTY_MONITORING_STATE,
          }
        );
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === MONITORING_STATE_KEY) {
      callback(
        e.newValue
          ? (JSON.parse(e.newValue) as LocalMonitoringState)
          : { ...EMPTY_MONITORING_STATE }
      );
    }
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
