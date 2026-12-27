import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setTimeout} from 'node:timers/promises';
import {createTestRenderer} from '@opentui/core/testing';
import type {
  Block,
  Domain,
  Flashcard,
  Question,
  Topic,
} from '../content/content.ts';
import {createAws} from '../floci/aws.ts';
import type {Lab} from '../labs/lab.ts';
import {LabSession} from '../labs/session.ts';
import {NO_PROGRESS, type Progress} from '../study/progress.ts';
import {createUi} from './screen.ts';
import {startStudyApp, type StudyOptions} from './study_app.ts';
import {themeFor} from './theme.ts';

const SOURCE = {url: 'https://docs.aws.amazon.com/x', quote: 'It says so.'};

function question(id: string, domain: Domain, correct = 1): Question {
  return {
    id,
    domain,
    text: `Ask ${id}`,
    options: Array.from({length: correct > 1 ? 5 : 4}, (_, index) => ({
      text: `${id} option ${index}`,
      isCorrect: index < correct,
      why: `Because ${index}.`,
    })),
    source: SOURCE,
  };
}

const CARD: Flashcard = {
  id: 'card',
  domain: 'secure',
  front: 'What is it?',
  back: 'A thing.',
  source: SOURCE,
};

const TOPIC: Topic = {
  id: 'topic',
  tasks: ['4.4'],
  title: 'This or that',
  note: 'Choose this.',
  sources: [SOURCE],
  probe: ['one'],
  lab: 'a',
  practice: ['two'],
  cards: ['card'],
};

const BLOCK: Block = {title: 'Paths', topics: ['topic'], lab: 'join'};

/** The places of the home when there is no track. */
const TO_LABS = ['down'];
const TO_QUESTIONS = ['down', 'down'];
const TO_CARDS = [...TO_QUESTIONS, 'down'];
const TO_EXAM = [...TO_CARDS, 'down'];

function lab(id: string, solved: () => boolean, setups: string[]): Lab {
  return {
    id,
    domain: 'secure',
    title: `Lab ${id}`,
    brief: `Brief of ${id}.`,
    startCommand: '',
    hint: '',
    lesson: 'Learned.',
    docUrl: SOURCE.url,
    checks: [{name: 'Works', passes: async () => solved()}],
    setup: async () => {
      setups.push(id);
    },
  };
}

async function open(options: Partial<StudyOptions> = {}) {
  const terminal = await createTestRenderer({
    width: 110,
    height: 30,
    exitOnCtrlC: false,
  });
  const saved: Progress[] = [];
  const quits: string[] = [];
  let time = Date.UTC(2027, 0, 1, 12);
  const app = startStudyApp(
    createUi(terminal.renderer, themeFor('dark', 'ascii')),
    {
      blocks: [],
      topics: [],
      labs: [],
      questions: [],
      flashcards: [],
      progress: NO_PROGRESS,
      save: progress => saved.push(progress),
      startLab: item => ({
        session: new LabSession(item, createAws('300000000002')),
        env: {PATH: process.env['PATH']},
        watchAccount: async () => {},
      }),
      now: () => new Date(time),
      // The same number for all keeps the order as written.
      random: () => 0,
      quit: () => quits.push('quit'),
      ...options,
    },
  );
  const shows = async (text: string) => {
    const deadline = Date.now() + 3000;
    for (;;) {
      await terminal.flush();
      const frame = terminal.captureCharFrame();
      if (frame.includes(text)) return frame;
      assert.ok(Date.now() < deadline, `No "${text}" in: ${frame}`);
      await setTimeout(20);
    }
  };
  /** The terminal holds the escape key for a moment. */
  const hides = async (text: string) => {
    const deadline = Date.now() + 3000;
    for (;;) {
      await terminal.flush();
      const frame = terminal.captureCharFrame();
      if (!frame.includes(text)) return frame;
      assert.ok(Date.now() < deadline, `Still "${text}" in: ${frame}`);
      await setTimeout(20);
    }
  };
  return {
    ...terminal,
    saved,
    quits,
    shows,
    hides,
    press(...keys: readonly string[]) {
      for (const key of keys) {
        if (key === 'enter') terminal.mockInput.pressEnter();
        else if (key === 'esc') terminal.mockInput.pressEscape();
        else if (key === 'down' || key === 'right') {
          terminal.mockInput.pressArrow(key);
        } else terminal.mockInput.pressKey(key);
      }
    },
    pass(minutes: number) {
      time += minutes * 60 * 1000;
    },
    [Symbol.asyncDispose]: async () => {
      app.close();
      await terminal[Symbol.asyncDispose]();
    },
  };
}

