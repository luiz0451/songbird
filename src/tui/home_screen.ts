import {
  ASCIIFontRenderable,
  bold,
  BoxRenderable,
  fg,
  type TextChunk,
} from '@opentui/core';
import {
  createColumn,
  createLayout,
  createMarkdown,
  type Screen,
  type Ui,
} from './screen.ts';
import {createSelectList} from './select_list.ts';
import {areaStyle} from './theme.ts';

const WIDTH = 75;
const WIDE = 110;
/** Below this width there is only the list. */
const TWO_COLUMNS = 108;
/** Fixed, so that the screen does not jump from one row to the next. */
const ABOUT_ROWS = 14;
/** Rows that the title and the rest of the screen need besides the list. */
const TITLE_ROOM = 10;

export interface HomeEntry {
  group: string;
  title: string;
  detail: readonly TextChunk[];
  /** What it is, for who has not opened it yet. */
  about: string;
  /** Undefined when there is nothing to open yet. */
  open?: () => void;
}

export interface HomeOptions {
  entries: readonly HomeEntry[];
  /** Where the person was the last time. */
  selected: number;
  onSelect: (index: number) => void;
  status: readonly TextChunk[];
}

export function createHomeScreen(ui: Ui, options: HomeOptions): Screen {
  const {renderer, theme} = ui;
  const {entries} = options;
  const layout = createLayout(
    ui,
    theme.symbols.hasBlocks
      ? undefined
      : [fg(theme.muted)('  AWS SAA-C03 practice')],
    [
      [theme.symbols.choose, 'choose'],
      ['enter', 'open'],
      ['q', 'quit'],
    ],
  );
  layout.setStatus(...options.status);
  const list = createSelectList(ui);
  const logo = new BoxRenderable(renderer, {
    flexDirection: 'row',
    alignSelf: 'center',
    gap: 1,
    marginBottom: 1,
    flexShrink: 0,
  });
  for (const [text, color] of [
    ['song', theme.muted],
    ['bird', theme.text],
  ] as const) {
    logo.add(
      new ASCIIFontRenderable(renderer, {
        text,
        color,
        font: 'tiny',
        backgroundColor: theme.background,
      }),
    );
  }
  const about = createMarkdown(ui, '');
  const side = new BoxRenderable(renderer, {
    ...areaStyle(theme),
    width: '38%',
    flexShrink: 0,
    overflow: 'hidden',
  });
  side.add(about);
  const body = new BoxRenderable(renderer, {
    flexDirection: 'row',
    flexShrink: 1,
    minHeight: 0,
    gap: 2,
  });
  body.add(list.view);
  body.add(side);
  const center = createColumn(ui, WIDTH);
  center.justifyContent = 'center';
  center.add(logo);
  center.add(body);
  layout.add(center);
  const width = Math.max(...entries.map(({title}) => title.length)) + 2;
  list.setRows(
    entries.map(({group, title, detail, open}, index) => ({
      heading:
        group === entries[index - 1]?.group
          ? undefined
          : [bold(fg(theme.name)(`${index ? '\n' : ''}   ${group}`))],
      content: [
        fg(open ? theme.text : theme.muted)(title.padEnd(width)),
        ...detail,
      ],
    })),
  );
  const groups = new Set(entries.map(({group}) => group)).size;
  // Each group has its heading, and an empty line before all but the first.
  const rows = entries.length + groups * 2 - 1;
  const arrange = () => {
    const isWide = renderer.width >= TWO_COLUMNS;
    side.visible = isWide;
    center.maxWidth = isWide ? WIDE : WIDTH;
    const height = isWide ? Math.max(rows, ABOUT_ROWS) : rows;
    body.height = height;
    logo.visible =
      theme.symbols.hasBlocks && renderer.height >= height + TITLE_ROOM;
  };
  const describe = () => {
    const entry = entries[list.selected];
    about.content = entry ? `**${entry.title}**\n\n${entry.about}` : '';
  };
  arrange();
  list.select(options.selected);
  describe();
  return {
    view: layout.view,
    keys: layout.keys,
    onResize: arrange,
    onKey(key) {
      if (key.name === 'up' || key.name === 'down') {
        list.move(key.name === 'up' ? -1 : 1);
        options.onSelect(list.selected);
        describe();
      } else if (key.name === 'return') {
        entries[list.selected]?.open?.();
      } else {
        return;
      }
      key.preventDefault();
    },
  };
}
