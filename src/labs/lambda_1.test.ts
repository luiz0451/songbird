import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  ListEventSourceMappingsCommand,
  PutFunctionConcurrencyCommand,
  UpdateEventSourceMappingCommand,
  UpdateFunctionConfigurationCommand,
} from '@aws-sdk/client-lambda';
import {SetQueueAttributesCommand} from '@aws-sdk/client-sqs';
import {queueUrl} from './kit.ts';
import {createAws} from '../floci/aws.ts';
import {LAMBDA_1} from './lambda_1.ts';
import {failures} from './testing.ts';

const FunctionName = 'resize-photo';
const ALL = LAMBDA_1.checks.map(({name}) => name);

test('passes when repaired, and setup breaks it again', async () => {
  const aws = createAws('100000000121');
  const {lambda, sqs} = aws;
  await LAMBDA_1.setup(aws);
  assert.deepEqual(await failures(LAMBDA_1, aws), ALL);

  await sqs.send(
    new SetQueueAttributesCommand({
      QueueUrl: await queueUrl(aws, 'uploads'),
      Attributes: {
        VisibilityTimeout: '360',
        RedrivePolicy: JSON.stringify({
          deadLetterTargetArn: `arn:aws:sqs:us-east-1:${aws.accountId}:uploads-failed`,
          maxReceiveCount: 5,
        }),
      },
    }),
  );
  const {EventSourceMappings = []} = await lambda.send(
    new ListEventSourceMappingsCommand({FunctionName}),
  );
  await lambda.send(
    new UpdateEventSourceMappingCommand({
      UUID: EventSourceMappings[0]?.UUID,
      FunctionResponseTypes: ['ReportBatchItemFailures'],
    }),
  );
  await lambda.send(
    new PutFunctionConcurrencyCommand({
      FunctionName,
      ReservedConcurrentExecutions: 10,
    }),
  );
  assert.deepEqual(await failures(LAMBDA_1, aws), []);

  // A function with less time than the photo needs is not a repair.
  await lambda.send(
    new UpdateFunctionConfigurationCommand({FunctionName, Timeout: 5}),
  );
  assert.deepEqual(await failures(LAMBDA_1, aws), ALL.slice(0, 1));

  await LAMBDA_1.setup(aws);
  assert.deepEqual(await failures(LAMBDA_1, aws), ALL);
});
