import {fg, type TextChunk} from '@opentui/core';
import {
  DOMAIN_IDS,
  DOMAINS,
  type Flashcard,
  type Question,
} from '../content/content.ts';
import type {Resource} from '../infra/infra.ts';
import type {Lab} from '../labs/lab.ts';
import {isSolved, type LabSession} from '../labs/session.ts';
import {
  EXAM_SIZE,
  gradeExam,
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
import {createApp, type App} from './app.ts';
import {createCardScreen} from './card_screen.ts';
import {createHomeScreen, type HomeEntry} from './home_screen.ts';
import {createLabScreen} from './lab_screen.ts';
import {createQuestionScreen} from './question_screen.ts';
import {createResultScreen} from './result_screen.ts';
import type {Ui} from './screen.ts';

/** One sitting. The rest stays for the next one. */
const QUESTIONS_AT_ONCE = 10;
const CARDS_AT_ONCE = 20;
const MINUTE_MS = 60 * 1000;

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
  const {questions, flashcards, labs, now, random} = options;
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

  const openQuestions = () => {
    const queue = studyQueue(questions, progress, now());
    const picked = (queue.length ? queue : questions)
      .slice(0, QUESTIONS_AT_ONCE)
      .map(question => shuffleOptions(question, random));
    app.show(
      createQuestionScreen(ui, Quiz.of(picked), {
        title: 'Questions',
        mode: {kind: 'practice', onAnswer: record},
        onFinish: openHome,
        leave: openHome,
        confirm: app.confirm,
      }),
    );
  };

  const openCards = () => {
    const queue = studyQueue(flashcards, progress, now());
    app.show(
      createCardScreen(ui, {
        cards: (queue.length ? queue : flashcards).slice(0, CARDS_AT_ONCE),
        onAnswer: record,
        leave: openHome,
      }),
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
      keep({
        ...progress,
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

  const openLab = (lab: Lab) => {
    const {session, env, watchAccount} = runOf(lab);
    const stop = new AbortController();
    const screen = createLabScreen(ui, session, {
      env,
      confirm: app.confirm,
      leave: openHome,
      onClose: () => {
        stop.abort();
      },
    });
    app.show(screen);
    void session.open().then(() => watchAccount(screen.update, stop.signal));
  };

  const queueDetail = (items: ReadonlyArray<{id: string}>): TextChunk[] => {
    if (!items.length) return [fg(theme.muted)('none yet')];
    const count = (standing: string) =>
      items.filter(({id}) => standingOf(progress, id, now()) === standing)
        .length;
    const [due, fresh] = [count('due'), count('new')];
    if (!due && !fresh) {
      return [fg(theme.right)(`${theme.symbols.pass} all done for now`)];
    }
    return [
      ...(due ? [fg(theme.value)(`${due} to review  `)] : []),
      ...(fresh ? [fg(theme.info)(`${fresh} new`)] : []),
    ];
  };

  const examDetail = (): TextChunk[] => {
    if (!examSize) return [fg(theme.muted)('none yet')];
    const last = progress.exams.at(-1);
    return last
      ? [fg(theme.value)(`last ${percent(last)}%`)]
      : [fg(theme.info)('new')];
  };

  const labDetail = ({id}: Lab): TextChunk[] => {
    const standing = standingOf(progress, id, now());
    if (standing === 'new') return [fg(theme.info)('new')];
    return standing === 'due'
      ? [fg(theme.value)('do it again')]
      : [fg(theme.right)(`${theme.symbols.pass} solved`)];
  };

  const homeEntries = (): HomeEntry[] => [
    {
      group: 'Theory',
      title: 'Questions',
      detail: queueDetail(questions),
      about:
        'One question at a time. Each answer is explained, and the wrong ones come back sooner.',
      open: questions.length ? openQuestions : undefined,
    },
    {
      group: 'Theory',
      title: 'Flashcards',
      detail: queueDetail(flashcards),
      about: 'Say the answer, turn the card, and tell if you knew it.',
      open: flashcards.length ? openCards : undefined,
    },
    {
      group: 'Theory',
      title: 'Mock exam',
      detail: examDetail(),
      about: `${examSize} of ${EXAM_SIZE} questions in ${examMinutes} minutes. The answers appear at the end.`,
      open: examSize ? openExam : undefined,
    },
    ...DOMAIN_IDS.flatMap(domain =>
      labs
        .filter(lab => lab.domain === domain)
        .map(lab => ({
          group: `Labs: ${DOMAINS[domain].name}`,
          title: lab.title,
          detail: labDetail(lab),
          // The first paragraph tells the problem.
          about: `${lab.brief.split('\n\n')[0] ?? ''}\n\n${lab.checks.length} checks`,
          open: () => {
            openLab(lab);
          },
        })),
    ),
  ];

  const homeStatus = (): TextChunk[] => {
    if (saveError) return [fg(theme.wrong)(saveError)];
    const solved = labs.filter(({id}) => progress.reviews[id]).length;
    return [fg(theme.muted)(`${solved}/${labs.length} labs solved`)];
  };

  function openHome(): void {
    app.show(
      createHomeScreen(ui, {
        entries: homeEntries(),
        selected,
        onSelect: index => {
          selected = index;
        },
        status: homeStatus(),
      }),
    );
  }

  // Opens on the first lab, in their order, that was never solved.
  const next = labs.find(({id}) => !progress.reviews[id]);
  selected = Math.max(
    homeEntries().findIndex(({title}) => title === next?.title),
    0,
  );
  openHome();
  return app;
}
