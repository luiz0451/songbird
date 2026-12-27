import {fg, type TextChunk} from '@opentui/core';
import type {Block, Flashcard, Question, Topic} from '../content/content.ts';
import type {Resource} from '../infra/infra.ts';
import type {Lab} from '../labs/lab.ts';
import {isSolved, type LabSession} from '../labs/session.ts';
import {
  EXAM_SIZE,
  gradeExam,
  isRight as isRightAnswer,
  MINUTES_PER_QUESTION,
  pickExam,
  shuffleOptions,
  type Random,
} from '../study/exam.ts';
import {
  percent,
  recordAnswer,
  standingOf,
  studyQueue,
  type Progress,
} from '../study/progress.ts';
import {Quiz} from '../study/quiz.ts';
import {
  currentStop,
  isStopDone,
  stopsOf,
  type Step,
  type Stop,
} from '../study/track.ts';
import {createApp, type App} from './app.ts';
import {createCardScreen} from './card_screen.ts';
import {createHomeScreen} from './home_screen.ts';
import {createLabScreen} from './lab_screen.ts';
import {createListScreen, type Entry} from './list_screen.ts';
import {createNoteScreen} from './note_screen.ts';
import {createQuestionScreen} from './question_screen.ts';
import {createResultScreen} from './result_screen.ts';
import type {Ui} from './screen.ts';

/** One sitting. The rest stays for the next one. */
const QUESTIONS_AT_ONCE = 10;
const CARDS_AT_ONCE = 20;
const MINUTE_MS = 60 * 1000;

/** Cells of the bar that shows how much of the track is done. */
const BAR = 24;

const STEPS: Readonly<Record<Step['kind'], {name: string; unit: string}>> = {
  probe: {name: 'Try first', unit: 'questions'},
  note: {name: 'Read', unit: 'lesson'},
  lab: {name: 'Repair', unit: 'lab'},
  practice: {name: 'Practice', unit: 'questions'},
  cards: {name: 'Remember', unit: 'cards'},
};

function pick<Item extends {id: string}>(
  items: readonly Item[],
  ids: readonly string[],
): Item[] {
  return ids.flatMap(id => items.find(item => item.id === id) ?? []);
}

/** One lab in its own account, so that the map shows only this lab. */
export interface LabRun {
  session: LabSession;
  /** Environment of the commands the person runs. */
  env: NodeJS.ProcessEnv;
  /** Tells what is in the account until the signal says to stop. */
  watchAccount: (
    onRead: (infra: readonly Resource[] | undefined) => void,
    signal: AbortSignal,
  ) => Promise<void>;
}

export interface StudyOptions {
  blocks: readonly Block[];
  topics: readonly Topic[];
  labs: readonly Lab[];
  questions: readonly Question[];
  flashcards: readonly Flashcard[];
  progress: Progress;
  save: (progress: Progress) => void;
  startLab: (lab: Lab) => LabRun;
  now: () => Date;
  random: Random;
  quit: () => void;
}

