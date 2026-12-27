import {
  BoxRenderable,
  fg,
  ScrollBoxRenderable,
  StyledText,
  TextRenderable,
} from '@opentui/core';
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

const OUTLINE_WIDTH = 32;
/** Below this width the outline would squeeze the diagrams of the note. */
const WITH_OUTLINE = 118;

export interface NoteOptions {
  place?: string;
  onRead: () => void;
  leave: () => void;
}

/** A line that is only bold starts a part, and names it. */
function partsOf(note: string): string[] {
  return note
    .split(/^(?=\*\*[^*\n]+\*\*$)/m)
    .map(part => part.trim())
    .filter(Boolean);
}

function titleOf(part: string): string {
  return part.split('\n', 1)[0]?.replaceAll('**', '') ?? '';
}

export function createNoteScreen(
  ui: Ui,
  {title, note, sources, tasks}: Topic,
  {place, onRead, leave}: NoteOptions,
): Screen {
  const {renderer, theme} = ui;
  const {symbols} = theme;
  const parts = partsOf(note);
  let index = 0;
  const layout = createLayout(ui, title, [], place);
  const outline = new TextRenderable(renderer, {
    width: OUTLINE_WIDTH,
    flexShrink: 0,
  });
  const scroll = new ScrollBoxRenderable(renderer, {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    ...scrollStyle(theme),
  });
  const text = createMarkdown(ui, '');
  scroll.add(text);
  const column = createColumn(ui, READING_WIDTH);
  column.add(scroll);
  const body = new BoxRenderable(renderer, {
    flexDirection: 'row',
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
  });
  body.add(outline);
  body.add(column);
  layout.add(body);

  const draw = () => {
    const isLast = index === parts.length - 1;
    text.content = [
      parts[index] ?? '',
      ...(isLast
        ? [...sources.map(sourceText), `Exam tasks ${tasks.join(', ')}`]
        : []),
    ].join('\n\n');
    scroll.scrollTop = 0;
    layout.setStatus(fg(theme.value)(`part ${index + 1} of ${parts.length}`));
    outline.content = new StyledText(
      parts.map((part, at) => {
        const isHere = at === index;
        const color = isHere ? 'accent' : at < index ? 'text' : 'muted';
        const mark = isHere ? symbols.prompt : ' ';
        return fg(theme[color])(`${mark} ${titleOf(part)}\n`);
      }),
    );
    layout.setKeys([
      ['enter', isLast ? 'I read it' : 'next part'],
      [symbols.turn, 'part'],
      [symbols.choose, 'scroll'],
      ['esc', 'home'],
    ]);
  };
  const arrange = () => {
    outline.visible = parts.length > 1 && renderer.width >= WITH_OUTLINE;
  };
  const go = (step: 1 | -1) => {
    index = Math.min(Math.max(index + step, 0), parts.length - 1);
    draw();
  };
  arrange();
  draw();
  scroll.focus();
  return {
    view: layout.view,
    keys: layout.keys,
    onResize: arrange,
    onKey(key) {
      if (key.name === 'escape') leave();
      else if (key.name === 'left') go(-1);
      else if (key.name === 'right') go(1);
      else if (key.name !== 'return') return;
      else if (index === parts.length - 1) onRead();
      else go(1);
      key.preventDefault();
    },
  };
}
