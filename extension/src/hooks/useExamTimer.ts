import { useEffect, useRef, useState } from 'react';

interface UseExamTimerOptions {
  startedAt: string | null;
  pausedAt: string | null;
  totalPausedMs: number;
  durationMinutes: number;
  active: boolean;
  onExpire: () => void;
}

export function computeRemainingSeconds(
  startedAt: string | null,
  pausedAt: string | null,
  totalPausedMs: number,
  durationMinutes: number,
  nowMs: number = Date.now()
): number {
  const totalMs = durationMinutes * 60_000;
  if (!startedAt) return durationMinutes * 60;
  const startMs = Date.parse(startedAt);
  if (Number.isNaN(startMs)) return durationMinutes * 60;

  const referenceEnd = pausedAt ? Date.parse(pausedAt) : nowMs;
  const elapsedMs = Math.max(0, referenceEnd - startMs - totalPausedMs);
  const remainingMs = Math.max(0, totalMs - elapsedMs);
  return Math.ceil(remainingMs / 1000);
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function useExamTimer({
  startedAt,
  pausedAt,
  totalPausedMs,
  durationMinutes,
  active,
  onExpire,
}: UseExamTimerOptions): number {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    computeRemainingSeconds(startedAt, pausedAt, totalPausedMs, durationMinutes)
  );
  const expiredTriggeredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    expiredTriggeredRef.current = false;
  }, [startedAt]);

  useEffect(() => {
    const update = () => {
      const next = computeRemainingSeconds(
        startedAt,
        pausedAt,
        totalPausedMs,
        durationMinutes
      );
      setRemainingSeconds(next);

      if (active && !pausedAt && startedAt && next <= 0 && !expiredTriggeredRef.current) {
        expiredTriggeredRef.current = true;
        onExpireRef.current();
      }
    };

    update();
    if (!active || pausedAt) return;

    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, [startedAt, pausedAt, totalPausedMs, durationMinutes, active]);

  return remainingSeconds;
}
