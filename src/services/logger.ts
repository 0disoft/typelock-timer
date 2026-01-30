// @AI:CONTEXT Central logging wrapper for the extension.

import * as vscode from 'vscode';

export type Logger = {
  info: (message: string) => void;
  warn: (message: string) => void;
  error: (message: string, error?: unknown) => void;
  dispose: () => void;
};

export const createLogger = (): Logger => {
  const channel = vscode.window.createOutputChannel('TypeLock Timer', { log: true });

  return {
    info: (message) => channel.appendLine(`[info] ${message}`),
    warn: (message) => channel.appendLine(`[warn] ${message}`),
    error: (message, error) => {
      if (error instanceof Error) {
        channel.appendLine(`[error] ${message}: ${error.message}`);
        return;
      }
      channel.appendLine(`[error] ${message}`);
    },
    dispose: () => channel.dispose(),
  };
};
