import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {Topic} from '../content/content.ts';
import {NO_PROGRESS, recordAnswer} from './progress.ts';
import {currentTopic, stepsOf} from './track.ts';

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

const ALL_RIGHT = {
  'a-q1': true,
  a: true,
  'a-lab': true,
  'a-q2': true,
  'a-card': true,
};

test('a wrong first try still counts as tried, and comes back in practice', () => {
  assert.deepEqual(done(NO_PROGRESS), []);
  const progress = answer({'a-q1': false, 'a-q2': true});
  assert.deepEqual(done(progress), ['probe']);
  const practice = stepsOf(topic('a'), progress).find(
    ({kind}) => kind === 'practice',
  );
  assert.deepEqual(practice?.ids, ['a-q1', 'a-q2']);
});

test('the track goes to the next topic, and back after a mistake', () => {
  const topics = [topic('a'), topic('b')];
  assert.equal(currentTopic(topics, NO_PROGRESS)?.id, 'a');
  assert.equal(currentTopic(topics, answer(ALL_RIGHT))?.id, 'b');
  const mistaken = answer({...ALL_RIGHT, 'a-q2': false});
  assert.equal(currentTopic(topics, mistaken)?.id, 'a');
});

test('with everything done, the last topic stays open to read again', () => {
  assert.equal(currentTopic([topic('a')], answer(ALL_RIGHT))?.id, 'a');
  assert.equal(currentTopic([], NO_PROGRESS), undefined);
});
