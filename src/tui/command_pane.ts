import {spawn, type ChildProcess} from 'node:child_process';
import type {Readable} from 'node:stream';
import {stripVTControlCharacters} from 'node:util';
import {
  BoxRenderable,
  decodePasteBytes,
  fg,
  InputRenderable,
  InputRenderableEvents,
  ScrollBoxRenderable,
  StyledText,
  TextAttributes,
  SyntaxStyle,
  TextRenderable,
  type CliRenderer,
  type KeyEvent,
  type PasteEvent,
} from '@opentui/core';
import {complete} from './complete.ts';
import {highlightAnswer, highlightCommand, type Token} from './highlight.ts';
import {createOptionMenu} from './option_menu.ts';
import {panelStyle, scrollStyle, type Role, type Theme} from './theme.ts';

const MAX_OUTPUT_CHARS = 50_000;
const SPINNER_MS = 80;

interface Entry {
  text: string;
  kind: 'command' | 'answer' | Role;
}

function tokensOf({kind, text}: Entry, prompt: string): Token[] {
  if (kind === 'command') {
    return [{text: `\n${prompt}`, role: 'muted'}, ...highlightCommand(text)];
  }
  if (kind === 'answer') return highlightAnswer(text);
  return [{text, role: kind}];
}

export interface CommandPane {
  view: BoxRenderable;
  /** Closes the list of options. False when there was none. */
  closeOptions(): boolean;
  focus(): void;
  blur(): void;
  /** Stops the running command. */
  close(): void;
}

/**
 * Reads a command, runs it and shows what it answers. Not a terminal: each
 * command runs on its own, with no input, so interactive programs do not work.
 */
