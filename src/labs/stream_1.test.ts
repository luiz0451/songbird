import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  IncreaseStreamRetentionPeriodCommand,
  UpdateShardCountCommand,
  UpdateStreamModeCommand,
  waitUntilStreamExists,
} from '@aws-sdk/client-kinesis';
import {setTimeout} from 'node:timers/promises';
import {createAws} from '../floci/aws.ts';
import {STREAM_1} from './stream_1.ts';
import {failures} from './testing.ts';

const StreamName = 'clicks';
const [RETENTION, CAPACITY] = STREAM_1.checks.map(({name}) => name);

test('passes with more shards, and setup breaks it again', async () => {
  const aws = createAws('100000000201');
  const {kinesis} = aws;
  await STREAM_1.setup(aws);
  assert.deepEqual(await failures(STREAM_1, aws), [RETENTION, CAPACITY]);
  await kinesis.send(
    new IncreaseStreamRetentionPeriodCommand({
      StreamName,
      RetentionPeriodHours: 72,
    }),
  );
  assert.deepEqual(await failures(STREAM_1, aws), [CAPACITY]);
  await kinesis.send(
    new UpdateShardCountCommand({
      StreamName,
      TargetShardCount: 4,
      ScalingType: 'UNIFORM_SCALING',
    }),
  );
  await setTimeout(500);
  await waitUntilStreamExists(
    {client: kinesis, minDelay: 1, maxDelay: 1, maxWaitTime: 30},
    {StreamName},
  );
  assert.deepEqual(await failures(STREAM_1, aws), []);
  await STREAM_1.setup(aws);
  assert.deepEqual(await failures(STREAM_1, aws), [RETENTION, CAPACITY]);
});

test('on-demand mode is also right', async () => {
  const aws = createAws('100000000202');
  await STREAM_1.setup(aws);
  await aws.kinesis.send(
    new UpdateStreamModeCommand({
      StreamARN: `arn:aws:kinesis:us-east-1:${aws.accountId}:stream/${StreamName}`,
      StreamModeDetails: {StreamMode: 'ON_DEMAND'},
    }),
  );
  assert.deepEqual(await failures(STREAM_1, aws), [RETENTION]);
});
