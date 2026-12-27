import {
  CreateEventSourceMappingCommand,
  CreateFunctionCommand,
  DeleteEventSourceMappingCommand,
  DeleteFunctionCommand,
  GetFunctionCommand,
  ListEventSourceMappingsCommand,
  ResourceNotFoundException,
} from '@aws-sdk/client-lambda';
import {
  GetQueueAttributesCommand,
  SetQueueAttributesCommand,
} from '@aws-sdk/client-sqs';
import type {Aws} from '../floci/aws.ts';
import {policyDocument, putQueue, putRole, queueUrl} from './kit.ts';
import type {Lab} from './lab.ts';

const FunctionName = 'resize-photo';
const QUEUE = 'uploads';
const FAILED = 'uploads-failed';
const TIMEOUT_S = 60;
const CONNECTIONS = 10;
/** A zip with an `index.js` that says every message went well. */
const CODE =
  'UEsDBAoAAAAAAOFpm12riFrKMwAAADMAAAAIAAAAaW5kZXguanNleHBvcnRzLmhhbmRsZXI9YXN5bmMoKT0+KHtiYXRjaEl0ZW1GYWlsdXJlczpbXX0pOwpQSwECHgMKAAAAAADhaZtdq4hayjMAAAAzAAAACAAAAAAAAAABAAAApIEAAAAAaW5kZXguanNQSwUGAAAAAAEAAQA2AAAAWQAAAAAA';

async function mappings({lambda}: Aws) {
  const {EventSourceMappings = []} = await lambda.send(
    new ListEventSourceMappingsCommand({FunctionName}),
  );
  return EventSourceMappings;
}

async function queueAttributes(aws: Aws): Promise<Record<string, string>> {
  const {Attributes = {}} = await aws.sqs.send(
    new GetQueueAttributesCommand({
      QueueUrl: await queueUrl(aws, QUEUE),
      AttributeNames: ['All'],
    }),
  );
  return Attributes;
}

export const LAMBDA_1: Lab = {
  id: 'lambda-1',
  domain: 'performing',
  title: 'The photo that is resized four times',
  brief: `Customers upload photos, and each upload puts a message in the **uploads** queue. The **resize-photo** function takes up to 10 messages at a time. It needs up to 60 seconds, and records each photo in a database that accepts 10 connections.

On a busy day, photos are resized more than once, one broken file holds back nine good ones, and the database refuses connections.

1. A message must stay hidden for at least **six times** the timeout of the function.
2. When one message fails, only that one may come back. After some tries, it goes to the **uploads-failed** queue.
3. At most ten copies of the function may run at the same time.

Press **t** to use the AWS CLI. The timeout of 60 seconds is right. The checks read the configuration and do not run the function.`,
  startCommand:
    "aws lambda list-event-source-mappings --function-name resize-photo --query 'EventSourceMappings[].[UUID,BatchSize,FunctionResponseTypes]'",
  hint: `The time that a message is hidden, and where failures go, are in the queue:

\`aws sqs get-queue-url --queue-name uploads\`

\`aws sqs set-queue-attributes --queue-url URL --attributes 'JSON'\`

\`{"VisibilityTimeout": "360", "RedrivePolicy": "{\\"deadLetterTargetArn\\": \\"ARN\\", \\"maxReceiveCount\\": 5}"}\`

The rest is in the function and in its connection to the queue:

\`aws lambda update-event-source-mapping --uuid ID --function-response-types ReportBatchItemFailures\`

\`aws lambda put-function-concurrency --function-name resize-photo --reserved-concurrent-executions 10\``,
  lesson: `The message was hidden for 30 seconds, and the function took up to 60. SQS gave it to another copy while the first was still working.

**ReportBatchItemFailures** returns only what failed. Without it, one error sends the whole batch back.

Lambda grows until something breaks, and here that is the database. **Reserved concurrency** is a limit, and also a guarantee: no other function can take that part. **Provisioned concurrency** is another thing: copies that are already warm, to avoid the cold start.

The queue holds what waits. That is why a limit does not lose photos. For a relational database with many short connections, the exam also looks for **RDS Proxy**.`,
  docUrl: 'https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html',
  checks: [
    {
      name: 'A message stays hidden while the function works',
      async passes(aws) {
        const {Configuration} = await aws.lambda.send(
          new GetFunctionCommand({FunctionName}),
        );
        const {VisibilityTimeout} = await queueAttributes(aws);
        const timeout = Configuration?.Timeout ?? 0;
        return timeout >= TIMEOUT_S && Number(VisibilityTimeout) >= 6 * timeout;
      },
    },
    {
      name: 'Only what failed comes back',
      passes: async aws =>
        (await mappings(aws)).some(
          ({EventSourceArn, FunctionResponseTypes = []}) =>
            EventSourceArn?.endsWith(`:${QUEUE}`) &&
            FunctionResponseTypes.includes('ReportBatchItemFailures'),
        ),
    },
    {
      name: 'What keeps failing goes to uploads-failed',
      passes: async aws =>
        !!(await queueAttributes(aws))['RedrivePolicy']?.includes(
          `:${FAILED}"`,
        ),
    },
    {
      name: 'The database gets at most 10 connections',
      async passes({lambda}) {
        const {Concurrency} = await lambda.send(
          new GetFunctionCommand({FunctionName}),
        );
        const limit = Concurrency?.ReservedConcurrentExecutions ?? Infinity;
        return limit > 0 && limit <= CONNECTIONS;
      },
    },
  ],
  async setup(aws) {
    const {lambda, sqs, accountId} = aws;
    try {
      for (const {UUID} of await mappings(aws)) {
        await lambda.send(new DeleteEventSourceMappingCommand({UUID}));
      }
      await lambda.send(new DeleteFunctionCommand({FunctionName}));
    } catch (error) {
      if (!(error instanceof ResourceNotFoundException)) throw error;
    }
    await putQueue(aws, FAILED);
    const QueueUrl = await putQueue(aws, QUEUE);
    await sqs.send(
      new SetQueueAttributesCommand({
        QueueUrl,
        // The defect: half of what the function may need.
        Attributes: {VisibilityTimeout: '30'},
      }),
    );
    const queueArn = `arn:aws:sqs:us-east-1:${accountId}:${QUEUE}`;
    await putRole(aws, FunctionName, {
      'take-uploads': policyDocument({
        Effect: 'Allow',
        Action: [
          'sqs:ReceiveMessage',
          'sqs:DeleteMessage',
          'sqs:GetQueueAttributes',
        ],
        Resource: queueArn,
      }),
    });
    await lambda.send(
      new CreateFunctionCommand({
        FunctionName,
        Runtime: 'nodejs24.x',
        Handler: 'index.handler',
        Role: `arn:aws:iam::${accountId}:role/${FunctionName}`,
        Timeout: TIMEOUT_S,
        Code: {ZipFile: Buffer.from(CODE, 'base64')},
      }),
    );
    await lambda.send(
      new CreateEventSourceMappingCommand({
        FunctionName,
        EventSourceArn: queueArn,
        BatchSize: 10,
      }),
    );
  },
};
