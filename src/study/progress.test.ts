import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  NO_PROGRESS,
  parseProgress,
  ProgressFormatError,
  recordAnswer,
  standingOf,
  studyQueue,
} from './progress.ts';

const day = (number: number) => new Date(Date.UTC(2027, 0, number, 12));

test('a right answer comes back later each time', () => {
  let progress = recordAnswer(NO_PROGRESS, 'a', true, day(1));
  assert.equal(standingOf(progress, 'a', day(1)), 'learned');
  assert.equal(standingOf(progress, 'a', day(2)), 'due');
  progress = recordAnswer(progress, 'a', true, day(2));
  assert.equal(standingOf(progress, 'a', day(4)), 'learned');
  assert.equal(standingOf(progress, 'a', day(5)), 'due');
});

test('a wrong answer comes back right away and starts over', () => {
  let progress = recordAnswer(NO_PROGRESS, 'a', true, day(1));
  progress = recordAnswer(progress, 'a', true, day(2));
  progress = recordAnswer(progress, 'a', false, day(3));
  assert.equal(standingOf(progress, 'a', day(3)), 'due');
  progress = recordAnswer(progress, 'a', true, day(3));
  assert.equal(standingOf(progress, 'a', day(4)), 'due');
});

test('right again on the same day does not count twice', () => {
  const once = recordAnswer(NO_PROGRESS, 'a', true, day(1));
  assert.deepEqual(recordAnswer(once, 'a', true, day(1)), once);
});

test('the last interval repeats', () => {
  let progress = NO_PROGRESS;
  for (let month = 0; month < 12; month += 1) {
    progress = recordAnswer(progress, 'a', true, day(1 + month * 31));
  }
  assert.equal(standingOf(progress, 'a', day(1 + 12 * 31)), 'due');
});

test('studies the most overdue first, then what is new', () => {
  let progress = recordAnswer(NO_PROGRESS, 'later', true, day(3));
  progress = recordAnswer(progress, 'sooner', true, day(1));
  progress = recordAnswer(progress, 'learned', true, day(9));
  const items = ['new', 'learned', 'later', 'sooner'].map(id => ({id}));
  assert.deepEqual(
    studyQueue(items, progress, day(9)).map(({id}) => id),
    ['sooner', 'later', 'new'],
  );
});

test('reads back what it wrote and refuses anything else', () => {
  const progress = recordAnswer(NO_PROGRESS, 'a', true, day(1));
  assert.deepEqual(parseProgress(JSON.stringify(progress)), progress);
  for (const text of [
    '{',
    '[]',
    '{"version":2,"reviews":{},"exams":[]}',
    '{"version":1,"reviews":{"a":{"box":-1,"seenAt":"x"}},"exams":[]}',
  ]) {
    assert.throws(() => parseProgress(text), ProgressFormatError, text);
  }
});
