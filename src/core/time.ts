// @AI:CONTEXT Shared time utilities for TypeLock Timer.

export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;

const pad2 = (value: number): string => value.toString().padStart(2, '0');

export const formatDurationMs = (totalMs: number): string => {
  const safeMs = Math.max(0, Math.floor(totalMs));
  const totalSeconds = Math.ceil(safeMs / SECOND_MS);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  if (hours > 0) {
    return `${hours}:${pad2(minutes)}:${pad2(seconds)}`;
  }

  return `${pad2(totalMinutes)}:${pad2(seconds)}`;
};
