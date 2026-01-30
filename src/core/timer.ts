// @AI:CONTEXT In-memory timer controller for lock/unlock state.

import { SECOND_MS } from './time';

export type TimerState = {
  isLocked: boolean;
  isRunning: boolean;
  remainingMs: number;
  durationMs: number;
};

export type TimerListener = (state: TimerState) => void;

export type TimerController = {
  start: (durationMs: number) => void;
  stop: () => void;
  lock: () => void;
  getState: () => TimerState;
  onChange: (listener: TimerListener) => () => void;
  dispose: () => void;
};

export const createTimerController = (startLocked = true): TimerController => {
  let state: TimerState = {
    isLocked: startLocked,
    isRunning: false,
    remainingMs: 0,
    durationMs: 0,
  };
  let endsAt = 0;
  let interval: NodeJS.Timeout | undefined;
  const listeners = new Set<TimerListener>();

  const emit = () => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  const clearIntervalSafe = () => {
    if (interval) {
      clearInterval(interval);
      interval = undefined;
    }
  };

  const lock = () => {
    clearIntervalSafe();
    endsAt = 0;
    state = {
      ...state,
      isLocked: true,
      isRunning: false,
      remainingMs: 0,
    };
    emit();
  };

  const updateRemaining = () => {
    if (!state.isRunning) {
      return;
    }
    const remainingMs = Math.max(0, endsAt - Date.now());
    if (remainingMs <= 0) {
      lock();
      return;
    }
    if (remainingMs !== state.remainingMs) {
      state = { ...state, remainingMs };
      emit();
    }
  };

  const start = (durationMs: number) => {
    const safeDuration = Math.max(0, Math.floor(durationMs));
    clearIntervalSafe();

    if (safeDuration === 0) {
      lock();
      return;
    }

    endsAt = Date.now() + safeDuration;
    state = {
      isLocked: false,
      isRunning: true,
      remainingMs: safeDuration,
      durationMs: safeDuration,
    };
    emit();

    interval = setInterval(updateRemaining, SECOND_MS);
  };

  const stop = () => {
    lock();
  };

  const getState = () => state;

  const onChange = (listener: TimerListener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const dispose = () => {
    clearIntervalSafe();
    listeners.clear();
  };

  return {
    start,
    stop,
    lock,
    getState,
    onChange,
    dispose,
  };
};
