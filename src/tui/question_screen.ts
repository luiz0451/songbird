import {
  bold,
  BoxRenderable,
  fg,
  TextRenderable,
  type TextChunk,
} from '@opentui/core';
import {DOMAINS, type Question} from '../content/content.ts';
import {correctCount, isRight} from '../study/exam.ts';
import type {Quiz} from '../study/quiz.ts';
import type {Confirm} from './app.ts';
import {
  createColumn,
  createLayout,
  createMarkdown,
  READING_WIDTH,
  sourceText,
  type KeyHint,
  type Screen,
  type Ui,
} from './screen.ts';
import {createSelectList} from './select_list.ts';
import {badge} from './theme.ts';

const SECOND_MS = 1000;

/**
 * - practice: the answer appears after each question.
 * - exam: nothing appears until the end, and the time runs.
 * - review: the answers are there from the start.
 */
export type QuestionMode =
  | {kind: 'practice'; onAnswer(question: Question, isRight: boolean): void}
  | {kind: 'exam'; endsAt: Date; now: () => Date}
  | {kind: 'review'};

export interface QuestionOptions {
  title: string;
  mode: QuestionMode;
  /** After the last question, or when the time is over. */
  onFinish: () => void;
  leave: () => void;
  confirm: Confirm;
}

function clock(ms: number): string {
  const seconds = Math.max(Math.ceil(ms / SECOND_MS), 0);
  return [seconds / 3600, (seconds / 60) % 60, seconds % 60]
    .map(value => String(Math.floor(value)).padStart(2, '0'))
    .join(':');
}