/** Joins the screens: what each one opens and what is kept from it. */
export function startStudyApp(ui: Ui, options: StudyOptions): App {
  const {theme} = ui;
  const {blocks, topics, questions, flashcards, labs, now, random} = options;
  const app = createApp(ui, options.quit);
  const runs = new Map<Lab, LabRun>();
  let {progress} = options;
  let selected = 0;
  /** What the person chose in the track, until it is done. */
  let chosenId: string | undefined;
  let saveError = '';

  const keep = (next: Progress) => {
    if (next === progress) return;
    progress = next;
    try {
      options.save(progress);
      saveError = '';
    } catch (error) {
      saveError = `Progress not saved: ${String(error)}`;
    }
  };
  const record = ({id}: {id: string}, isRight: boolean) => {
    keep(recordAnswer(progress, id, isRight, now()));
  };

  const practise = (
    title: string,
    items: readonly Question[],
    leave: () => void,
    place?: string,
  ) => {
    const picked = items.map(question => shuffleOptions(question, random));
    app.show(
      createQuestionScreen(ui, Quiz.of(picked), {
        title,
        ...(place && {place}),
        mode: {kind: 'practice', onAnswer: record},
        onFinish: leave,
        leave,
        confirm: app.confirm,
      }),
    );
  };

  const showCards = (
    cards: readonly Flashcard[],
    leave: () => void,
    place?: string,
  ) => {
    app.show(
      createCardScreen(ui, {
        cards,
        ...(place && {place}),
        onAnswer: record,
        leave,
      }),
    );
  };

  const openQuestions = () => {
    const queue = studyQueue(questions, progress, now());
    practise(
      'Questions',
      (queue.length ? queue : questions).slice(0, QUESTIONS_AT_ONCE),
      openHome,
    );
  };

  const openCards = () => {
    const queue = studyQueue(flashcards, progress, now());
    showCards(
      (queue.length ? queue : flashcards).slice(0, CARDS_AT_ONCE),
      openHome,
    );
  };

  const examSize = Math.min(EXAM_SIZE, questions.length);
  const examMinutes = examSize * MINUTES_PER_QUESTION;

  const openExam = () => {
    const quiz = Quiz.of(
      pickExam(questions, examSize, random).map(question =>
        shuffleOptions(question, random),
      ),
    );
    const finish = () => {
      const grade = gradeExam(quiz.answers);
      const {right, total} = grade;
      const finishedAt = now().toISOString();
      const answered = quiz.answers.reduce(
        (kept, {question, chosen}) =>
          recordAnswer(
            kept,
            question.id,
            isRightAnswer(question, chosen),
            now(),
          ),
        progress,
      );
      keep({
        ...answered,
        exams: [...progress.exams, {finishedAt, right, total}],
      });
      const showResult = () => {
        app.show(
          createResultScreen(ui, {
            title: 'Mock exam',
            grade,
            review: () => {
              app.show(
                createQuestionScreen(ui, new Quiz(quiz.answers), {
                  title: 'Mock exam, answers',
                  mode: {kind: 'review'},
                  onFinish: showResult,
                  leave: showResult,
                  confirm: app.confirm,
                }),
              );
            },
            leave: openHome,
          }),
        );
      };
      showResult();
    };
    app.show(
      createQuestionScreen(ui, quiz, {
        title: 'Mock exam',
        mode: {
          kind: 'exam',
          endsAt: new Date(now().getTime() + examMinutes * MINUTE_MS),
          now,
        },
        onFinish: finish,
        leave: openHome,
        confirm: app.confirm,
      }),
    );
  };

  const runOf = (lab: Lab): LabRun => {
    const known = runs.get(lab);
    if (known) return known;
    const run = options.startLab(lab);
    run.session.subscribe(state => {
      if (isSolved(state)) record(lab, true);
    });
    runs.set(lab, run);
    return run;
  };

  const openLab = (lab: Lab, leave: () => void, place?: string) => {
    const {session, env, watchAccount} = runOf(lab);
    const stop = new AbortController();
    const screen = createLabScreen(ui, session, {
      env,
      confirm: app.confirm,
      ...(place && {place}),
      leave,
      onClose: () => {
        stop.abort();
      },
    });
    app.show(screen);
    void session.open().then(() => watchAccount(screen.update, stop.signal));
  };

  /** Only what changes what to do next: a new item needs no label. */
  const doneMark = fg(theme.right)(theme.symbols.pass);

  const queueDetail = (items: ReadonlyArray<{id: string}>): TextChunk[] => {
    if (!items.length) return [fg(theme.muted)('none yet')];
    const standings = items.map(({id}) => standingOf(progress, id, now()));
    const due = standings.filter(standing => standing === 'due').length;
    if (due) return [fg(theme.value)(`${due} to review`)];
    return standings.includes('new') ? [] : [doneMark];
  };

  const examDetail = (): TextChunk[] => {
    if (!examSize) return [fg(theme.muted)('none yet')];
    const last = progress.exams.at(-1);
    return last
      ? [fg(theme.value)(`last ${percent(last)}%`)]
      : [fg(theme.muted)(`${examMinutes} min`)];
  };

  const labDetail = ({id}: Lab): TextChunk[] => {
    const standing = standingOf(progress, id, now());
    if (standing === 'new') return [];
    return standing === 'due' ? [fg(theme.value)('do it again')] : [doneMark];
  };

  const stops = (): Stop[] => stopsOf(blocks, topics, progress);

  /** The place that the home shows. */
  const shownStop = (): Stop | undefined => {
    const all = stops();
    return all.find(({id}) => id === chosenId) ?? currentStop(all);
  };

  const numberOf = (topic: Topic): number =>
    stops()
      .filter(stop => stop.topic)
      .findIndex(({id}) => id === topic.id) + 1;

  const blockName = ({block}: Stop): string =>
    `Block ${blocks.indexOf(block) + 1} of ${blocks.length}: ${block.title}`;

  const topicName = (topic: Topic): string =>
    `Topic ${numberOf(topic)} of ${topics.length}`;

  const placeOf = (stop: Stop, step: Step): string => {
    if (!stop.topic) return `${blockName(stop)}, the lab that joins it`;
    const number = stop.steps.indexOf(step) + 1;
    return [
      topicName(stop.topic),
      `Step ${number} of ${stop.steps.length}: ${STEPS[step.kind].name}`,
    ].join(` ${theme.symbols.between} `);
  };

  const openStep = (stop: Stop, step: Step) => {
    const {kind, ids, isDone} = step;
    const {topic} = stop;
    const place = placeOf(stop, step);
    if (kind === 'lab') {
      for (const lab of pick(labs, ids)) openLab(lab, openNextStep, place);
    } else if (!topic) {
      return;
    } else if (kind === 'note') {
      app.show(
        createNoteScreen(ui, topic, {
          place,
          onRead: () => {
            record(topic, true);
            openNextStep();
          },
          leave: openNextStep,
        }),
      );
    } else {
      // Halfway through a step, only what is missing. The first try is whole.
      const missing = ids.filter(id => !progress.reviews[id]?.box);
      const left = isDone || kind === 'probe' ? ids : missing;
      if (kind === 'cards') {
        showCards(pick(flashcards, left), openNextStep, place);
      } else {
        practise(topic.title, pick(questions, left), openNextStep, place);
      }
    }
  };

  const stepDetail = (
    {kind, ids, done, isDone}: Step,
    isNext: boolean,
  ): TextChunk[] => {
    if (isDone) return [doneMark];
    const {unit} = STEPS[kind];
    const size =
      ids.length === 1 && (kind === 'note' || kind === 'lab')
        ? unit
        : done
          ? `${done} of ${ids.length} ${unit}`
          : `${ids.length} ${unit}`;
    return [
      fg(theme.muted)(size),
      ...(isNext ? [fg(theme.value)('  next')] : []),
    ];
  };

  const heading = (text: string, isFirst: boolean): TextChunk =>
    fg(theme.muted)(`${isFirst ? '' : '\n'}  ${text}`);

  const trackBar = (): TextChunk[] => {
    const all = stops();
    const {done, left} = theme.symbols.progress;
    const share = all.filter(isStopDone).length / all.length;
    const filled = Math.round(BAR * share);
    return [
      fg(theme.right)(done.repeat(filled)),
      fg(theme.muted)(left.repeat(BAR - filled)),
    ];
  };

  const stopEntries = (): Entry[] => {
    const stop = shownStop();
    if (!stop) return [];
    const {topic, steps} = stop;
    const next = steps.find(({isDone}) => !isDone);
    const [labOfBlock] = pick(labs, [stop.block.lab]);
    const title = topic?.title ?? labOfBlock?.title ?? '';
    const name = topic ? topicName(topic) : 'The lab that joins the block';
    return steps.map((step, index) => ({
      ...(!index && {
        heading: [
          heading(`${blockName(stop)}\n  ${name}  `, true),
          ...trackBar(),
          fg(theme.value)(`\n  ${title}`),
        ],
      }),
      title: `${index + 1} ${STEPS[step.kind].name}`,
      detail: stepDetail(step, step === next),
      open: () => {
        openStep(stop, step);
      },
    }));
  };

  const topicsDone = (): string => {
    const all = stops().filter(({topic}) => topic);
    return `${all.filter(isStopDone).length} of ${all.length} done`;
  };

  const openTrack = () => {
    const all = stops();
    const here = currentStop(all);
    app.show(
      createListScreen(ui, {
        title: 'All topics',
        status: [fg(theme.muted)(topicsDone())],
        selected: Math.max(
          all.findIndex(stop => stop === here),
          0,
        ),
        entries: all.map((stop, index) => {
          const {topic, steps, block} = stop;
          const done = steps.filter(({isDone}) => isDone).length;
          return {
            ...(block !== all[index - 1]?.block && {
              heading: [heading(blockName(stop), !index)],
            }),
            title: topic
              ? `${String(numberOf(topic)).padStart(2)} ${topic.title}`
              : `   Lab: ${pick(labs, [block.lab])[0]?.title ?? ''}`,
            detail: [
              ...(isStopDone(stop) ? [doneMark] : []),
              ...(done && !isStopDone(stop)
                ? [fg(theme.muted)(`${done} of ${steps.length} steps  `)]
                : []),
              ...(stop === here ? [fg(theme.value)('you are here')] : []),
            ],
            open: () => {
              chosenId = stop.id;
              openStop();
            },
          };
        }),
        leave: openHome,
      }),
    );
  };

  const openLabs = (chosen = 0) => {
    const inTrack = blocks.map(({title, topics: ids, lab}) => ({
      title,
      labs: pick(labs, [...pick(topics, ids).map(topic => topic.lab), lab]),
    }));
    const known = new Set(inTrack.flatMap(group => group.labs));
    const groups = [
      ...inTrack,
      {title: 'More labs', labs: labs.filter(lab => !known.has(lab))},
    ].filter(group => group.labs.length);
    const listed = groups.flatMap(group =>
      group.labs.map((lab, index) => ({lab, title: index ? '' : group.title})),
    );
    app.show(
      createListScreen(ui, {
        title: 'All labs',
        selected: chosen,
        entries: listed.map(({lab, title}, index) => ({
          ...(title && {heading: [heading(title, !index)]}),
          title: lab.title,
          detail: labDetail(lab),
          open: () => {
            openLab(lab, () => {
              openLabs(index);
            });
          },
        })),
        leave: openHome,
      }),
    );
  };

  const homeEntries = (): Entry[] => {
    const track = stopEntries();
    return [
      ...track,
      {
        heading: [heading('Browse', !track.length)],
        title: 'All topics',
        detail: topics.length ? [fg(theme.muted)(topicsDone())] : [],
        open: stops().length ? openTrack : undefined,
      },
      {
        title: 'All labs',
        detail: [],
        open: labs.length
          ? () => {
              openLabs();
            }
          : undefined,
      },
      {
        heading: [heading('Review', false)],
        title: 'Questions',
        detail: queueDetail(questions),
        open: questions.length ? openQuestions : undefined,
      },
      {
        title: 'Flashcards',
        detail: queueDetail(flashcards),
        open: flashcards.length ? openCards : undefined,
      },
      {
        title: 'Mock exam',
        detail: examDetail(),
        open: examSize ? openExam : undefined,
      },
    ];
  };

  function openHome(): void {
    app.show(
      createHomeScreen(ui, {
        entries: homeEntries(),
        selected,
        onSelect: index => {
          selected = index;
        },
        status: saveError ? [fg(theme.wrong)(saveError)] : [],
      }),
    );
  }

  /** The home, on the next step of the place that it shows. */
  function openStop(): void {
    const next = shownStop()?.steps.findIndex(({isDone}) => !isDone) ?? 0;
    selected = Math.max(next, 0);
    openHome();
  }

  /** What was chosen is over when it is done: back to the order. */
  function openNextStep(): void {
    const chosen = stops().find(({id}) => id === chosenId);
    if (chosen && isStopDone(chosen)) chosenId = undefined;
    openStop();
  }

  openNextStep();
  return app;
}
