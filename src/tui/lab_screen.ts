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
import {createTemplatePane} from './template_pane.ts';
import {scrollStyle, wireStyle, type Role, type Theme} from './theme.ts';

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
const TEMPLATE_KEYS: readonly KeyHint[] = [
  ['ctrl+s', 'deploy'],
  ['esc', 'back to the lab'],
];
/** Only in the help: it is not for every lab. */
const RESTART: KeyHint = ['r', 'restart the lab from zero'];
/** Below this width the checks go under the text. */
const TWO_COLUMNS = 90;
/** Below this height the panels lose an empty line. */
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
  deploying: ['value', 'Deploying'],
  checking: ['value', 'Checking'],
  checked: ['wrong', 'Not yet'],
  failed: ['wrong', 'Error'],
};

function statusOf(theme: Theme, state: LabState): TextChunk {
  const [role, label] = isSolved(state)
    ? (['right', 'Solved'] as const)
    : PHASES[state.phase];
  return bold(fg(theme[role])(label));
}

function checkList(
  theme: Theme,
  checks: readonly Check[],
  {results}: LabState,
): StyledText {
  const {symbols} = theme;
  const chunks: TextChunk[] = [];
  for (const [index, {name}] of checks.entries()) {
    if (index) chunks.push(fg(theme.text)('\n'));
    const result = results[index];
    if (result === undefined) {
      chunks.push(fg(theme.muted)(`${symbols.pending} ${name}`));
    } else if (result) {
      chunks.push(fg(theme.right)(`${symbols.pass} `), fg(theme.text)(name));
    } else {
      chunks.push(bold(fg(theme.wrong)(`${symbols.fail} ${name}`)));
    }
  }
  return new StyledText(chunks);
}

function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if ('code' in error && error.code === 'ECONNREFUSED') {
    return 'Floci did not answer. Open Songbird again to start it.';
  }
  return error.message || error.name;
}

/** Of the last template, for the editor. */
function describeDeployment({
  phase,
  deployment,
}: LabState): readonly [Role, string] {
  if (phase === 'deploying') return ['value', 'Deploying'];
  if (deployment === 'deployed') {
    return ['right', 'Deployed. Go back to the lab and check.'];
  }
  if (deployment === 'unchanged') {
    return [
      'value',
      'Nothing to deploy: the stack already has this template. It does not see what you changed with the AWS CLI.',
    ];
  }
  if (deployment) return ['wrong', describeError(deployment.error)];
  return ['muted', 'Change what is wrong and deploy it.'];
}

interface Notice {
  title: TextChunk;
  text: string;
}

export interface LabScreenOptions {
  /** Environment of the commands the person runs. */
  env: NodeJS.ProcessEnv;
  confirm: Confirm;
  place?: string;
  leave: () => void;
  onClose?: () => void;
}

export function createLabScreen(
  ui: Ui,
  session: LabSession,
  {env, confirm, place, leave, onClose}: LabScreenOptions,
): Screen & AccountView {
  const {renderer, theme} = ui;
  const {lab} = session;
  let hintShown = false;
  let typing = false;
  let editing = false;
  /** The command line grows the first time and stays, with its output. */
  let wasUsed = false;

  const labKeys = lab.template
    ? LAB_KEYS.toSpliced(2, 0, ['e', 'template'])
    : LAB_KEYS;
  const layout = createLayout(ui, lab.title, labKeys, place);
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

  const checks = new TextRenderable(renderer, {fg: theme.text});
  const checksArea = new BoxRenderable(renderer, {
    ...wireStyle(theme),
    flexShrink: 0,
  });
  checksArea.add(checks);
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
  const side = new BoxRenderable(renderer, {flexShrink: 0});
  side.add(checksArea);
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
  const template = createTemplatePane(renderer, theme, () => {
    session.template = template.text();
    void session.deploy();
  });
  template.view.visible = false;
  layout.add(template.view);

  const noticeFor = (state: LabState): Notice | undefined => {
    if (state.phase === 'failed') {
      return {
        title: bold(fg(theme.wrong)('Error')),
        text: `${describeError(state.error)}\n\nPress **r** to try again.`,
      };
    }
    if (isSolved(state)) {
      return {
        title: bold(fg(theme.right)('You got it')),
        text: `${lab.lesson}\n\n${lab.docUrl}`,
      };
    }
    return hintShown
      ? {title: bold(fg(theme.value)('Hint')), text: lab.hint}
      : undefined;
  };

  const draw = () => {
    const {state} = session;
    layout.setStatus(statusOf(theme, state));
    const passed = state.results.filter(Boolean).length;
    checksArea.title = ` Checks ${passed}/${lab.checks.length} `;
    checks.content = checkList(theme, lab.checks, state);
    template.setMessage(...describeDeployment(state));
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
    side.gap = narrow ? 0 : 1;
    tree.view.flexGrow = narrow ? 0 : 1;
    tree.view.flexBasis = narrow ? 'auto' : 0;
    tree.view.height = narrow ? Math.floor(height / 4) : 'auto';
    // No room for both: the command line covers the account while it is in use.
    tree.view.visible = !(narrow && typing);
    pane.view.visible = !narrow || typing;
    pane.view.gap = space;
    pane.view.height =
      typing || wasUsed ? Math.floor(height * 0.45) : IDLE_ROWS + space;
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

  const enterTemplate = () => {
    editing = true;
    template.setText(session.template);
    template.view.visible = true;
    body.visible = false;
    layout.setKeys(TEMPLATE_KEYS, true);
    template.focus();
  };

  const enterLab = () => {
    if (editing) session.template = template.text();
    editing = false;
    template.view.visible = false;
    template.blur();
    typing = false;
    showDiagram(false);
    layout.setKeys(labKeys);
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
    ...(lab.template && {e: enterTemplate}),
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
      typing || editing || diagram.view.visible
        ? layout.keys()
        : [...layout.keys(), RESTART],
    loss: () =>
      isSolved(session.state) || session.state.phase === 'failed'
        ? undefined
        : 'This lab is not solved, and it starts over the next time.',
    isTyping: () => typing || editing,
    onResize: arrange,
    close() {
      stopListening();
      pane.close();
      onClose?.();
    },
    onKey(key) {
      if (editing) {
        if (key.name !== 'escape') return;
        key.preventDefault();
        enterLab();
        return;
      }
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
