import {
  bold,
  BoxRenderable,
  fg,
  ScrollBoxRenderable,
  StyledText,
  TextAttributes,
  TextRenderable,
  type CliRenderer,
  type TextChunk,
} from '@opentui/core';
import {shortArn, type Link, type Resource} from '../infra/infra.ts';
import {drawDiagram} from './diagram.ts';
import {describe} from './resource_views.ts';
import {areaStyle, scrollStyle, type Role, type Theme} from './theme.ts';
import type {Symbols} from './symbols.ts';

const LINKS: Record<Link['kind'], {role: Role; head: 'pass' | 'stop'}> = {
  allow: {role: 'info', head: 'pass'},
  deny: {role: 'wrong', head: 'stop'},
  flow: {role: 'right', head: 'pass'},
};

/** The space at the right of the text, and a scroll bar that may appear. */
const MARGIN = 2;

export interface InfraPane {
  view: BoxRenderable;
  /** Undefined when Floci does not answer. */
  update(
    infra: readonly Resource[] | undefined,
    fresh: ReadonlySet<string>,
  ): void;
  focus(): void;
}

type Draw = (
  infra: readonly Resource[],
  fresh: ReadonlySet<string>,
  width: number,
) => TextChunk[];

function createPane(
  renderer: CliRenderer,
  theme: Theme,
  title: string,
  drawAll: Draw,
): InfraPane {
  const text = new TextRenderable(renderer, {
    content: 'Looking at the account',
    fg: theme.muted,
    wrapMode: 'none',
    flexShrink: 0,
  });
  const scroll = new ScrollBoxRenderable(renderer, {
    flexGrow: 1,
    scrollX: true,
    ...scrollStyle(theme),
  });
  scroll.add(text);
  const view = new BoxRenderable(renderer, {
    ...areaStyle(theme),
    gap: 1,
    flexGrow: 2,
    flexBasis: 0,
  });
  view.add(
    new TextRenderable(renderer, {
      content: title,
      fg: theme.text,
      attributes: TextAttributes.BOLD,
      flexShrink: 0,
    }),
  );
  view.add(scroll);

  let shown: readonly Resource[] = [];
  let marked: ReadonlySet<string> = new Set();
  const draw = () => {
    if (!shown.length) return;
    const chunks = drawAll(shown, marked, scroll.viewport.width - MARGIN);
    text.content = new StyledText(chunks);
    // Without its real width, the text is cut and there is nothing to scroll.
    const lines = chunks
      .map(chunk => chunk.text)
      .join('')
      .split('\n');
    text.width = Math.max(...lines.map(line => line.length));
  };
  scroll.onSizeChange = draw;

  return {
    view,
    update(infra, fresh) {
      shown = infra ?? [];
      marked = fresh;
      if (shown.length) {
        draw();
        return;
      }
      text.width = 'auto';
      text.content = new StyledText([
        infra
          ? fg(theme.muted)('Nothing here yet.')
          : fg(theme.wrong)('Floci does not answer.'),
      ]);
    },
    focus() {
      scroll.focus();
    },
  };
}

/** The diagram has the whole text. */
function fit(text: string, room: number, {ellipsis}: Symbols): string {
  if (text.length <= room) return text;
  return room > ellipsis.length
    ? text.slice(0, room - ellipsis.length) + ellipsis
    : '';
}

/** A tree of any resources: it fits beside the command line. */
export function createTreePane(renderer: CliRenderer, theme: Theme): InfraPane {
  const {symbols} = theme;
  const drawItem = (
    item: Resource,
    isFresh: boolean,
    margin: string,
    width: number,
  ): TextChunk[] => {
    const {style, summary} = describe(item, symbols);
    const taken = `${margin}  ${item.name} ${item.kind}  `.length;
    return [
      fg(theme.muted)(margin),
      fg(isFresh ? theme.value : theme[style.color])(
        `${isFresh ? symbols.fresh : symbols.icons[style.icon]} `,
      ),
      bold(fg(theme.text)(item.name)),
      fg(theme.muted)(
        ` ${item.kind}  ${fit(summary, width - taken, symbols)}\n`,
      ),
      ...item.links.flatMap(({kind, label, to}, index) => {
        const {role, head} = LINKS[kind];
        const arrow = `${symbols.lines.charAt(12)}${symbols.heads[head]}`;
        const branch = index === item.links.length - 1 ? 'last' : 'next';
        return [
          fg(theme.muted)(`${margin}  ${symbols.branch[branch]} `),
          fg(theme[role])(`${label} ${arrow} `),
          fg(theme.text)(`${shortArn(to)}\n`),
        ];
      }),
    ];
  };
  return createPane(
    renderer,
    theme,
    `${symbols.icons.account} Your account, live`,
    (infra, fresh, width) => {
      const byArn = new Map(infra.map(item => [item.arn, item]));
      const drawInside = (
        parent: string | undefined,
        margin: string,
      ): TextChunk[] =>
        infra
          .filter(
            item =>
              (byArn.has(item.parent ?? '') ? item.parent : undefined) ===
              parent,
          )
          .flatMap(item => [
            ...drawItem(item, fresh.has(item.arn), margin, width),
            ...drawInside(item.arn, `${margin}  `),
          ]);
      return drawInside(undefined, '');
    },
  );
}

/** The same resources as boxes and arrows: it needs a screen of its own. */
export function createDiagramPane(
  renderer: CliRenderer,
  theme: Theme,
): InfraPane {
  return createPane(
    renderer,
    theme,
    `${theme.symbols.icons.diagram} Diagram of your account, live`,
    (infra, fresh, width) =>
      drawDiagram(infra, width, fresh, theme.symbols).flatMap(line => [
        ...line.map(({text, role}) => fg(theme[role])(text)),
        fg(theme.text)('\n'),
      ]),
  );
}
