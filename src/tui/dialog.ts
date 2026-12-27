import {
  bold,
  BoxRenderable,
  fg,
  StyledText,
  TextRenderable,
  type TextChunk,
} from '@opentui/core';
import {keyBar, type KeyHint, type Ui} from './screen.ts';
import {frameOf} from './symbols.ts';

const WIDTH = 60;
const ABOVE_ALL = 100;

export interface DialogOptions {
  title: string;
  content?: readonly TextChunk[];
  hints: readonly KeyHint[];
}

/** A window over the whole screen. The app decides what its keys do. */
export function createDialog(
  {renderer, theme}: Ui,
  {title, content, hints}: DialogOptions,
): BoxRenderable {
  const view = new BoxRenderable(renderer, {
    position: 'absolute',
    left: 0,
    top: 0,
    width: '100%',
    height: '100%',
    zIndex: ABOVE_ALL,
    alignItems: 'center',
    justifyContent: 'center',
    paddingX: 2,
  });
  const panel = new BoxRenderable(renderer, {
    backgroundColor: theme.background,
    border: true,
    borderColor: theme.border,
    customBorderChars: frameOf(theme.symbols),
    paddingX: 2,
    paddingY: 1,
    width: '100%',
    maxWidth: WIDTH,
    gap: 1,
  });
  for (const chunks of [
    [bold(fg(theme.text)(title))],
    ...(content ? [content] : []),
  ]) {
    panel.add(
      new TextRenderable(renderer, {content: new StyledText([...chunks])}),
    );
  }
  panel.add(new TextRenderable(renderer, {content: keyBar(theme, hints)}));
  view.add(panel);
  return view;
}
