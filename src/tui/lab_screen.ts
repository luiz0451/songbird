import {
  bold,
  BoxRenderable,
  fg,
  ScrollBoxRenderable,
  StyledText,
  TextRenderable,
  type TextChunk,
} from '@opentui/core';
import type {Check} from '../labs/lab.ts';
import {isSolved, type LabSession, type LabState} from '../labs/session.ts';
import {createChangeTracker} from '../infra/changes.ts';
import type {Resource} from '../infra/infra.ts';
import {createDiagramPane, createTreePane} from './infra_pane.ts';
import type {Confirm} from './app.ts';
import {createCommandPane} from './command_pane.ts';
import {
  createLayout,
  createMarkdown,
  type KeyHint,
  type Screen,
  type Ui,
} from './screen.ts';
import type {Symbols} from './symbols.ts';
import {areaStyle, badge, scrollStyle, type Role, type Theme} from './theme.ts';

const LAB_KEYS: readonly KeyHint[] = [
  ['c', 'check'],
  ['t', 'aws cli'],
  ['d', 'diagram'],
  ['h', 'hint'],
  ['esc', 'home'],
];
const commandKeys = ({previous}: Symbols): readonly KeyHint[] => [
  ['enter', 'run'],
  ['tab', 'complete'],
  [previous, 'previous'],
  ['ctrl+c', 'stop'],
  ['esc', 'back to the lab'],
];
const diagramKeys = ({move}: Symbols): readonly KeyHint[] => [
  [move, 'move'],
  ['esc', 'back to the lab'],
];
/** Only in the help: it is not for every lab. */
const RESTART: KeyHint = ['r', 'restart the lab from zero'];
/** Below this width the checks go under the text. */
const TWO_COLUMNS = 90;
/** Below this height the panels lose their empty lines. */
const ROOMY = 28;
/** The command line before its first use: the title, the start, the prompt. */
const IDLE_ROWS = 5;

export interface AccountView {
  /** Undefined when Floci does not answer. */
  update: (infra: readonly Resource[] | undefined) => void;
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
  confirm: Confirm;
  leave: () => void;
  onClose?: () => void;
}

export function createLabScreen(
  ui: Ui,
  session: LabSession,
  {env, confirm, leave, onClose}: LabScreenOptions,
): Screen & AccountView {
  const {renderer, theme} = ui;
  const {lab} = session;
  let hintShown = false;
  let typing = false;
  /** The command line grows the first time and stays, with its output. */
  let wasUsed = false;

  const layout = createLayout(
    ui,
    [fg(theme.muted)(`  ${lab.id}  `), bold(fg(theme.text)(lab.title))],
    LAB_KEYS,
  );
  const noticeTitle = new TextRenderable(renderer, {});
  const noticeText = createMarkdown(ui, '');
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
  text.add(createMarkdown(ui, lab.brief));

  const checks = new TextRenderable(renderer, {
    fg: theme.text,
    flexShrink: 0,
  });
  const pane = createCommandPane(renderer, theme, env, lab.startCommand);
  const main = new BoxRenderable(renderer, {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minHeight: 0,
    gap: 1,
  });
  main.add(text);
  main.add(pane.view);

  const tree = createTreePane(renderer, theme);
  tree.view.paddingX = 0;
  tree.view.paddingY = 0;
  const side = new BoxRenderable(renderer, {
    ...areaStyle(theme),
    flexShrink: 0,
  });
  side.add(checks);
  side.add(tree.view);

  const body = new BoxRenderable(renderer, {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
  });
  body.add(main);
  body.add(side);
  layout.add(body);
  const diagram = createDiagramPane(renderer, theme);
  diagram.view.visible = false;
  layout.add(diagram.view);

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
    layout.setStatus(statusBadge(theme, state));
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
    const {width, height} = renderer;
    const narrow = width < TWO_COLUMNS;
    const space = narrow || height < ROOMY ? 0 : 1;
    body.flexDirection = narrow ? 'column' : 'row';
    body.gap = narrow ? 1 : 2;
    side.width = narrow
      ? '100%'
      : Math.min(Math.max(Math.round(width * 0.36), 36), 56);
    side.paddingY = space;
    side.gap = narrow ? 0 : 1;
    tree.view.gap = space;
    tree.view.flexGrow = narrow ? 0 : 1;
    tree.view.flexBasis = narrow ? 'auto' : 0;
    tree.view.height = narrow ? Math.floor(height / 4) : 'auto';
    // No room for both: the command line covers the account while it is in use.
    tree.view.visible = !(narrow && typing);
    pane.view.visible = !narrow || typing;
    pane.view.paddingY = space;
    pane.view.gap = space;
    pane.view.height =
      typing || wasUsed ? Math.floor(height * 0.45) : IDLE_ROWS + space * 4;
  };

  const showDiagram = (visible: boolean) => {
    diagram.view.visible = visible;
    body.visible = !visible;
  };

  const enterDiagram = () => {
    showDiagram(true);
    layout.setKeys(diagramKeys(theme.symbols));
    diagram.focus();
  };

  const enterLab = () => {
    typing = false;
    showDiagram(false);
    layout.setKeys(LAB_KEYS);
    pane.blur();
    arrange();
    // Arrows and page keys scroll the text.
    text.focus();
  };

  const enterCommands = () => {
    typing = true;
    wasUsed = true;
    layout.setKeys(commandKeys(theme.symbols), true);
    arrange();
    pane.focus();
  };

  const keys: Record<string, () => void> = {
    c: () => void session.check(),
    r: () => {
      const restart = () => {
        hintShown = false;
        void session.prepare();
      };
      if (session.state.phase === 'failed') restart();
      else confirm('Restart the lab? What you changed in it is lost.', restart);
    },
    h: () => {
      hintShown = true;
      draw();
    },
    t: enterCommands,
    d: enterDiagram,
    escape: leave,
  };
  const stopListening = session.subscribe(draw);
  arrange();
  draw();
  enterLab();
  const changes = createChangeTracker();
  return {
    view: layout.view,
    keys: () =>
      typing || diagram.view.visible
        ? layout.keys()
        : [...layout.keys(), RESTART],
    loss: () =>
      isSolved(session.state) || session.state.phase === 'failed'
        ? undefined
        : 'This lab is not solved, and it starts over the next time.',
    isTyping: () => typing,
    onResize: arrange,
    close() {
      stopListening();
      pane.close();
      onClose?.();
    },
    onKey(key) {
      if (typing) {
        if (key.name !== 'escape') return;
        key.preventDefault();
        if (!pane.closeOptions()) enterLab();
        return;
      }
      if (diagram.view.visible) {
        if (key.name === 'escape' || key.name === 'd') enterLab();
        return;
      }
      const action = key.ctrl || key.meta ? undefined : keys[key.name];
      if (!action) return;
      // Otherwise the key that opens the command line is also typed in it.
      key.preventDefault();
      action();
    },
    update(infra) {
      const fresh = infra ? changes(infra) : new Set<string>();
      tree.update(infra, fresh);
      diagram.update(infra, fresh);
    },
  };
}
