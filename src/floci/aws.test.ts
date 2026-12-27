import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {test} from 'node:test';
import {promisify} from 'node:util';
import {localAwsEnv} from './aws.ts';

test('commands keep nothing that could reach a real account', () => {
  const env = localAwsEnv(
    {accountId: '000000000000'},
    {
      PATH: '/bin',
      AWS_PROFILE: 'work',
      AWS_SESSION_TOKEN: 'real',
      AWS_ENDPOINT_URL_S3: 'https://s3.amazonaws.com',
      https_proxy: 'http://proxy.work',
    },
  );
  assert.deepEqual(env, {
    PATH: '/bin',
    AWS_ENDPOINT_URL: 'http://127.0.0.1:4566',
    AWS_DEFAULT_REGION: 'us-east-1',
    AWS_ACCESS_KEY_ID: '000000000000',
    AWS_SECRET_ACCESS_KEY: 'test',
    AWS_PAGER: '',
    AWS_CONFIG_FILE: '/dev/null',
    AWS_SHARED_CREDENTIALS_FILE: '/dev/null',
    HTTPS_PROXY: 'http://127.0.0.1:9',
    HTTP_PROXY: 'http://127.0.0.1:9',
    NO_PROXY: '127.0.0.1,localhost',
  });
});

test('a command that ignores the local endpoint reaches nothing', async () => {
  // What version 1 of the AWS CLI does with SQS.
  const env = {
    ...localAwsEnv({accountId: '000000000000'}, process.env),
    AWS_ENDPOINT_URL: undefined,
    AWS_MAX_ATTEMPTS: '1',
  };
  await assert.rejects(
    promisify(execFile)('aws', ['sqs', 'list-queues'], {env}),
    /Failed to connect to proxy/,
  );
});