test('the home says what there is, and what is still empty', async () => {
  await using screen = await open({labs: [lab('a', () => true, [])]});
  const frame = await screen.shows('Browse');
  assert.match(frame, /Questions +none yet/);
  // The labs have a screen of their own.
  assert.doesNotMatch(frame, /Lab a/);
  screen.press(...TO_LABS, 'enter');
  assert.match(await screen.shows('More labs'), /> Lab a/);
  screen.press('q');
  assert.deepEqual(screen.quits, ['quit']);
});

test('the home says where the person is in the track', async () => {
  await using screen = await open({
    blocks: [BLOCK, {title: 'Rest', topics: ['later'], lab: 'end'}],
    topics: [TOPIC, {...TOPIC, id: 'later', title: 'Another thing'}],
    labs: [lab('a', () => true, []), lab('join', () => true, [])],
  });
  const frame = await screen.shows('Topic 1 of 2');
  assert.match(frame, /Block 1 of 2: Paths/);
  assert.match(frame, /This or that/);
  assert.match(frame, /> 1 Try first +1 questions? +next/);
  assert.match(frame, /5 Remember +1 cards?/);
});

test('the map of topics opens any of them, and keeps the order', async () => {
  await using screen = await open({
    blocks: [{...BLOCK, topics: ['topic', 'later']}],
    topics: [TOPIC, {...TOPIC, id: 'later', title: 'Another thing'}],
    labs: [lab('a', () => true, []), lab('join', () => true, [])],
  });
  await screen.shows('Topic 1 of 2');
  screen.press(...Array.from({length: 5}, () => 'down'), 'enter');
  const map = await screen.shows('All topics');
  assert.match(map, /> +1 This or that +you are here/);
  assert.match(map, /Lab: Lab join/);
  screen.press('down', 'enter');
  assert.match(await screen.shows('Topic 2 of 2'), /Another thing/);
});

test('a lesson goes by parts, and says which one it is', async () => {
  await using screen = await open({
    blocks: [BLOCK],
    topics: [{...TOPIC, note: '**First**\n\nStart here.\n\n**Then**\n\nEnd.'}],
  });
  screen.press('down', 'enter');
  const first = await screen.shows('part 1 of 2');
  assert.match(first, /Topic 1 of 1 \| Step 2 of 5: Read/);
  assert.match(first, /Start here/);
  assert.doesNotMatch(first, /End\.|It says so/);
  screen.press('enter');
  assert.match(await screen.shows('part 2 of 2'), /It says so/);
  assert.deepEqual(screen.saved, []);
  screen.press('enter');
  await screen.shows('Browse');
  assert.equal(screen.saved.length, 1);
});

test('a block ends with the lab that joins its topics', async () => {
  const seen = {box: 1, seenAt: '2027-01-01T11:00:00.000Z'};
  await using screen = await open({
    blocks: [BLOCK],
    topics: [TOPIC],
    labs: [lab('join', () => true, [])],
    progress: {
      ...NO_PROGRESS,
      reviews: {topic: seen, one: seen, two: seen, a: seen, card: seen},
    },
  });
  assert.match(await screen.shows('joins the block'), /Lab join/);
  screen.press('enter');
  assert.match(await screen.shows('Ready'), /Block 1 of 1: Paths/);
});

