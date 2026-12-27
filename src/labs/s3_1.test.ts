import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  PutBucketLifecycleConfigurationCommand,
  type LifecycleRule,
} from '@aws-sdk/client-s3';
import {createAws, type Aws} from '../floci/aws.ts';
import {S3_1} from './s3_1.ts';
import {failures} from './testing.ts';

const [ACCESS, ARCHIVE, , VERSIONS, INVOICES] = S3_1.checks.map(
  ({name}) => name,
);

const LOGS: LifecycleRule = {
  ID: 'logs',
  Status: 'Enabled',
  Filter: {Prefix: 'logs/'},
  Transitions: [
    {Days: 30, StorageClass: 'STANDARD_IA'},
    {Days: 90, StorageClass: 'GLACIER'},
  ],
  Expiration: {Days: 365},
  NoncurrentVersionExpiration: {NoncurrentDays: 30},
};

function putRules({s3}: Aws, ...Rules: LifecycleRule[]): Promise<unknown> {
  return s3.send(
    new PutBucketLifecycleConfigurationCommand({
      Bucket: 'archive',
      LifecycleConfiguration: {Rules},
    }),
  );
}

test('passes with a rule for the logs, and setup breaks it again', async () => {
  const aws = createAws('100000000061');
  const start = [ACCESS, ARCHIVE, VERSIONS, INVOICES];
  await S3_1.setup(aws);
  assert.deepEqual(await failures(S3_1, aws), start);
  await putRules(aws, LOGS);
  assert.deepEqual(await failures(S3_1, aws), []);
  await putRules(aws, {...LOGS, Filter: {Prefix: ''}});
  assert.deepEqual(await failures(S3_1, aws), [INVOICES]);
  await S3_1.setup(aws);
  assert.deepEqual(await failures(S3_1, aws), start);
});
