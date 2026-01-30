// @AI:CONTEXT Composition root for the TypeLock Timer extension.

import * as vscode from 'vscode';
import { MINUTE_MS } from './core/time';
import { createFocusLog } from './core/focus-log';
import { createTimerController } from './core/timer';
import { createStatusBar } from './features/status-bar';
import { registerTypingGuard } from './features/typing-guard';
import { createLogger } from './services/logger';

const DEFAULT_MINUTES = 30;
const MIN_MINUTES = 1;
const MAX_MINUTES = 12 * 60;

export const activate = (context: vscode.ExtensionContext): void => {
  const logger = createLogger();
  context.subscriptions.push(logger);

  const timer = createTimerController(true);
  context.subscriptions.push({ dispose: () => timer.dispose() });

  const focusLog = createFocusLog(context.globalState);

  let lastDurationMinutes = DEFAULT_MINUTES;
  const notifyLocked = createLockedNotifier();

  registerTypingGuard(context, {
    isLocked: () => timer.getState().isLocked,
    onBlocked: () => notifyLocked(),
  });

  let activeSessionStart = 0;
  const startTimer = vscode.commands.registerCommand('typelock-timer.startTimer', () => {
    void promptForTimerMinutes(lastDurationMinutes).then((minutes) => {
      if (minutes === null) {
        return;
      }
      lastDurationMinutes = minutes;
      timer.start(minutes * MINUTE_MS);
      activeSessionStart = Date.now();
      logger.info(`Timer started for ${minutes} minutes.`);
    });
  });

  const stopTimer = vscode.commands.registerCommand('typelock-timer.stopTimer', () => {
    if (activeSessionStart > 0) {
      void focusLog.recordSession({
        startedAt: activeSessionStart,
        endedAt: Date.now(),
        durationMs: Math.max(0, Date.now() - activeSessionStart),
      });
      activeSessionStart = 0;
    }
    timer.stop();
    logger.info('Timer stopped and typing locked.');
  });

  context.subscriptions.push(startTimer, stopTimer);

  const unsubscribe = timer.onChange((state) => {
    if (state.isLocked && activeSessionStart > 0) {
      void focusLog.recordSession({
        startedAt: activeSessionStart,
        endedAt: Date.now(),
        durationMs: Math.max(0, Date.now() - activeSessionStart),
      });
      activeSessionStart = 0;
    }
  });
  context.subscriptions.push({ dispose: unsubscribe });

  const statusBar = createStatusBar(timer, focusLog);
  context.subscriptions.push(statusBar);
};

export const deactivate = (): void => {};

const promptForTimerMinutes = (lastMinutes: number): Thenable<number | null> => {
  return vscode.window.showInputBox({
    title: 'TypeLock Timer',
    prompt: 'Enter the focus duration in minutes',
    value: `${lastMinutes}`,
    validateInput: validateMinutesInput,
  }).then((value) => {
    if (!value) {
      return null;
    }
    const minutes = Number(value.trim());
    if (!Number.isFinite(minutes)) {
      return null;
    }
    return clampMinutes(minutes);
  });
};

const validateMinutesInput = (value: string): string | undefined => {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Enter a number of minutes.';
  }
  const minutes = Number(trimmed);
  if (!Number.isFinite(minutes)) {
    return 'Enter a valid number.';
  }
  if (minutes < MIN_MINUTES) {
    return `Minimum is ${MIN_MINUTES} minute.`;
  }
  if (minutes > MAX_MINUTES) {
    return `Maximum is ${MAX_MINUTES} minutes.`;
  }
  return undefined;
};

const clampMinutes = (value: number): number => {
  const rounded = Math.round(value);
  if (rounded < MIN_MINUTES) {
    return MIN_MINUTES;
  }
  if (rounded > MAX_MINUTES) {
    return MAX_MINUTES;
  }
  return rounded;
};

const createLockedNotifier = (): (() => void) => {
  let lastNotifiedAt = 0;
  const cooldownMs = 1500;
  return () => {
    const now = Date.now();
    if (now - lastNotifiedAt < cooldownMs) {
      return;
    }
    lastNotifiedAt = now;
    void vscode.window.setStatusBarMessage('TypeLock Timer: Locked', cooldownMs);
  };
};
