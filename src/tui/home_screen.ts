import {
  ASCIIFontRenderable,
  BoxRenderable,
  fg,
  TextRenderable,
  type TextChunk,
} from '@opentui/core';
import {drawPixels} from './pixels.ts';
import {createColumn, createLayout, type Screen, type Ui} from './screen.ts';
import {createSelectList} from './select_list.ts';
import {FRAME_MS, SCENE_HEIGHT, sceneColors, wireScene} from './wire_scene.ts';

const WIDTH = 60;
/** Rows that the title and the rest of the screen need besides the list. */
const TITLE_ROOM = 11;
const SUBTITLE = 'your hands-on practice for AWS certifications';
/** With the subtitle. */
const TITLE_HEIGHT = 3;
/** What the scene needs besides the title, which goes between its poles. */
const SCENE_ROOM = SCENE_HEIGHT / 2 - TITLE_HEIGHT;
/** The margins of the screen, on both sides. */
const MARGINS = 4;

export interface HomeEntry {
  group: string;
  title: string;
  detail: readonly TextChunk[];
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
  const layout = createLayout(ui, theme.symbols.hasBlocks ? '' : 'songbird', [
    [theme.symbols.choose, 'choose'],
    ['enter', 'open'],
    ['q', 'quit'],
  ]);
  layout.setStatus(...options.status);
  const list = createSelectList(ui);
  const logo = new BoxRenderable(renderer, {
    alignItems: 'center',
    flexShrink: 0,
  });
  const name = new BoxRenderable(renderer, {flexDirection: 'row', gap: 1});
  for (const [text, color] of [
    ['song', theme.muted],
    ['bird', theme.text],
  ] as const) {
    name.add(
      new ASCIIFontRenderable(renderer, {
        text,
        color,
        font: 'tiny',
        backgroundColor: theme.background,
      }),
    );
  }
  logo.add(name);
  logo.add(new TextRenderable(renderer, {content: SUBTITLE, fg: theme.muted}));
  const center = createColumn(ui, WIDTH);
  center.alignSelf = 'center';
  center.justifyContent = 'center';
  const scene = new TextRenderable(renderer, {
    flexShrink: 0,
    visible: false,
  });
  center.add(scene);
  center.add(logo);
  center.add(list.view);
  layout.add(center);
  const width = Math.max(...entries.map(({title}) => title.length)) + 2;
  list.setRows(
    entries.map(({group, title, detail, open}, index) => ({
      heading:
        group === entries[index - 1]?.group
          ? undefined
          : [fg(theme.muted)(`${index ? '\n' : ''}  ${group}`)],
      content: [
        fg(open ? theme.text : theme.muted)(title.padEnd(width)),
        ...detail,
      ],
    })),
  );
  const groups = new Set(entries.map(({group}) => group)).size;
  // Each group has its heading, and an empty line before all but the first.
  const rows = entries.length + groups * 2 - 1;
  list.view.height = rows;
  list.view.flexGrow = 0;
  const colors = sceneColors(theme);
  let timeMs = 0;
  const drawScene = () => {
    scene.content = drawPixels(wireScene(timeMs, WIDTH), colors);
  };
  let timer: NodeJS.Timeout | undefined;
  const arrange = () => {
    const {hasBlocks} = theme.symbols;
    const spare = renderer.height - rows - TITLE_ROOM;
    logo.visible = hasBlocks && spare >= 0;
    scene.visible =
      hasBlocks && spare >= SCENE_ROOM && renderer.width >= WIDTH + MARGINS;
    // Up over the last rows of the scene, and over the gap of the column.
    logo.marginTop = scene.visible ? -TITLE_HEIGHT - 1 : 0;
    clearInterval(timer);
    if (!scene.visible) return;
    drawScene();
    timer = setInterval(() => {
      timeMs += FRAME_MS;
      drawScene();
    }, FRAME_MS);
  };
  arrange();
  list.select(options.selected);
  return {
    view: layout.view,
    keys: layout.keys,
    onResize: arrange,
    close() {
      clearInterval(timer);
    },
    onKey(key) {
      if (key.name === 'up' || key.name === 'down') {
        list.move(key.name === 'up' ? -1 : 1);
        options.onSelect(list.selected);
      } else if (key.name === 'return') {
        entries[list.selected]?.open?.();
      } else {
        return;
      }
      key.preventDefault();
    },
  };
}
