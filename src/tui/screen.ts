import {
  BoxRenderable,
  fg,
  MarkdownRenderable,
  StyledText,
  SyntaxStyle,
  TextAttributes,
  TextRenderable,
  type CliRenderer,
  type KeyEvent,
  type Renderable,
  type TextChunk,
} from '@opentui/core';
import type {Source} from '../content/content.ts';
import type {Theme} from './theme.ts';

/** What every screen draws with. */
export interface Ui {
  renderer: CliRenderer;
  theme: Theme;
  markdownStyle: SyntaxStyle;
}

export function createUi(renderer: CliRenderer, theme: Theme): Ui {
  renderer.setBackgroundColor(theme.background);
  const markdownStyle = SyntaxStyle.fromStyles(
    {
      default: {fg: theme.text},
      'markup.strong': {fg: theme.value, bold: true},
      'markup.raw': {fg: theme.info},
      'markup.link.url': {fg: theme.info, underline: true},
    },
    renderer.nativeScene,
  );
  return {renderer, theme, markdownStyle};
}

/** One full screen. The app shows one at a time and sends it the keys. */
export interface Screen {
  view: Renderable;
  onKey(key: KeyEvent): void;
  /** What the keys do now, for the help. */
  keys: () => readonly KeyHint[];
  /** What the person loses by quitting now, in a sentence. */
  loss?(): string | undefined;
  /** True while ctrl+c belongs to what the person types, not to the app. */
  isTyping?(): boolean;
  onResize?(): void;
  /** Stops timers and listeners. The app destroys the view. */
  close?(): void;
}

/** For text in one column. */
export const READING_WIDTH = 92;

export type KeyHint = readonly [key: string, action: string];

export function keyBar(theme: Theme, hints: readonly KeyHint[]): StyledText {
  return new StyledText(
    hints.flatMap(([key, action], index) => [
      fg(theme.border)(index ? ` ${theme.symbols.between} ` : ''),
      fg(theme.text)(key),
      fg(theme.muted)(` ${action}`),
    ]),
  );
}

const HELP: KeyHint = ['?', 'help'];

export interface Layout {
  view: BoxRenderable;
  add(child: Renderable): void;
  setStatus(...chunks: readonly TextChunk[]): void;
  /** While the person types, a question mark is only text. */
  setKeys(hints: readonly KeyHint[], isTyping?: boolean): void;
  keys: () => readonly KeyHint[];
}

/**
 * The header, the footer with the keys, and room for the rest between them.
 */
export function createLayout(
  {renderer, theme}: Ui,
  title: string,
  hints: readonly KeyHint[],
  /** Where in the study this is. Goes above the title. */
  place?: string,
): Layout {
  const status = new TextRenderable(renderer, {flexShrink: 0});
  const header = new BoxRenderable(renderer, {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexShrink: 0,
  });
  header.add(
    new TextRenderable(renderer, {
      flexShrink: 0,
      content: title,
      fg: theme.text,
      attributes: TextAttributes.BOLD,
    }),
  );
  header.add(status);
  let shown = hints;
  const footer = new TextRenderable(renderer, {flexShrink: 0});
  const setKeys = (next: readonly KeyHint[], isTyping = false) => {
    shown = next;
    footer.content = keyBar(theme, isTyping ? next : [...next, HELP]);
  };
  setKeys(hints);
  const view = new BoxRenderable(renderer, {
    width: '100%',
    height: '100%',
    paddingX: 2,
    paddingY: 1,
    gap: 1,
  });
  if (place) {
    const top = new BoxRenderable(renderer, {flexShrink: 0});
    top.add(new TextRenderable(renderer, {content: place, fg: theme.muted}));
    top.add(header);
    view.add(top);
  } else {
    view.add(header);
  }
  view.add(footer);
  return {
    view,
    add(child) {
      view.insertBefore(child, footer);
    },
    setStatus(...chunks) {
      status.content = new StyledText([...chunks]);
    },
    setKeys,
    keys: () => shown,
  };
}

/** Room on the margin of the header, no wider than what is easy to read. */
export function createColumn({renderer}: Ui, maxWidth: number): BoxRenderable {
  return new BoxRenderable(renderer, {
    width: '100%',
    maxWidth,
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    gap: 1,
  });
}

export function createMarkdown(
  {renderer, theme, markdownStyle}: Ui,
  content: string,
): MarkdownRenderable {
  return new MarkdownRenderable(renderer, {
    content,
    syntaxStyle: markdownStyle,
    fg: theme.text,
  });
}

export function sourceText({url, quote}: Source): string {
  return `AWS documentation: "${quote}"\n\n${url}`;
}
