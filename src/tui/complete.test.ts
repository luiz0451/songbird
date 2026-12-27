import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyOptions, complete} from './complete.ts';

test('one option completes the word and goes to the next', () => {
  assert.deepEqual(applyOptions('aws iam get-role --ro', ['--role-name']), {
    command: 'aws iam get-role --role-name ',
    before: 'aws iam get-role ',
    options: [],
  });
});

test('several options complete what they share', () => {
  const options = ['get-role', 'get-role-policy'];
  assert.deepEqual(applyOptions('aws iam get-r', options), {
    command: 'aws iam get-role',
    before: 'aws iam ',
    options,
  });
});

test('without options, or with unrelated ones, the command stays', () => {
  assert.equal(applyOptions('aws iam zzz', []).command, 'aws iam zzz');
  assert.equal(
    applyOptions('aws iam zzz', ['get-role']).command,
    'aws iam zzz',
  );
});

test('asks the real AWS CLI', async () => {
  const {command} = await complete('aws iam get-role-pol', process.env);
  assert.equal(command, 'aws iam get-role-policy ');
});
