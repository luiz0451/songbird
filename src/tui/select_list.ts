import {
  BoxRenderable,
  fg,
  ScrollBoxRenderable,
  StyledText,
  TextRenderable,
  type Renderable,
  type TextChunk,
} from '@opentui/core';
import type {Ui} from './screen.ts';
import {scrollStyle} from './theme.ts';

export interface Row {
  /** Goes above the row and cannot be chosen. */
  heading?: readonly TextChunk[];
  content: readonly TextChunk[];
}

export interface SelectList {
  /** Scrolls with the rows. Other things can go above or below them. */
  view: ScrollBoxRenderable;
  readonly selected: number;
  /** With `isFixed` there is nothing to choose, only rows to read. */
  setRows(rows: readonly Row[], isFixed?: boolean): void;
  /** Around the list. */
  move(step: 1 | -1): void;
  select(index: number): void;
}

export function createSelectList(
  {renderer, theme}: Ui,
  above?: Renderable,
): SelectList {
  const view = new ScrollBoxRenderable(renderer, {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    ...scrollStyle(theme),
  });
  if (above) view.add(above);
  const list = new BoxRenderable(renderer, {flexShrink: 0});
  view.add(list);

  let markers: TextRenderable[] = [];
  let texts: TextRenderable[] = [];
  let contents: Array<Row['content']> = [];
  let canChoose = true;
  let lines: BoxRenderable[] = [];
  let selected = 0;

  const mark = () => {
    for (const [index, line] of lines.entries()) {
      const isChosen = canChoose && index === selected;
      const marker = markers[index];
      const text = texts[index];
      const content = contents[index] ?? [];
      line.backgroundColor = isChosen ? theme.accent : 'transparent';
      if (marker) {
        marker.content = new StyledText([
          fg(theme.onBadge)(isChosen ? ` ${theme.symbols.prompt}` : ' '),
        ]);
      }
      if (text) {
        text.content = new StyledText(
          // One color on the bar: the others would not be readable there.
          isChosen
            ? content.map(chunk => ({...chunk, fg: theme.onBadge}))
            : [...content],
        );
      }
    }
  };
  const select = (index: number) => {
    selected = index;
    mark();
    const line = lines[index];
    if (line) view.scrollChildIntoView(line);
  };

  return {
    view,
    get selected() {
      return selected;
    },
    setRows(rows, isFixed = false) {
      canChoose = !isFixed;
      for (const child of list.getChildren()) child.destroyRecursively();
      markers = [];
      texts = [];
      contents = rows.map(({content}) => content);
      lines = [];
      for (const {heading} of rows) {
        if (heading) {
          list.add(
            new TextRenderable(renderer, {
              content: new StyledText([...heading]),
            }),
          );
        }
        const line = new BoxRenderable(renderer, {
          flexDirection: 'row',
          flexShrink: 0,
        });
        const marker = new TextRenderable(renderer, {width: 3, flexShrink: 0});
        line.add(marker);
        const text = new TextRenderable(renderer, {
          flexGrow: 1,
          flexShrink: 1,
        });
        line.add(text);
        list.add(line);
        markers.push(marker);
        texts.push(text);
        lines.push(line);
      }
      selected = Math.min(selected, Math.max(rows.length - 1, 0));
      mark();
    },
    move(step) {
      if (lines.length) select((selected + step + lines.length) % lines.length);
    },
    select,
  };
}
