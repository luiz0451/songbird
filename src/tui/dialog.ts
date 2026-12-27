import {
  bold,
  BoxRenderable,
  fg,
  RGBA,
  StyledText,
  TextRenderable,
  type TextChunk,
} from '@opentui/core';
import {keyBar, type KeyHint, type Ui} from './screen.ts';
import {areaStyle} from './theme.ts';

const WIDTH = 60;
/** Darkens the screen behind, without hiding it. */
const SHADE = RGBA.fromInts(0, 0, 0, 150);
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
    backgroundColor: SHADE,
  });
  const panel = new BoxRenderable(renderer, {
    ...areaStyle(theme),
    backgroundColor: theme.element,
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
