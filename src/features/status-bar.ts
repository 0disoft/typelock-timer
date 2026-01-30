// @AI:CONTEXT Status bar rendering for lock and timer state.

import * as vscode from 'vscode';
import type { TimerController, TimerState } from '../core/timer';
import type { FocusLog } from '../core/focus-log';
import { formatDurationMs } from '../core/time';

export const LOCK_CONTEXT_KEY = 'typelockTimer.isLocked';

const renderStatusText = (state: TimerState, focusLog: FocusLog): string => {
  const todayLabel = focusLog.getTodayLabel();
  if (state.isLocked) {
    return `$(lock) TypeLock: Locked • Today ${todayLabel}`;
  }
  return `$(clock) TypeLock: ${formatDurationMs(state.remainingMs)} • Today ${todayLabel}`;
};

export const createStatusBar = (controller: TimerController, focusLog: FocusLog): vscode.Disposable => {
  const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  item.name = 'TypeLock Timer';

  const update = (state: TimerState) => {
    item.text = renderStatusText(state, focusLog);
    item.tooltip = state.isLocked
      ? 'Click to start the timer and unlock typing.'
      : 'Click to stop and lock typing.';
    item.command = state.isLocked
      ? 'typelock-timer.startTimer'
      : 'typelock-timer.stopTimer';

    void vscode.commands.executeCommand('setContext', LOCK_CONTEXT_KEY, state.isLocked);
  };

  const unsubscribe = controller.onChange(update);
  update(controller.getState());
  item.show();

  return {
    dispose: () => {
      unsubscribe();
      item.dispose();
    },
  };
};