test('practice explains each answer and keeps it', async () => {
  await using screen = await open({
    questions: [question('one', 'secure'), question('two', 'cost')],
  });
  await screen.shows('Review');
  screen.press(...TO_QUESTIONS, 'enter');
  const asked = await screen.shows('Ask one');
  assert.doesNotMatch(asked, /Because|It says so/);
  screen.press('enter');
  const right = await screen.shows('Right');
  // The result comes before the options, and on the margin of the header.
  assert.match(right, /^ {2}Right[^]*one option 0/m);
  assert.match(right, /^ {2}Questions/m);
  assert.match(right, /Because 0/);
  assert.match(right, /It says so/);
  screen.press('enter');
  await screen.shows('Ask two');
  screen.press('down', 'enter');
  assert.match(await screen.shows('Wrong'), /x B .*your answer/);
  screen.press('enter');
  await screen.shows('1 to review');
  assert.equal(screen.saved.length, 2);
  assert.deepEqual(
    Object.entries(screen.saved[1]?.reviews ?? {}).map(([id, {box}]) => [
      id,
      box,
    ]),
    [
      ['one', 1],
      ['two', 0],
    ],
  );
});

test('a topic leads from the first try to the cards', async () => {
  await using screen = await open({
    blocks: [BLOCK],
    topics: [TOPIC],
    questions: [question('one', 'secure'), question('two', 'cost')],
    flashcards: [CARD],
    labs: [lab('a', () => true, [])],
  });
  assert.match(await screen.shows('1 Try first'), /> 1 Try first/);
  screen.press('enter');
  await screen.shows('Ask one');
  screen.press('down', 'enter');
  await screen.shows('Wrong');
  screen.press('enter');
  await screen.shows('> 2 Read');
  screen.press('enter');
  assert.match(await screen.shows('Choose this.'), /It says so/);
  screen.press('enter');
  await screen.shows('> 3 Repair');
  screen.press('enter');
  await screen.shows('Ready');
  screen.press('c');
  await screen.shows('Solved');
  screen.press('esc');
  await screen.shows('> 4 Practice');
  screen.press('enter');
  // The one that went wrong comes back with the new one.
  assert.match(await screen.shows('Ask one'), /1\/2/);
  screen.press('enter');
  await screen.shows('Right');
  screen.press('enter');
  await screen.shows('Ask two');
  screen.press('enter');
  await screen.shows('Right');
  screen.press('enter');
  await screen.shows('> 5 Remember');
  screen.press('enter');
  await screen.shows('What is it?');
  screen.press('enter');
  await screen.shows('A thing.');
  screen.press('y');
  assert.match(await screen.shows('joins the block'), /1 of 1 done/);
});

test('leaving a note with esc does not count it as read', async () => {
  await using screen = await open({blocks: [BLOCK], topics: [TOPIC]});
  screen.press('down', 'enter');
  await screen.shows('Choose this.');
  screen.press('esc');
  await screen.shows('2 Read');
  assert.deepEqual(screen.saved, []);
});

test('a mistake in the exam opens the topic again', async () => {
  await using screen = await open({questions: [question('one', 'secure')]});
  screen.press(...TO_EXAM, 'enter');
  await screen.shows('00:02:00');
  screen.press('down', 'enter', 'f');
  await screen.shows('0%');
  assert.equal(screen.saved.at(-1)?.reviews['one']?.box, 0);
});

test('a question with two answers waits for both', async () => {
  await using screen = await open({questions: [question('two', 'secure', 2)]});
  screen.press(...TO_QUESTIONS, 'enter');
  await screen.shows('Choose 2');
  screen.press(' ', 'enter');
  assert.doesNotMatch(await screen.shows('Choose 2'), /Because/);
  screen.press('down', ' ', 'enter');
  await screen.shows('Right');
});

test('the exam hides the answers, grades by domain and lets review', async () => {
  await using screen = await open({
    questions: [question('one', 'secure'), question('two', 'cost')],
  });
  screen.press(...TO_EXAM, 'enter');
  assert.match(await screen.shows('00:04:00'), /1\/2/);
  screen.press('enter');
  assert.doesNotMatch(await screen.shows('2/2'), /Because/);
  screen.press('f');
  await screen.shows('1 without an answer');
  screen.press('enter');
  const result = await screen.shows('50%');
  assert.match(result, /Design Secure Architectures +=+ +1\/1/);
  assert.match(result, /Design Cost-Optimized Architectures +\.+ +0\/1/);
  assert.equal(screen.saved.at(-1)?.exams.length, 1);
  screen.press('enter');
  await screen.shows('Because 0');
  screen.press('right');
  await screen.shows('Wrong');
  screen.press('esc');
  await screen.shows('50%');
  screen.press('esc');
  await screen.shows('last 50%');
});

