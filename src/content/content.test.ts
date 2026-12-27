import assert from 'node:assert/strict';
import {test} from 'node:test';
import {LABS} from '../labs/labs.ts';
import {BLOCKS} from './blocks.ts';
import {FLASHCARDS} from './flashcards.ts';
import {QUESTIONS} from './questions.ts';
import {TOPICS} from './topics.ts';

function idsOf(items: ReadonlyArray<{id: string}>): Set<string> {
  return new Set(items.map(({id}) => id));
}

function longest(options: ReadonlyArray<{text: string}>): number {
  return Math.max(...options.map(({text}) => text.length));
}

const AWS_DOCS = 'https://docs.aws.amazon.com/';

test('every id is used once, since the progress is kept under it', () => {
  const ids = [...LABS, ...QUESTIONS, ...FLASHCARDS, ...TOPICS].map(
    ({id}) => id,
  );
  assert.deepEqual(
    ids.filter((id, index) => ids.indexOf(id) !== index),
    [],
  );
});

test('every question can be answered and explains each option', () => {
  for (const {id, options} of QUESTIONS) {
    const right = options.filter(({isCorrect}) => isCorrect).length;
    // As in the exam: one of four, or two or more of five or more.
    assert.ok(right === 1 ? options.length === 4 : options.length >= 5, id);
    assert.ok(right >= 1 && right < options.length, id);
    assert.ok(
      options.every(({text, why}) => text && why),
      id,
    );
    assert.equal(new Set(options.map(({text}) => text)).size, options.length);
  }
});

test('the length of an option does not give the answer away', () => {
  const given = QUESTIONS.filter(
    ({options}) =>
      longest(options.filter(({isCorrect}) => isCorrect)) >
      longest(options.filter(({isCorrect}) => !isCorrect)),
  );
  // By chance, it is the longest in one of four.
  assert.ok(given.length <= QUESTIONS.length / 3, `${given.length}`);
});

test('a topic only names what exists', () => {
  const [questions, cards, labs] = [QUESTIONS, FLASHCARDS, LABS].map(idsOf);
  for (const {id, probe, practice, cards: cardIds, lab} of TOPICS) {
    assert.ok(
      [...probe, ...practice].every(item => questions?.has(item)),
      id,
    );
    assert.ok(
      cardIds.every(item => cards?.has(item)),
      id,
    );
    assert.ok(labs?.has(lab), id);
  }
});

test('the blocks go through every topic once, and end with a lab', () => {
  assert.deepEqual(
    BLOCKS.flatMap(({topics}) => topics),
    TOPICS.map(({id}) => id),
  );
  const labs = idsOf(LABS);
  for (const {title, lab} of BLOCKS) assert.ok(labs.has(lab), title);
});

test('everything quotes the AWS documentation', () => {
  for (const {id, source} of [
    ...QUESTIONS,
    ...FLASHCARDS,
    ...TOPICS.flatMap(({id: topic, sources}) =>
      sources.map(item => ({id: topic, source: item})),
    ),
  ]) {
    assert.ok(source.url.startsWith(AWS_DOCS), id);
    assert.ok(source.quote.length > 20, id);
  }
  for (const {id, docUrl} of LABS) assert.ok(docUrl.startsWith(AWS_DOCS), id);
});
