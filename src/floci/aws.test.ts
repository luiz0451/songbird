import assert from 'node:assert/strict';
import {test} from 'node:test';
import {localAwsEnv} from './aws.ts';

test('commands keep nothing that could reach a real account', () => {
  const env = localAwsEnv(
    {accountId: '000000000000'},
    {
      PATH: '/bin',
      AWS_PROFILE: 'work',
      AWS_SESSION_TOKEN: 'real',
      AWS_ENDPOINT_URL_S3: 'https://s3.amazonaws.com',
    },
  );
  assert.deepEqual(env, {
    PATH: '/bin',
    AWS_ENDPOINT_URL: 'http://127.0.0.1:4566',
    AWS_DEFAULT_REGION: 'us-east-1',
    AWS_ACCESS_KEY_ID: '000000000000',
    AWS_SECRET_ACCESS_KEY: 'test',
    AWS_PAGER: '',
  });
});
