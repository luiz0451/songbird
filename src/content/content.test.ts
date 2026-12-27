import assert from 'node:assert/strict';
import {test} from 'node:test';
import {LABS} from '../labs/labs.ts';
import {FLASHCARDS} from './flashcards.ts';
import {QUESTIONS} from './questions.ts';

const AWS_DOCS = 'https://docs.aws.amazon.com/';

test('every id is used once, since the progress is kept under it', () => {
  const ids = [...LABS, ...QUESTIONS, ...FLASHCARDS].map(({id}) => id);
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

test('everything quotes the AWS documentation', () => {
  for (const {id, source} of [...QUESTIONS, ...FLASHCARDS]) {
    assert.ok(source.url.startsWith(AWS_DOCS), id);
    assert.ok(source.quote.length > 20, id);
  }
  for (const {id, docUrl} of LABS) assert.ok(docUrl.startsWith(AWS_DOCS), id);
});
