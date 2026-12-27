import {fg, type TextChunk} from '@opentui/core';
import {type Flashcard, type Question, type Topic} from '../content/content.ts';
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
import {currentTopic, stepsOf, type Step} from '../study/track.ts';
import {createApp, type App} from './app.ts';
import {createCardScreen} from './card_screen.ts';
import {createHomeScreen, type HomeEntry} from './home_screen.ts';
import {createLabScreen} from './lab_screen.ts';
import {createNoteScreen} from './note_screen.ts';
import {createQuestionScreen} from './question_screen.ts';
import {createResultScreen} from './result_screen.ts';
import type {Ui} from './screen.ts';

/** One sitting. The rest stays for the next one. */
const QUESTIONS_AT_ONCE = 10;
const CARDS_AT_ONCE = 20;
const MINUTE_MS = 60 * 1000;

const STEPS: Readonly<Record<Step['kind'], string>> = {
  probe: '1 Try first',
  note: '2 Read',
  lab: '3 Repair',
  practice: '4 Practice',
  cards: '5 Remember',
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
  const {topics, questions, flashcards, labs, now, random} = options;
  const app = createApp(ui, options.quit);
  const runs = new Map<Lab, LabRun>();
  let {progress} = options;
  let selected = 0;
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
  ) => {
    const picked = items.map(question => shuffleOptions(question, random));
    app.show(
      createQuestionScreen(ui, Quiz.of(picked), {
        title,
        mode: {kind: 'practice', onAnswer: record},
        onFinish: leave,
        leave,
        confirm: app.confirm,
      }),
    );
  };

  const showCards = (cards: readonly Flashcard[], leave: () => void) => {
    app.show(createCardScreen(ui, {cards, onAnswer: record, leave}));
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

  const openLab = (lab: Lab, leave: () => void) => {
    const {session, env, watchAccount} = runOf(lab);
    const stop = new AbortController();
    const screen = createLabScreen(ui, session, {
      env,
      confirm: app.confirm,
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

  const openStep = (topic: Topic, {kind, ids, isDone}: Step) => {
    if (kind === 'note') {
      app.show(
        createNoteScreen(ui, topic, {
          onRead: () => {
            record(topic, true);
            openNextStep();
          },
          leave: openNextStep,
        }),
      );
    } else if (kind === 'lab') {
      for (const lab of pick(labs, ids)) openLab(lab, openNextStep);
    } else {
      // Halfway through a step, only what is missing. The first try is whole.
      const missing = ids.filter(id => !progress.reviews[id]?.box);
      const left = isDone || kind === 'probe' ? ids : missing;
      if (kind === 'cards') showCards(pick(flashcards, left), openNextStep);
      else practise(topic.title, pick(questions, left), openNextStep);
    }
  };

  const topicEntries = (): HomeEntry[] => {
    const topic = currentTopic(topics, progress);
    if (!topic) return [];
    return stepsOf(topic, progress).map(step => ({
      group: topic.title,
      title: STEPS[step.kind],
      detail: step.isDone ? [doneMark] : [],
      open: () => {
        openStep(topic, step);
      },
    }));
  };

  const homeEntries = (): HomeEntry[] => [
    ...topicEntries(),
    {
      group: 'Theory',
      title: 'Questions',
      detail: queueDetail(questions),
      open: questions.length ? openQuestions : undefined,
    },
    {
      group: 'Theory',
      title: 'Flashcards',
      detail: queueDetail(flashcards),
      open: flashcards.length ? openCards : undefined,
    },
    {
      group: 'Theory',
      title: 'Mock exam',
      detail: examDetail(),
      open: examSize ? openExam : undefined,
    },
    ...labs.map(lab => ({
      group: 'Labs',
      title: lab.title,
      detail: labDetail(lab),
      open: () => {
        openLab(lab, openHome);
      },
    })),
  ];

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

  /** On the next step of the topic or, with none left, the next new lab. */
  function openNextStep(): void {
    const topic = currentTopic(topics, progress);
    const step = topic
      ? stepsOf(topic, progress).findIndex(({isDone}) => !isDone)
      : -1;
    const lab = labs.find(({id}) => !progress.reviews[id]);
    selected =
      step >= 0
        ? step
        : Math.max(
            homeEntries().findIndex(({title}) => title === lab?.title),
            0,
          );
    openHome();
  }

  openNextStep();
  return app;
}
