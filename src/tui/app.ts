import {fg, type BoxRenderable, type KeyEvent} from '@opentui/core';
import {createDialog, type DialogOptions} from './dialog.ts';
import type {KeyHint, Screen, Ui} from './screen.ts';

const APP_KEYS: readonly KeyHint[] = [
  ['q', 'quit'],
  ['ctrl+c', 'quit, or stop the running command'],
];

/** Asks before something that cannot be undone. */
export type Confirm = (question: string, onYes: () => void) => void;

export interface App {
  /** Replaces the screen. The one before is closed for good. */
  show(screen: Screen): void;
  confirm: Confirm;
  close(): void;
}

/** The keys that mean the same in every screen are here, not in the screens. */
export function createApp(ui: Ui, quit: () => void): App {
  const {renderer, theme} = ui;
  let current: Screen | undefined;
  let dialog: {view: BoxRenderable; onYes?: () => void} | undefined;

  const closeDialog = () => {
    dialog?.view.destroyRecursively();
    dialog = undefined;
  };
  const openDialog = (options: DialogOptions, onYes?: () => void) => {
    closeDialog();
    const view = createDialog(ui, options);
    dialog = {view, onYes};
    renderer.root.add(view);
  };
  const confirm: Confirm = (question, onYes) => {
    openDialog(
      {
        title: question,
        hints: [
          ['enter', 'yes'],
          ['esc', 'no'],
        ],
      },
      onYes,
    );
  };
  const showKeys = () => {
    const own = current?.keys() ?? [];
    const named = new Set(own.map(([key]) => key));
    const all = [...own, ...APP_KEYS.filter(([key]) => !named.has(key))];
    const width = Math.max(...all.map(([key]) => key.length)) + 2;
    openDialog({
      title: 'Keys',
      content: all.flatMap(([key, action], index) => [
        fg(theme.accent)(`${index ? '\n' : ''}${key.padEnd(width)}`),
        fg(theme.text)(action),
      ]),
      hints: [['esc', 'close']],
    });
  };
  const askToQuit = () => {
    const loss = current?.loss?.();
    if (loss) confirm(`Quit? ${loss}`, quit);
    else quit();
  };
  const answerDialog = (name: string) => {
    if (name === 'return') {
      const onYes = dialog?.onYes;
      closeDialog();
      onYes?.();
    } else if (name === 'escape') {
      closeDialog();
    }
  };

  renderer.keyInput.on('keypress', (key: KeyEvent) => {
    const isTyping = current?.isTyping?.() ?? false;
    if (key.ctrl && key.name === 'c' && !isTyping) {
      if (dialog) quit();
      else askToQuit();
      return;
    }
    if (dialog) {
      // The screen behind must not see it.
      key.preventDefault();
      answerDialog(key.name);
      return;
    }
    if (!isTyping && !key.ctrl && !key.meta) {
      if (key.sequence === '?') {
        showKeys();
        return;
      }
      if (key.name === 'q') {
        askToQuit();
        return;
      }
    }
    current?.onKey(key);
  });
  renderer.on('resize', () => current?.onResize?.());
  const close = () => {
    closeDialog();
    current?.close?.();
    current?.view.destroyRecursively();
    current = undefined;
  };
  return {
    show(screen) {
      close();
      current = screen;
      renderer.root.add(screen.view);
    },
    confirm,
    close,
  };
}
