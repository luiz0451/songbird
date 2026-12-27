import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {Block, Topic} from '../content/content.ts';
import {NO_PROGRESS, recordAnswer} from './progress.ts';
import {currentStop, stepsOf, stopsOf} from './track.ts';

const NOW = new Date(Date.UTC(2027, 0, 1, 12));

function topic(id: string): Topic {
  return {
    id,
    tasks: ['4.4'],
    title: id,
    note: '',
    sources: [],
    probe: [`${id}-q1`],
    lab: `${id}-lab`,
    practice: [`${id}-q2`],
    cards: [`${id}-card`],
  };
}

function answer(rights: Readonly<Record<string, boolean>>) {
  return Object.entries(rights).reduce(
    (progress, [id, isRight]) => recordAnswer(progress, id, isRight, NOW),
    NO_PROGRESS,
  );
}

const done = (progress: typeof NO_PROGRESS) =>
  stepsOf(topic('a'), progress)
    .filter(({isDone}) => isDone)
    .map(({kind}) => kind);

test('a wrong first try still counts as tried, and comes back in practice', () => {
  assert.deepEqual(done(NO_PROGRESS), []);
  const progress = answer({'a-q1': false, 'a-q2': true});
  assert.deepEqual(done(progress), ['probe']);
  const practice = stepsOf(topic('a'), progress).find(
    ({kind}) => kind === 'practice',
  );
  assert.deepEqual(practice?.ids, ['a-q1', 'a-q2']);
});

const BLOCKS: readonly Block[] = [
  {title: 'One', topics: ['a', 'b'], lab: 'join'},
  {title: 'Two', topics: ['c'], lab: 'last'},
];

function whereIs(progress: typeof NO_PROGRESS) {
  const topics = ['a', 'b', 'c'].map(topic);
  return currentStop(stopsOf(BLOCKS, topics, progress))?.id;
}

function allRight(...ids: readonly string[]) {
  return Object.fromEntries(
    ids.flatMap(id => [
      [id, true],
      ...['q1', 'lab', 'q2', 'card'].map(part => [`${id}-${part}`, true]),
    ]),
  );
}

test('the track goes to the next topic, and back after a mistake', () => {
  assert.equal(whereIs(NO_PROGRESS), 'a');
  assert.equal(whereIs(answer(allRight('a'))), 'b');
  assert.equal(whereIs(answer({...allRight('a'), 'a-q2': false})), 'a');
});

test('a block ends with its lab, and then comes the next block', () => {
  const both = allRight('a', 'b');
  assert.equal(whereIs(answer(both)), 'join');
  assert.equal(whereIs(answer({...both, join: true})), 'c');
});

test('with everything done, the last place stays open', () => {
  const all = {...allRight('a', 'b', 'c'), join: true, last: true};
  assert.equal(whereIs(answer(all)), 'last');
  assert.equal(currentStop([]), undefined);
});

test('a step says how much of it is done', () => {
  const steps = stepsOf(topic('a'), answer({'a-q1': true}));
  const practice = steps.find(({kind}) => kind === 'practice');
  assert.deepEqual([practice?.done, practice?.ids.length], [1, 2]);
});
