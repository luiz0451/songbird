import {
  bold,
  BoxRenderable,
  fg,
  MarkdownRenderable,
  ScrollBoxRenderable,
  StyledText,
  SyntaxStyle,
  TextRenderable,
  type CliRenderer,
  type KeyEvent,
  type TextChunk,
} from '@opentui/core';
import type {Check} from '../labs/lab.ts';
import type {LabSession, LabState} from '../labs/session.ts';
import {createCommandPane, type CommandPane} from './command_pane.ts';
import {badge, scrollStyle, type Role, type Theme} from './theme.ts';

type Key = readonly [key: string, action: string];

const LAB_KEYS: readonly Key[] = [
  ['c', 'check'],
  ['t', 'aws cli'],
  ['h', 'hint'],
  ['r', 'restart'],
  ['q', 'quit'],
];
const COMMAND_KEYS: readonly Key[] = [
  ['enter', 'run'],
  ['tab', 'complete'],
  ['↑', 'previous'],
  ['ctrl+c', 'stop'],
  ['esc', 'back to the lab'],
];
/** Below this width the checks go under the text. */
const TWO_COLUMNS = 90;

function keyBar(theme: Theme, keys: readonly Key[]): StyledText {
  return new StyledText(
    keys.flatMap(([key, action]) => [
      bold(fg(theme.accent)(key)),
      fg(theme.muted)(` ${action}   `),
    ]),
  );
}

function isSolved({phase, results}: LabState): boolean {
  return phase === 'checked' && results.every(Boolean);
}

const PHASES: Record<LabState['phase'], readonly [Role, string]> = {
  preparing: ['value', 'Preparing…'],
  ready: ['accent', 'Ready'],
  checking: ['value', 'Checking…'],
  checked: ['wrong', 'Not yet'],
  failed: ['wrong', 'Error'],
};

function statusBadge(theme: Theme, state: LabState): TextChunk {
  const [role, label] = isSolved(state)
    ? (['right', 'Solved'] as const)
    : PHASES[state.phase];
  return badge(theme, role, label);
}

function checkList(
  theme: Theme,
  checks: readonly Check[],
  {results}: LabState,
): StyledText {
  const passed = results.filter(Boolean).length;
  const chunks = [
    bold(fg(theme.text)('Checks ')),
    fg(theme.right)('━━'.repeat(passed)),
    fg(theme.muted)('┄┄'.repeat(checks.length - passed)),
    fg(theme.muted)(` ${passed}/${checks.length}\n`),
  ];
  for (const [index, {name}] of checks.entries()) {
    const result = results[index];
    if (result === undefined) chunks.push(fg(theme.muted)(`\n◌ ${name}`));
    else if (result) chunks.push(fg(theme.right)('\n✔ '), fg(theme.text)(name));
    else chunks.push(bold(fg(theme.wrong)(`\n✘ ${name}`)));
  }
  return new StyledText(chunks);
}

function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if ('code' in error && error.code === 'ECONNREFUSED') {
    return 'Floci did not answer. Run `docker compose up -d --wait` in another terminal, then press **r**.';
  }
  return `${error.message || error.name}\n\nPress **r** to try again.`;
}

interface Notice {
  title: TextChunk;
  text: string;
}

export interface LabScreenOptions {
  /** Environment of the commands the person runs. */
  env: NodeJS.ProcessEnv;
  quit: () => void;
}