export function createCommandPane(
  renderer: CliRenderer,
  theme: Theme,
  env: NodeJS.ProcessEnv,
  startCommand: string,
): CommandPane {
  const {symbols, ...colors} = theme;
  const promptText = `${symbols.prompt} `;
  const history: string[] = [];
  let place = 0;
  let running: ChildProcess | undefined;

  const output = new TextRenderable(renderer, {fg: theme.text});
  const scroll = new ScrollBoxRenderable(renderer, {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    ...scrollStyle(theme),
    stickyScroll: true,
    stickyStart: 'bottom',
  });
  scroll.add(output);

  const menu = createOptionMenu(renderer, theme);
  /** What the menu wrote. Any other text comes from the person. */
  let preview = '';
  const syntaxStyle = SyntaxStyle.fromStyles(
    Object.fromEntries(
      Object.entries(colors).map(([role, color]) => [role, {fg: color}]),
    ),
    renderer.nativeScene,
  );
  const input: InputRenderable = new InputRenderable(renderer, {
    flexGrow: 1,
    textColor: theme.text,
    focusedTextColor: theme.text,
    backgroundColor: 'transparent',
    focusedBackgroundColor: 'transparent',
    cursorColor: theme.accent,
    placeholder: 'aws',
    placeholderColor: theme.muted,
    syntaxStyle,
    onContentChange: () => {
      if (input.value !== preview) menu.close();
      input.clearAllHighlights();
      let start = 0;
      for (const {text, role} of highlightCommand(input.value)) {
        const end = start + text.length;
        const styleId = syntaxStyle.getStyleId(role);
        if (styleId !== null) {
          input.addHighlightByCharRange({start, end, styleId});
        }
        start = end;
      }
    },
  });
  const line = new BoxRenderable(renderer, {
    flexDirection: 'row',
    flexShrink: 0,
  });
  const prompt = new TextRenderable(renderer, {
    content: promptText,
    fg: theme.accent,
  });
  line.add(prompt);
  line.add(input);

  const view = new BoxRenderable(renderer, {
    ...panelStyle(theme),
    gap: 1,
    flexShrink: 0,
  });
  view.add(
    new TextRenderable(renderer, {
      content: `${symbols.icons.terminal} AWS CLI on Floci`,
      fg: theme.text,
      attributes: TextAttributes.BOLD,
      flexShrink: 0,
    }),
  );
  view.add(scroll);
  view.add(menu.view);
  view.add(line);

  const entries: Entry[] = [];
  const write = (kind: Entry['kind'], text: string) => {
    if (view.isDestroyed) return;
    const last = entries.at(-1);
    // An answer arrives in pieces, and is only colored right as a whole.
    if (last?.kind === kind) last.text += text;
    else entries.push({kind, text});
    let size = entries.reduce((sum, entry) => sum + entry.text.length, 0);
    while (size > MAX_OUTPUT_CHARS && entries.length > 1) {
      size -= entries.shift()?.text.length ?? 0;
    }
    output.content = new StyledText(
      entries
        .flatMap(entry =>
          tokensOf(
            {...entry, text: entry.text.slice(-MAX_OUTPUT_CHARS)},
            promptText,
          ),
        )
        .map(token => fg(theme[token.role])(token.text)),
    );
  };
  write('muted', 'Start with:');
  write('command', startCommand);

  const stop = () => {
    if (!running?.pid) return;
    try {
      // The whole group: one command may start several programs.
      process.kill(-running.pid);
    } catch (error) {
      // It ended by itself and Node has not said so yet. macOS answers EPERM.
      const code = error instanceof Error && 'code' in error && error.code;
      if (code !== 'ESRCH' && code !== 'EPERM') throw error;
    }
  };

  const run = (command: string) => {
    // Most answers end the line by themselves.
    if (!entries.at(-1)?.text.endsWith('\n')) write('text', '\n');
    write('command', command);
    write('text', '\n');
    const child = spawn('/bin/sh', ['-c', command], {
      env,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    running = child;

    let frame = 0;
    const spinner = setInterval(() => {
      frame = (frame + 1) % symbols.spinner.length;
      prompt.content = `${symbols.spinner[frame] ?? ''} `;
    }, SPINNER_MS);
    const finish = () => {
      clearInterval(spinner);
      running = undefined;
      if (!view.isDestroyed) prompt.content = promptText;
    };

    let answered = false;
    const listen = (stream: Readable, kind: Entry['kind']) => {
      stream.setEncoding('utf8').on('data', (text: string) => {
        answered = true;
        write(kind, stripVTControlCharacters(text));
      });
    };
    listen(child.stdout, 'answer');
    listen(child.stderr, 'wrong');
    child.on('error', error => {
      finish();
      write('wrong', error.message);
    });
    child.on('close', (code, signal) => {
      finish();
      if (signal) write('value', 'stopped');
      else if (code) write('wrong', `${symbols.fail} exit code ${code}`);
      // Many AWS commands that change something answer nothing.
      else if (!answered) write('right', `${symbols.pass} done`);
    });
  };

  const fill = (command: string) => {
    preview = command;
    input.value = command;
    input.gotoLineEnd();
  };

  const suggest = async () => {
    const asked = input.value;
    const completion = await complete(asked, env);
    // The person kept typing: this answer is about an older command.
    if (view.isDestroyed || input.value !== asked) return;
    fill(completion.command);
    if (completion.options.length) menu.open(completion);
  };

  const recall = (step: number) => {
    place = Math.min(Math.max(place + step, 0), history.length);
    input.value = history[place] ?? '';
    input.gotoLineEnd();
  };

  input.on(InputRenderableEvents.ENTER, () => {
    if (menu.isOpen()) {
      menu.close();
      fill(`${input.value} `);
      return;
    }
    const command = input.value.trim();
    if (!command || running) return;
    history.push(command);
    place = history.length;
    input.value = '';
    run(command);
  });
  input.onKeyDown = (key: KeyEvent) => {
    const back = key.name === 'up' || (key.name === 'tab' && key.shift);
    const next = key.name === 'down' || key.name === 'tab';
    if (menu.isOpen() && (back || next)) fill(menu.move(back ? -1 : 1));
    else if (key.name === 'up') recall(-1);
    else if (key.name === 'down') recall(1);
    else if (key.name === 'tab') {
      suggest().catch((error: unknown) => {
        write('wrong', `\nCannot complete: ${String(error)}`);
      });
    } else if (key.name === 'pageup') scroll.scrollBy(-1, 'viewport');
    else if (key.name === 'pagedown') scroll.scrollBy(1, 'viewport');
    else if (key.ctrl && key.name === 'c') stop();
    else return;
    key.preventDefault();
  };
  input.onPaste = (event: PasteEvent) => {
    event.preventDefault();
    // The AWS documentation breaks long commands with a backslash.
    const text = decodePasteBytes(event.bytes).replace(/\s*\\\r?\n\s*/g, ' ');
    input.insertText(text);
  };
  renderer.once('destroy', stop);

  return {
    view,
    closeOptions() {
      if (!menu.isOpen()) return false;
      fill(menu.close());
      return true;
    },
    focus() {
      view.borderColor = theme.accent;
      view.backgroundColor = theme.element;
      input.focus();
    },
    blur() {
      view.borderColor = theme.border;
      view.backgroundColor = theme.panel;
      input.blur();
    },
    close() {
      stop();
      renderer.off('destroy', stop);
    },
  };
}
