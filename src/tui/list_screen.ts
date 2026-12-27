import {fg, type TextChunk} from '@opentui/core';
import {
  createColumn,
  createLayout,
  READING_WIDTH,
  type Screen,
  type Ui,
} from './screen.ts';
import {createSelectList, type Row} from './select_list.ts';
import type {Theme} from './theme.ts';

export interface Entry {
  /** Goes above the entry, in lines of its own. */
  heading?: readonly TextChunk[];
  title: string;
  detail: readonly TextChunk[];
  /** Undefined when there is nothing to open yet. */
  open?: () => void;
}

/** The titles in one column, and the details in another. */
export function rowsOf(theme: Theme, entries: readonly Entry[]): Row[] {
  const width = Math.max(...entries.map(({title}) => title.length)) + 2;
  return entries.map(({heading, title, detail, open}) => ({
    ...(heading && {heading}),
    content: [
      fg(open ? theme.text : theme.muted)(title.padEnd(width)),
      ...detail,
    ],
  }));
}

export interface ListOptions {
  title: string;
  entries: readonly Entry[];
  selected: number;
  status?: readonly TextChunk[];
  leave: () => void;
}

export function createListScreen(
  ui: Ui,
  {title, entries, selected, status = [], leave}: ListOptions,
): Screen {
  const layout = createLayout(ui, title, [
    [ui.theme.symbols.choose, 'choose'],
    ['enter', 'open'],
    ['esc', 'home'],
  ]);
  layout.setStatus(...status);
  const list = createSelectList(ui);
  list.setRows(rowsOf(ui.theme, entries));
  const column = createColumn(ui, READING_WIDTH);
  column.add(list.view);
  layout.add(column);
  list.select(selected);
  // The size of the rows is only known after the first frame.
  const showSelected = () => {
    list.select(list.selected);
  };
  ui.renderer.once('frame', showSelected);
  return {
    view: layout.view,
    keys: layout.keys,
    close() {
      ui.renderer.off('frame', showSelected);
    },
    onKey(key) {
      if (key.name === 'escape') leave();
      else if (key.name === 'up') list.move(-1);
      else if (key.name === 'down') list.move(1);
      else if (key.name === 'return') entries[list.selected]?.open?.();
      else return;
      key.preventDefault();
    },
  };
}