test('the exam ends by itself when the time is over', async () => {
  await using screen = await open({questions: [question('one', 'secure')]});
  screen.press(...TO_EXAM, 'enter');
  await screen.shows('00:02:00');
  screen.pass(3);
  await screen.shows('0%');
});

test('leaving the exam asks first and saves nothing', async () => {
  await using screen = await open({questions: [question('one', 'secure')]});
  screen.press(...TO_EXAM, 'enter');
  await screen.shows('00:02:00');
  screen.press('esc');
  await screen.shows('Leave the exam?');
  screen.press('esc');
  await screen.hides('Leave the exam?');
  screen.press('esc');
  await screen.shows('Leave the exam?');
  screen.press('enter');
  await screen.shows('> Mock exam');
  assert.deepEqual(screen.saved, []);
});

test('quitting asks first only when something would be lost', async () => {
  await using screen = await open({questions: [question('one', 'secure')]});
  screen.press(...TO_EXAM, 'enter');
  await screen.shows('00:02:00');
  screen.press('q');
  await screen.shows('Quit?');
  assert.deepEqual(screen.quits, []);
  screen.press('enter');
  assert.deepEqual(screen.quits, ['quit']);
});

test('the time ends the exam even with a question open over it', async () => {
  await using screen = await open({questions: [question('one', 'secure')]});
  screen.press(...TO_EXAM, 'enter');
  await screen.shows('00:02:00');
  screen.press('esc');
  await screen.shows('Leave the exam?');
  screen.pass(3);
  assert.doesNotMatch(await screen.shows('0%'), /Leave the exam/);
});

test('? explains the keys of any screen, and esc closes it', async () => {
  await using screen = await open({flashcards: [CARD]});
  screen.press('?');
  await screen.shows('Keys');
  screen.press('esc');
  await screen.hides('Keys');
  screen.press(...TO_CARDS, 'enter');
  await screen.shows('What is it?');
  screen.press('?');
  assert.match(await screen.shows('Keys'), /q +quit/);
});

test('a card shows its back only when turned', async () => {
  await using screen = await open({flashcards: [CARD]});
  screen.press(...TO_CARDS, 'enter');
  assert.doesNotMatch(await screen.shows('What is it?'), /A thing/);
  screen.press('y');
  assert.doesNotMatch(await screen.shows('What is it?'), /A thing/);
  screen.press('enter');
  await screen.shows('A thing.');
  screen.press('y');
  assert.match(await screen.shows('Review'), /Flashcards +v/);
  assert.equal(screen.saved[0]?.reviews['card']?.box, 1);
});

test('a solved lab is kept, and coming back does not restart it', async () => {
  const setups: string[] = [];
  let isSolved = false;
  await using screen = await open({labs: [lab('a', () => isSolved, setups)]});
  screen.press(...TO_LABS, 'enter');
  await screen.shows('> Lab a');
  screen.press('enter');
  await screen.shows('Ready');
  screen.press('c');
  await screen.shows('Not yet');
  assert.equal(screen.saved.length, 0);
  screen.press('esc');
  await screen.shows('All labs');
  isSolved = true;
  screen.press('enter');
  await screen.shows('Not yet');
  screen.press('c');
  await screen.shows('Solved');
  screen.press('esc');
  assert.match(await screen.shows('All labs'), /Lab a +v/);
  assert.deepEqual(setups, ['a']);
  assert.equal(screen.saved[0]?.reviews['a']?.box, 1);
});

test('says when the progress could not be saved', async () => {
  await using screen = await open({
    flashcards: [CARD],
    save: () => {
      throw new Error('disk full');
    },
  });
  screen.press(...TO_CARDS, 'enter', 'enter', 'n');
  await screen.shows('disk full');
});
