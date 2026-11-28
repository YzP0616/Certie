import type { LocalExamSessionState } from '@certie/shared';

const EXAM_STATE_KEY = 'certie_exam_state';
const LAST_VIOLATION_TS_KEY = 'certie_last_violation_ts';
const IGNORE_BLUR_UNTIL_KEY = 'certie_ignore_blur_until';

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

export async function getExamState(): Promise<LocalExamSessionState | null> {
  if (hasChromeStorage()) {
    const data = await chrome.storage.local.get(EXAM_STATE_KEY);
    return (data[EXAM_STATE_KEY] as LocalExamSessionState | undefined) ?? null;
  }
  const raw = localStorage.getItem(EXAM_STATE_KEY);
  return raw ? (JSON.parse(raw) as LocalExamSessionState) : null;
}

export async function setExamState(state: LocalExamSessionState | null): Promise<void> {
  if (hasChromeStorage()) {
    if (state === null) {
      await chrome.storage.local.remove([
        EXAM_STATE_KEY,
        LAST_VIOLATION_TS_KEY,
        IGNORE_BLUR_UNTIL_KEY,
      ]);
    } else {
      await chrome.storage.local.set({ [EXAM_STATE_KEY]: state });
    }
    return;
  }
  if (state === null) {
    localStorage.removeItem(EXAM_STATE_KEY);
  } else {
    localStorage.setItem(EXAM_STATE_KEY, JSON.stringify(state));
  }
}

export async function updateExamState(
  updater: (prev: LocalExamSessionState | null) => LocalExamSessionState | null
): Promise<LocalExamSessionState | null> {
  const current = await getExamState();
  const next = updater(current);
  await setExamState(next);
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

export async function setIgnoreBlurUntil(ts: number): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [IGNORE_BLUR_UNTIL_KEY]: ts });
    return;
  }
  localStorage.setItem(IGNORE_BLUR_UNTIL_KEY, String(ts));
}

export async function getIgnoreBlurUntil(): Promise<number> {
  if (hasChromeStorage()) {
    const data = await chrome.storage.local.get(IGNORE_BLUR_UNTIL_KEY);
    return Number(data[IGNORE_BLUR_UNTIL_KEY] ?? 0);
  }
  return Number(localStorage.getItem(IGNORE_BLUR_UNTIL_KEY) ?? 0);
}

export function subscribeExamState(
  callback: (state: LocalExamSessionState | null) => void
): () => void {
  if (hasChromeStorage() && chrome.storage.onChanged) {
    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ) => {
      if (areaName === 'local' && EXAM_STATE_KEY in changes) {
        callback((changes[EXAM_STATE_KEY].newValue as LocalExamSessionState | undefined) ?? null);
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === EXAM_STATE_KEY) {
      callback(e.newValue ? (JSON.parse(e.newValue) as LocalExamSessionState) : null);
    }
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
