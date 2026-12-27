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
import {createChangeTracker} from '../infra/changes.ts';
import type {Resource} from '../infra/infra.ts';
import {createDiagramPane, createTreePane} from './infra_pane.ts';
import {createCommandPane, type CommandPane} from './command_pane.ts';
import type {Symbols} from './symbols.ts';
import {badge, scrollStyle, type Role, type Theme} from './theme.ts';

type Key = readonly [key: string, action: string];

const LAB_KEYS: readonly Key[] = [
  ['c', 'check'],
  ['t', 'aws cli'],
  ['d', 'diagram'],
  ['h', 'hint'],
  ['r', 'restart'],
  ['q', 'quit'],
];
const commandKeys = ({previous}: Symbols): readonly Key[] => [
  ['enter', 'run'],
  ['tab', 'complete'],
  [previous, 'previous'],
  ['ctrl+c', 'stop'],
  ['esc', 'back to the lab'],
];
const diagramKeys = ({move}: Symbols): readonly Key[] => [
  [move, 'move'],
  ['esc', 'back to the lab'],
  ['q', 'quit'],
];
/** Below this width the checks go under the text. */
const TWO_COLUMNS = 90;

export interface AccountView {
  /** Undefined when Floci does not answer. */
  update(infra: readonly Resource[] | undefined): void;
}

function keyBar(theme: Theme, keys: readonly Key[]): StyledText {
  return new StyledText(
    keys.flatMap(([key, action]) => [
      bold(fg(theme.accent)(key)),
      fg(theme.muted)(` ${action}  `),
    ]),
  );
}

function isSolved({phase, results}: LabState): boolean {
  return phase === 'checked' && results.every(Boolean);
}

const PHASES: Record<LabState['phase'], readonly [Role, string]> = {
  preparing: ['value', 'Preparing'],
  ready: ['accent', 'Ready'],
  checking: ['value', 'Checking'],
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
  const {symbols} = theme;
  const passed = results.filter(Boolean).length;
  const chunks = [
    bold(fg(theme.text)('Checks ')),
    fg(theme.right)(symbols.progress.done.repeat(passed * 2)),
    fg(theme.muted)(symbols.progress.left.repeat((checks.length - passed) * 2)),
    fg(theme.muted)(` ${passed}/${checks.length}\n`),
  ];
  for (const [index, {name}] of checks.entries()) {
    const result = results[index];
    if (result === undefined) {
      chunks.push(fg(theme.muted)(`\n${symbols.pending} ${name}`));
    } else if (result) {
      chunks.push(fg(theme.right)(`\n${symbols.pass} `), fg(theme.text)(name));
    } else {
      chunks.push(bold(fg(theme.wrong)(`\n${symbols.fail} ${name}`)));
    }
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
): AccountView {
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

  const status = new TextRenderable(renderer, {flexShrink: 0});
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
  const tree = createTreePane(renderer, theme);
  const diagram = createDiagramPane(renderer, theme);
  diagram.view.visible = false;
  const lower = new BoxRenderable(renderer, {
    flexDirection: 'row',
    height: '50%',
    flexShrink: 0,
    gap: 1,
  });
  lower.add(tree.view);
  screen.add(lower);
  screen.add(diagram.view);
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
        title: badge(theme, 'right', `${theme.symbols.pass} You got it`),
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
    const narrow = renderer.width < TWO_COLUMNS;
    body.flexDirection = narrow ? 'column' : 'row';
    body.gap = narrow ? 1 : 2;
    // The brief comes first when everything is in one column.
    lower.height = narrow && !typing ? '30%' : '50%';
    // No room for both: the command line covers the account while it is in use.
    tree.view.visible = !(narrow && typing);
  };

  const showDiagram = (visible: boolean) => {
    diagram.view.visible = visible;
    body.visible = !visible;
    lower.visible = !visible;
  };

  const enterDiagram = () => {
    showDiagram(true);
    footer.content = keyBar(theme, diagramKeys(theme.symbols));
    diagram.focus();
  };

  const enterLab = () => {
    typing = false;
    showDiagram(false);
    footer.content = keyBar(theme, LAB_KEYS);
    pane?.blur();
    if (pane) pane.view.visible = renderer.width >= TWO_COLUMNS;
    arrange();
    // Arrows and page keys scroll the text.
    text.focus();
  };

  const enterCommands = () => {
    if (!pane) {
      pane = createCommandPane(renderer, theme, env, lab.startCommand);
      lower.insertBefore(pane.view, tree.view);
    }
    typing = true;
    footer.content = keyBar(theme, commandKeys(theme.symbols));
    pane.view.visible = true;
    arrange();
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
    d: enterDiagram,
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
    if (diagram.view.visible) {
      if (key.name === 'escape' || key.name === 'd') enterLab();
      if (key.name === 'q') quit();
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
  const changes = createChangeTracker();
  return {
    update(infra) {
      const fresh = infra ? changes(infra) : new Set<string>();
      tree.update(infra, fresh);
      diagram.update(infra, fresh);
    },
  };
}
