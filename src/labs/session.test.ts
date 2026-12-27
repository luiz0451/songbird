import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createAws} from '../floci/aws.ts';
import type {Check, Lab} from './lab.ts';
import {LabSession} from './session.ts';

const AWS = createAws('200000000001');

function labWith(checks: Check[], setup = async () => {}): Lab {
  return {
    id: 'x',
    domain: 'secure',
    title: '',
    brief: '',
    startCommand: '',
    hint: '',
    lesson: '',
    docUrl: '',
    checks,
    setup,
  };
}

test('reports each result as soon as its check ends', async () => {
  const session = new LabSession(
    labWith([
      {name: 'a', passes: async () => true},
      {name: 'b', passes: async () => false},
    ]),
    AWS,
  );
  const seen: string[] = [];
  session.subscribe(({phase, results}) => {
    seen.push(`${phase} ${results.map(result => result ?? '-').join()}`);
  });
  await session.prepare();
  await session.check();
  assert.deepEqual(seen, [
    'preparing -,-',
    'ready -,-',
    'checking -,-',
    'checking true,-',
    'checking true,false',
    'checked true,false',
  ]);
});

test('ignores a second action while one is running', async () => {
  let runs = 0;
  const session = new LabSession(
    labWith([
      {
        name: 'a',
        passes: async () => {
          runs += 1;
          return true;
        },
      },
    ]),
    AWS,
  );
  await session.prepare();
  await Promise.all([session.check(), session.check()]);
  assert.equal(runs, 1);
});

test('an error is a failure of the lab, not a wrong answer', async () => {
  const error = new Error('Floci is down');
  const session = new LabSession(
    labWith([], () => Promise.reject(error)),
    AWS,
  );
  await session.prepare();
  assert.equal(session.state.phase, 'failed');
  assert.equal(session.state.error, error);
});

test('does not check a lab that was not prepared', async () => {
  const session = new LabSession(
    labWith([], () => Promise.reject(new Error('Floci is down'))),
    AWS,
  );
  await session.prepare();
  await session.check();
  assert.equal(session.state.phase, 'failed');
});
