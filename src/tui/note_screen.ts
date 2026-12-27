import {fg, ScrollBoxRenderable} from '@opentui/core';
import type {Topic} from '../content/content.ts';
import {
  createColumn,
  createLayout,
  createMarkdown,
  READING_WIDTH,
  sourceText,
  type Screen,
  type Ui,
} from './screen.ts';
import {scrollStyle} from './theme.ts';

export interface NoteOptions {
  onRead: () => void;
  leave: () => void;
}

export function createNoteScreen(
  ui: Ui,
  {title, note, sources, tasks}: Topic,
  {onRead, leave}: NoteOptions,
): Screen {
  const {renderer, theme} = ui;
  const layout = createLayout(ui, title, [
    [theme.symbols.choose, 'scroll'],
    ['enter', 'I read it'],
    ['esc', 'home'],
  ]);
  layout.setStatus(fg(theme.muted)(`exam tasks ${tasks.join(', ')}`));
  const scroll = new ScrollBoxRenderable(renderer, {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    ...scrollStyle(theme),
  });
  scroll.add(
    createMarkdown(ui, [note, ...sources.map(sourceText)].join('\n\n')),
  );
  const column = createColumn(ui, READING_WIDTH);
  column.add(scroll);
  layout.add(column);
  scroll.focus();
  return {
    view: layout.view,
    keys: layout.keys,
    onKey(key) {
      if (key.name === 'escape') leave();
      else if (key.name === 'return') onRead();
      else return;
      key.preventDefault();
    },
  };
}
