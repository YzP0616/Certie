import { useEffect } from 'react';
import type { MonitoringEventType, MonitoringPolicyType } from '@certie/shared';
import { enqueueMonitoringEvent, flushMonitoringQueue } from './eventQueue';

interface UsePortalMonitorOptions {
  active: boolean;
  policy: MonitoringPolicyType;
}

async function emitEvent(
  eventType: MonitoringEventType,
  description: string,
  forceViolation?: boolean
): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    try {
      await chrome.runtime.sendMessage({
        type: 'CERTIE_RECORD_EVENT',
        eventType,
        description,
        forceViolation,
      });
      return;
    } catch {
      // Fallback to direct queue
    }
  }
  await enqueueMonitoringEvent({ eventType, description, forceViolation });
}

export function usePortalMonitor({ active, policy }: UsePortalMonitorOptions): void {
  // Always flush queued events when browser comes back online
  useEffect(() => {
    const onOnline = () => {
      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        chrome.runtime.sendMessage({ type: 'CERTIE_FLUSH_QUEUE' }).catch(() => {
          void flushMonitoringQueue();
        });
      } else {
        void flushMonitoringQueue();
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  useEffect(() => {
    if (!active) return;

    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage({ type: 'CERTIE_REGISTER_PORTAL_TAB' }).catch(() => {});
    }

    if (policy !== 'ASSESSMENT') return;

    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      void emitEvent(
        'COPY_ATTEMPT',
        `Restricted ${e.type} attempt on Certie portal during Assessment Monitoring.`,
        true
      );
    };

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      void emitEvent(
        'PASTE_ATTEMPT',
        'Restricted paste attempt on Certie portal during Assessment Monitoring.',
        true
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toUpperCase();
      const mod = e.ctrlKey || e.metaKey;
      if (key === 'F12' || (mod && e.shiftKey && (key === 'I' || key === 'J' || key === 'C'))) {
        e.preventDefault();
        void emitEvent(
          'SHORTCUT_ATTEMPT',
          'Restricted developer-tools shortcut detected during Assessment Monitoring.',
          true
        );
      }
    };

    document.addEventListener('copy', handleCopy);
    document.addEventListener('cut', handleCopy);
    document.addEventListener('paste', handlePaste);
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('cut', handleCopy);
      document.removeEventListener('paste', handlePaste);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [active, policy]);
}
