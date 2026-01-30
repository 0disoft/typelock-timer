// @AI:CONTEXT Guard typing and editing commands based on lock state.

import * as vscode from 'vscode';

export type TypingGuardDeps = {
  isLocked: () => boolean;
  onBlocked?: (commandId: string) => void;
};

const BLOCKED_COMMANDS: Array<{ id: string; defaultId?: string; }> = [
  { id: 'type', defaultId: 'default:type' },
  { id: 'editor.action.clipboardPasteAction' },
  { id: 'editor.action.clipboardCutAction' },
  { id: 'deleteLeft' },
  { id: 'deleteRight' },
  { id: 'deleteWordLeft' },
  { id: 'deleteWordRight' },
  { id: 'editor.action.deleteLines' },
  { id: 'editor.action.insertLineBefore' },
  { id: 'editor.action.insertLineAfter' },
];

export const registerTypingGuard = (
  context: vscode.ExtensionContext,
  deps: TypingGuardDeps
): void => {
  const { isLocked, onBlocked } = deps;

  const registerBlockedCommand = (commandId: string, defaultId?: string) => {
    const handler = (...args: unknown[]) => {
      if (isLocked()) {
        onBlocked?.(commandId);
        return;
      }
      const targetId = defaultId ?? `default:${commandId}`;
      void vscode.commands.executeCommand(targetId, ...args);
    };
    context.subscriptions.push(vscode.commands.registerCommand(commandId, handler));
  };

  for (const command of BLOCKED_COMMANDS) {
    registerBlockedCommand(command.id, command.defaultId);
  }

  let isReverting = false;
  const changeListener = vscode.workspace.onDidChangeTextDocument((event) => {
    if (!isLocked() || isReverting) {
      return;
    }

    const activeEditor = vscode.window.activeTextEditor;
    if (!activeEditor || activeEditor.document !== event.document) {
      return;
    }

    isReverting = true;
    void vscode.commands.executeCommand('undo').then(
      () => {
        isReverting = false;
      },
      () => {
        isReverting = false;
      }
    );
    onBlocked?.('textDocumentChange');
  });

  context.subscriptions.push(changeListener);
};
