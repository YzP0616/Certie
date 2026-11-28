import { useEffect, useRef } from 'react';
import type { ViolationType } from '@certie/shared';
import { reportExamViolation } from './reportViolation';

interface UseExamMonitorOptions {
  active: boolean;
  onFullscreenLost: () => void;
  onViolationRecorded?: (violationType: ViolationType, count: number, terminated: boolean) => void;
  onReturnFocus?: () => void;
}

export function useExamMonitor({
  active,
  onFullscreenLost,
  onViolationRecorded,
  onReturnFocus,
}: UseExamMonitorOptions): void {
  const onFullscreenLostRef = useRef(onFullscreenLost);
  const onViolationRecordedRef = useRef(onViolationRecorded);
  const onReturnFocusRef = useRef(onReturnFocus);
  const wasBlurredRef = useRef(false);

  onFullscreenLostRef.current = onFullscreenLost;
  onViolationRecordedRef.current = onViolationRecorded;
  onReturnFocusRef.current = onReturnFocus;

  useEffect(() => {
    if (!active) return;

    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage({ type: 'CERTIE_REGISTER_EXAM_TAB' }).catch(() => {
        // Ignore transient wakeup error
      });
    }

    const triggerViolation = async (type: ViolationType, description: string) => {
      const outcome = await reportExamViolation(type, description);
      if (outcome.recorded && outcome.state) {
        onViolationRecordedRef.current?.(
          type,
          outcome.state.violationCount,
          outcome.terminated
        );
      }
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        onFullscreenLostRef.current();
        void triggerViolation(
          'FULLSCREEN_EXIT',
          'Student exited fullscreen mode during an active examination.'
        );
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        wasBlurredRef.current = true;
        void triggerViolation(
          'TAB_SWITCH',
          'Examination tab became hidden (tab switch or window minimized).'
        );
      } else if (document.visibilityState === 'visible' && wasBlurredRef.current) {
        wasBlurredRef.current = false;
        onReturnFocusRef.current?.();
      }
    };

    const handleWindowBlur = () => {
      wasBlurredRef.current = true;
      void triggerViolation(
        'WINDOW_BLUR',
        'Examination window lost active focus.'
      );
    };

    const handleWindowFocus = () => {
      if (wasBlurredRef.current) {
        wasBlurredRef.current = false;
        onReturnFocusRef.current?.();
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleCopyOrCut = (e: ClipboardEvent) => {
      e.preventDefault();
      void triggerViolation(
        'COPY_ATTEMPT',
        `Restricted ${e.type} operation attempted inside examination interface.`
      );
    };

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      void triggerViolation(
        'PASTE_ATTEMPT',
        'Restricted paste operation attempted inside examination interface.'
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toUpperCase();
      const mod = e.ctrlKey || e.metaKey;

      if (key === 'F12') {
        e.preventDefault();
        void triggerViolation(
          'SHORTCUT_ATTEMPT',
          'Restricted developer-tools key (F12) pressed during examination.'
        );
        return;
      }

      if (mod && e.shiftKey && (key === 'I' || key === 'J' || key === 'C')) {
        e.preventDefault();
        void triggerViolation(
          'SHORTCUT_ATTEMPT',
          `Restricted developer-tools shortcut (${e.ctrlKey ? 'Ctrl' : 'Cmd'}+Shift+${key}) attempted.`
        );
        return;
      }

      if (mod && key === 'U') {
        e.preventDefault();
        void triggerViolation(
          'SHORTCUT_ATTEMPT',
          'Restricted page-source shortcut attempted during examination.'
        );
        return;
      }

      if (mod && (key === 'C' || key === 'X')) {
        e.preventDefault();
        void triggerViolation(
          'COPY_ATTEMPT',
          `Restricted copy/cut shortcut (${e.ctrlKey ? 'Ctrl' : 'Cmd'}+${key}) attempted.`
        );
        return;
      }

      if (mod && key === 'V') {
        e.preventDefault();
        void triggerViolation(
          'PASTE_ATTEMPT',
          `Restricted paste shortcut (${e.ctrlKey ? 'Ctrl' : 'Cmd'}+V) attempted.`
        );
        return;
      }

      if (mod && (key === 'P' || key === 'S')) {
        e.preventDefault();
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopyOrCut);
    document.addEventListener('cut', handleCopyOrCut);
    document.addEventListener('paste', handlePaste);
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopyOrCut);
      document.removeEventListener('cut', handleCopyOrCut);
      document.removeEventListener('paste', handlePaste);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [active]);
}
