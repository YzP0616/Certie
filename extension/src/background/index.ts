import type { ViolationType } from '@certie/shared';
import { enqueueCentralViolation } from '../monitoring/violationManager';
import { getExamState, updateExamState } from '../services/storage';

const EXAM_PAGE_PREFIX = chrome.runtime.getURL('exam.html');

export type BackgroundMessage =
  | { type: 'CERTIE_REGISTER_EXAM_TAB' }
  | {
      type: 'CERTIE_REPORT_VIOLATION';
      violationType: ViolationType;
      description?: string;
    }
  | { type: 'CERTIE_OPEN_OR_FOCUS_EXAM'; forceEntry?: boolean };

async function openOrFocusExamTab(forceEntry = false): Promise<void> {
  const state = await getExamState();
  const targetUrl = forceEntry ? `${EXAM_PAGE_PREFIX}?view=entry` : EXAM_PAGE_PREFIX;

  if (!forceEntry && state && (state.status === 'READY' || state.status === 'IN_PROGRESS')) {
    if (state.examTabId !== null) {
      try {
        const tab = await chrome.tabs.get(state.examTabId);
        if (tab && tab.id !== undefined) {
          await chrome.tabs.update(tab.id, { active: true });
          if (tab.windowId !== undefined) {
            await chrome.windows.update(tab.windowId, { focused: true });
          }
          return;
        }
      } catch {
        // Tab was closed; open a fresh exam tab that restores persisted state
      }
    }
  }

  // Check if any existing tab already has exam.html open
  const existingTabs = await chrome.tabs.query({ url: `${EXAM_PAGE_PREFIX}*` });
  if (existingTabs.length > 0 && existingTabs[0].id !== undefined) {
    const tab = existingTabs[0];
    if (forceEntry) {
      await chrome.tabs.update(tab.id!, { url: targetUrl, active: true });
    } else {
      await chrome.tabs.update(tab.id!, { active: true });
    }
    if (tab.windowId !== undefined) {
      await chrome.windows.update(tab.windowId, { focused: true });
    }
    return;
  }

  const created = await chrome.tabs.create({ url: targetUrl, active: true });
  if (created.id !== undefined && state && (state.status === 'READY' || state.status === 'IN_PROGRESS')) {
    await updateExamState((prev) =>
      prev
        ? {
            ...prev,
            examTabId: created.id ?? null,
            examWindowId: created.windowId ?? null,
          }
        : null
    );
  }
}

// Monitor tab switches ONLY during an active IN_PROGRESS examination
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const state = await getExamState();
  if (!state || state.status !== 'IN_PROGRESS' || state.examTabId === null) {
    return;
  }

  if (activeInfo.tabId !== state.examTabId) {
    await enqueueCentralViolation(
      'TAB_SWITCH',
      'Student activated another browser tab during an active examination.'
    );
  }
});

// Monitor if the student navigates the exam tab away from the extension URL
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (!changeInfo.url) return;
  const state = await getExamState();
  if (!state || state.status !== 'IN_PROGRESS' || state.examTabId !== tabId) {
    return;
  }

  if (!changeInfo.url.startsWith(EXAM_PAGE_PREFIX)) {
    await enqueueCentralViolation(
      'TAB_SWITCH',
      'Student navigated the examination tab away from the active assessment.'
    );
  }
});

// Monitor browser window focus loss ONLY during an active IN_PROGRESS examination
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  const state = await getExamState();
  if (!state || state.status !== 'IN_PROGRESS' || state.examWindowId === null) {
    return;
  }

  if (windowId === chrome.windows.WINDOW_ID_NONE || windowId !== state.examWindowId) {
    await enqueueCentralViolation(
      'WINDOW_BLUR',
      'Examination browser window lost focus during an active assessment.'
    );
  }
});

chrome.runtime.onMessage.addListener((message: BackgroundMessage, sender, sendResponse) => {
  if (message.type === 'CERTIE_REGISTER_EXAM_TAB') {
    const tabId = sender.tab?.id ?? null;
    const windowId = sender.tab?.windowId ?? null;
    updateExamState((prev) =>
      prev
        ? {
            ...prev,
            examTabId: tabId,
            examWindowId: windowId,
          }
        : null
    )
      .then(() => sendResponse({ ok: true, tabId, windowId }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message.type === 'CERTIE_REPORT_VIOLATION') {
    enqueueCentralViolation(message.violationType, message.description)
      .then((outcome) => sendResponse(outcome))
      .catch((err) => sendResponse({ recorded: false, terminated: false, error: String(err) }));
    return true;
  }

  if (message.type === 'CERTIE_OPEN_OR_FOCUS_EXAM') {
    openOrFocusExamTab(Boolean(message.forceEntry))
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  return false;
});
