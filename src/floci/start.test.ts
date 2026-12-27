import assert from 'node:assert/strict';
import {test} from 'node:test';
import {FlociStartError, startFloci} from './start.ts';

test('without Docker it says where to get it', () => {
  assert.throws(() => {
    startFloci({PATH: '/nowhere'});
  }, new FlociStartError('Songbird needs Docker: https://docs.docker.com/get-started/get-docker/'));
});

test('starting again keeps what is running', () => {
  startFloci(process.env);
  startFloci(process.env);
});