export function showLabScreen(
  renderer: CliRenderer,
  session: LabSession,
  theme: Theme,
  {env, quit}: LabScreenOptions,
): void {
  const {lab} = session;
  let hintShown = false;
  let pane: CommandPane | undefined;
  let typing = false;

  const syntaxStyle = SyntaxStyle.fromStyles(
    {
      default: {fg: theme.text},
      'markup.strong': {fg: theme.value, bold: true},
      'markup.raw': {fg: theme.accent},
      'markup.link.url': {fg: theme.accent, underline: true},
    },
    renderer.nativeScene,
  );
  const markdown = (content: string) =>
    new MarkdownRenderable(renderer, {content, syntaxStyle, fg: theme.text});

  const status = new TextRenderable(renderer, {});
  const header = new BoxRenderable(renderer, {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexShrink: 0,
  });
  header.add(
    new TextRenderable(renderer, {
      content: new StyledText([
        badge(theme, 'name', 'songbird'),
        fg(theme.name)(`  ${lab.id}  `),
        bold(fg(theme.text)(lab.title)),
      ]),
    }),
  );
  header.add(status);

  const noticeTitle = new TextRenderable(renderer, {});
  const noticeText = markdown('');
  const notice = new BoxRenderable(renderer, {visible: false, gap: 1});
  notice.add(noticeTitle);
  notice.add(noticeText);
  const text = new ScrollBoxRenderable(renderer, {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    ...scrollStyle(theme),
  });
  // Above the brief, where a short window still shows it.
  text.add(notice);
  text.add(markdown(lab.brief));

  const checks = new TextRenderable(renderer, {
    fg: theme.text,
    flexShrink: 0,
  });
  const body = new BoxRenderable(renderer, {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    gap: 2,
  });
  body.add(text);
  body.add(checks);

  const screen = new BoxRenderable(renderer, {
    width: '100%',
    height: '100%',
    paddingX: 2,
    paddingY: 1,
    gap: 1,
  });
  screen.add(header);
  screen.add(body);
  const footer = new TextRenderable(renderer, {
    content: keyBar(theme, LAB_KEYS),
    flexShrink: 0,
  });
  screen.add(footer);
  renderer.root.add(screen);

  const noticeFor = (state: LabState): Notice | undefined => {
    if (state.phase === 'failed') {
      return {
        title: badge(theme, 'wrong', 'Error'),
        text: describeError(state.error),
      };
    }
    if (isSolved(state)) {
      return {
        title: badge(theme, 'right', '✔ You got it'),
        text: `${lab.lesson}\n\n${lab.docUrl}`,
      };
    }
    return hintShown
      ? {title: badge(theme, 'value', 'Hint'), text: lab.hint}
      : undefined;
  };

  const draw = () => {
    const {state} = session;
    status.content = new StyledText([statusBadge(theme, state)]);
    checks.content = checkList(theme, lab.checks, state);
    const message = noticeFor(state);
    notice.visible = message !== undefined;
    if (message && message.text !== noticeText.content) {
      noticeTitle.content = new StyledText([message.title]);
      noticeText.content = message.text;
      text.scrollTop = 0;
    }
  };

  const arrange = () => {
    body.flexDirection = renderer.width < TWO_COLUMNS ? 'column' : 'row';
  };

  const enterLab = () => {
    typing = false;
    footer.content = keyBar(theme, LAB_KEYS);
    pane?.blur();
    // Arrows and page keys scroll the text.
    text.focus();
  };

  const enterCommands = () => {
    if (!pane) {
      pane = createCommandPane(renderer, theme, env, lab.startCommand);
      screen.insertBefore(pane.view, footer);
    }
    typing = true;
    footer.content = keyBar(theme, COMMAND_KEYS);
    pane.focus();
  };

  const keys: Record<string, () => void> = {
    c: () => void session.check(),
    r: () => {
      hintShown = false;
      void session.prepare();
    },
    h: () => {
      hintShown = true;
      draw();
    },
    t: enterCommands,
    q: quit,
  };
  renderer.keyInput.on('keypress', (key: KeyEvent) => {
    if (typing) {
      if (key.name !== 'escape') return;
      key.preventDefault();
      if (!pane?.closeOptions()) enterLab();
      return;
    }
    if (key.ctrl && key.name === 'c') {
      quit();
      return;
    }
    const action = key.ctrl || key.meta ? undefined : keys[key.name];
    if (!action) return;
    // Otherwise the key that opens the command line is also typed in it.
    key.preventDefault();
    action();
  });
  renderer.on('resize', arrange);
  session.subscribe(draw);
  arrange();
  draw();
  enterLab();
}