export function createQuestionScreen(
  ui: Ui,
  quiz: Quiz,
  {title, mode, onFinish, leave, confirm}: QuestionOptions,
): Screen {
  const {renderer, theme} = ui;
  const {symbols} = theme;
  const isExam = mode.kind === 'exam';
  let isRevealed = mode.kind === 'review';

  const layout = createLayout(ui, [bold(fg(theme.text)(`  ${title}`))], []);
  const question = createMarkdown(ui, '');
  const asks = new TextRenderable(renderer, {fg: theme.muted});
  const above = new BoxRenderable(renderer, {gap: 1, flexShrink: 0});
  above.add(question);
  above.add(asks);
  const list = createSelectList(ui, above);
  const source = createMarkdown(ui, '');
  source.flexShrink = 0;
  list.view.add(source);
  const column = createColumn(ui, READING_WIDTH);
  column.add(list.view);
  layout.add(column);

  const optionRow = (index: number): TextChunk[] => {
    const {chosen, question: item} = quiz.current;
    const option = item.options[index];
    if (!option) return [];
    const letter = `${String.fromCodePoint(65 + index)}  `;
    const text = option.text.replaceAll('`', '');
    const isChosen = chosen.has(index);
    if (!isRevealed) {
      return [
        fg(isChosen ? theme.value : theme.muted)(
          `${isChosen ? symbols.fresh : symbols.pending} ${letter}`,
        ),
        fg(isChosen ? theme.value : theme.text)(text),
      ];
    }
    const role = option.isCorrect ? 'right' : isChosen ? 'wrong' : 'muted';
    const mark = option.isCorrect
      ? symbols.pass
      : isChosen
        ? symbols.fail
        : ' ';
    return [
      bold(fg(theme[role])(`${mark} ${letter}`)),
      fg(theme[role])(text),
      ...(isChosen ? [fg(theme.muted)('  your answer')] : []),
      fg(theme.muted)(`\n${option.why}\n`),
    ];
  };

  const keys = (): KeyHint[] => {
    const next = quiz.isLast ? 'finish' : 'next';
    if (mode.kind === 'exam') {
      return [
        [symbols.choose, 'choose'],
        ['enter', 'answer'],
        [symbols.turn, 'question'],
        ['f', 'finish'],
        ['esc', 'leave'],
      ];
    }
    if (mode.kind === 'review') {
      return [
        [symbols.turn, 'question'],
        [symbols.choose, 'scroll'],
        ['esc', 'back'],
      ];
    }
    return isRevealed
      ? [
          ['enter', next],
          [symbols.choose, 'scroll'],
          ['esc', 'home'],
        ]
      : [
          [symbols.choose, 'choose'],
          ['enter', 'answer'],
          ['esc', 'home'],
        ];
  };

  const drawStatus = () => {
    const chunks = [
      fg(theme.muted)(`${quiz.index + 1}/${quiz.answers.length}  `),
    ];
    if (mode.kind === 'exam') {
      const left = mode.endsAt.getTime() - mode.now().getTime();
      chunks.push(badge(theme, 'accent', clock(left)));
    } else if (isRevealed) {
      const {question: item, chosen} = quiz.current;
      chunks.push(
        isRight(item, chosen)
          ? badge(theme, 'right', 'Right')
          : badge(theme, 'wrong', 'Wrong'),
      );
    }
    layout.setStatus(...chunks);
  };

  const draw = () => {
    const {question: item} = quiz.current;
    question.content = item.text;
    const count = correctCount(item);
    asks.visible = count > 1 || isRevealed;
    asks.content = isRevealed
      ? DOMAINS[item.domain].name
      : `Choose ${count}. Space marks an option.`;
    list.setRows(
      item.options.map((_, index) => ({content: optionRow(index)})),
      isRevealed,
    );
    source.visible = isRevealed;
    source.content = isRevealed ? sourceText(item.source) : '';
    layout.setKeys(keys());
    drawStatus();
  };

  const go = (step: 1 | -1) => {
    quiz.move(step);
    if (mode.kind === 'practice') isRevealed = false;
    list.view.scrollTop = 0;
    draw();
    if (!isRevealed) list.select(0);
  };

  const answer = () => {
    if (!quiz.current.chosen.size) quiz.toggle(list.selected);
    if (quiz.isComplete && isExam && !quiz.isLast) {
      go(1);
      return;
    }
    if (quiz.isComplete && mode.kind === 'practice') {
      isRevealed = true;
      const {question: item, chosen} = quiz.current;
      mode.onAnswer(item, isRight(item, chosen));
      list.view.scrollTop = 0;
      // From here the arrows scroll the explanation.
      list.view.focus();
    }
    draw();
  };

  const timer =
    mode.kind === 'exam'
      ? setInterval(() => {
          if (mode.now() >= mode.endsAt) {
            clearInterval(timer);
            onFinish();
          } else {
            drawStatus();
          }
        }, SECOND_MS)
      : undefined;

  draw();
  list.select(0);
  if (isRevealed) list.view.focus();

  return {
    view: layout.view,
    keys: layout.keys,
    loss: () => (isExam ? 'The exam will not be saved.' : undefined),
    close() {
      clearInterval(timer);
    },
    onKey(key) {
      const {name} = key;
      if (name === 'escape') {
        if (isExam) confirm('Leave the exam? It will not be saved.', leave);
        else leave();
        return;
      }
      if (name === 'f' && isExam) {
        const {unanswered} = quiz;
        if (unanswered) {
          confirm(`Finish? ${unanswered} without an answer.`, onFinish);
        } else {
          onFinish();
        }
        return;
      }
      if (
        isRevealed &&
        name !== 'return' &&
        name !== 'left' &&
        name !== 'right'
      ) {
        return;
      }
      if (name === 'up' || name === 'down') {
        list.move(name === 'up' ? -1 : 1);
      } else if (
        (name === 'left' || name === 'right') &&
        mode.kind !== 'practice'
      ) {
        go(name === 'left' ? -1 : 1);
      } else if (name === 'space') {
        quiz.toggle(list.selected);
        draw();
      } else if (name === 'return') {
        if (!isRevealed) answer();
        else if (!quiz.isLast) go(1);
        else if (mode.kind === 'practice') onFinish();
      } else {
        return;
      }
      key.preventDefault();
    },
  };
}
