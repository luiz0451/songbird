import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DOMAIN_IDS, type Domain, type Question} from '../content/content.ts';
import {gradeExam, isRight, pickExam, shuffleOptions} from './exam.ts';
import {Quiz} from './quiz.ts';

function question(id: string, domain: Domain, correct = [0]): Question {
  return {
    id,
    domain,
    text: id,
    options: [0, 1, 2, 3].map(index => ({
      text: `${id} ${index}`,
      isCorrect: correct.includes(index),
      why: '',
    })),
    source: {url: '', quote: ''},
  };
}

function many(domain: Domain, count: number): Question[] {
  return Array.from({length: count}, (_, index) =>
    question(`${domain}-${index}`, domain),
  );
}

/** Repeats the same numbers in every run. */
function fixedRandom(): () => number {
  let seed = 7;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function countOf(questions: readonly Question[], domain: Domain): number {
  return questions.filter(item => item.domain === domain).length;
}

test('picks an exam in the proportion of the domains', () => {
  const all = DOMAIN_IDS.flatMap(domain => many(domain, 100));
  const exam = pickExam(all, 65, fixedRandom());
  assert.equal(new Set(exam).size, 65);
  for (const [domain, least] of [
    ['secure', 19],
    ['resilient', 16],
    ['performing', 15],
    ['cost', 13],
  ] as const) {
    assert.ok(countOf(exam, domain) >= least, domain);
    assert.ok(countOf(exam, domain) <= least + 2, domain);
  }
});

test('other domains fill the place of one with few questions', () => {
  const all = [...many('secure', 20), ...many('cost', 1)];
  const exam = pickExam(all, 10, fixedRandom());
  assert.equal(exam.length, 10);
  assert.equal(countOf(exam, 'cost'), 1);
  assert.equal(pickExam(all, 65, fixedRandom()).length, 21);
});

test('only all the right options, and no other, count', () => {
  const two = question('two', 'secure', [1, 3]);
  assert.ok(isRight(two, new Set([3, 1])));
  assert.ok(!isRight(two, new Set([1])));
  assert.ok(!isRight(two, new Set([1, 2, 3])));
  assert.ok(!isRight(two, new Set()));
});

test('shuffled options keep what is right', () => {
  const mixed = shuffleOptions(question('q', 'secure', [2]), fixedRandom());
  assert.equal(mixed.options.find(({isCorrect}) => isCorrect)?.text, 'q 2');
});

test('grades the whole exam and each domain in it', () => {
  const quiz = Quiz.of([
    question('a', 'secure'),
    question('b', 'secure'),
    question('c', 'cost'),
  ]);
  quiz.toggle(0);
  quiz.move(1);
  quiz.toggle(2);
  assert.equal(quiz.unanswered, 1);
  assert.deepEqual(gradeExam(quiz.answers), {
    right: 1,
    total: 3,
    domains: [
      {domain: 'secure', right: 1, total: 2},
      {domain: 'cost', right: 0, total: 1},
    ],
  });
});

test('a choice replaces the other, unless the question asks for more', () => {
  const quiz = Quiz.of([
    question('one', 'secure'),
    question('two', 'secure', [0, 1]),
  ]);
  quiz.toggle(1);
  quiz.toggle(2);
  assert.deepEqual([...quiz.current.chosen], [2]);
  assert.ok(quiz.isComplete);
  quiz.toggle(2);
  assert.equal(quiz.current.chosen.size, 0);
  quiz.move(1);
  quiz.toggle(0);
  assert.ok(!quiz.isComplete);
  quiz.toggle(3);
  quiz.toggle(2);
  assert.deepEqual([...quiz.current.chosen], [0, 3]);
  quiz.move(-1);
  assert.equal(quiz.current.chosen.size, 0);
});
