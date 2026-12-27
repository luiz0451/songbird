import {
  bold,
  BoxRenderable,
  fg,
  StyledText,
  TextRenderable,
  type TextChunk,
} from '@opentui/core';
import {DOMAINS} from '../content/content.ts';
import type {ExamGrade} from '../study/exam.ts';
import {percent, type Score} from '../study/progress.ts';
import {
  createColumn,
  createLayout,
  READING_WIDTH,
  type Screen,
  type Ui,
} from './screen.ts';
import {areaStyle} from './theme.ts';

const BAR = 20;

export interface ResultOptions {
  title: string;
  grade: ExamGrade;
  review: () => void;
  leave: () => void;
}

export function createResultScreen(
  ui: Ui,
  {title, grade, review, leave}: ResultOptions,
): Screen {
  const {renderer, theme} = ui;
  const {done, left} = theme.symbols.progress;
  const layout = createLayout(
    ui,
    [bold(fg(theme.text)(`  ${title}`))],
    [
      ['enter', 'see the answers'],
      ['esc', 'home'],
    ],
  );
  const width = Math.max(
    ...grade.domains.map(({domain}) => DOMAINS[domain].name.length),
  );
  const row = (name: string, score: Score): TextChunk[] => {
    const filled = Math.round((BAR * score.right) / score.total);
    return [
      fg(theme.text)(name.padEnd(width + 2)),
      fg(theme.right)(done.repeat(filled)),
      fg(theme.muted)(left.repeat(BAR - filled)),
      fg(theme.text)(`  ${score.right}/${score.total}\n`),
    ];
  };
  const area = new BoxRenderable(renderer, areaStyle(theme));
  area.add(
    new TextRenderable(renderer, {
      content: new StyledText([
        bold(fg(theme.value)(`${percent(grade)}%`)),
        fg(theme.muted)(` right, ${grade.right} of ${grade.total}\n\n`),
        ...grade.domains.flatMap(({domain, ...score}) =>
          row(DOMAINS[domain].name, score),
        ),
      ]),
    }),
  );
  const column = createColumn(ui, READING_WIDTH);
  column.add(area);
  layout.add(column);
  return {
    view: layout.view,
    keys: layout.keys,
    onKey(key) {
      if (key.name === 'return') review();
      else if (key.name === 'escape') leave();
      else return;
      key.preventDefault();
    },
  };
}
