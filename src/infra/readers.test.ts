import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AttachRolePolicyCommand} from '@aws-sdk/client-iam';
import {CreateQueueCommand, SendMessageCommand} from '@aws-sdk/client-sqs';
import {createAws} from '../floci/aws.ts';
import {IAM_1} from '../labs/iam_1.ts';
import {policyLinks} from './policy.ts';
import {readInfra} from './readers.ts';

test('finds the roles, what their policies say, and the buckets', async () => {
  const aws = createAws('400000000001');
  await IAM_1.setup(aws);
  await aws.iam.send(
    new AttachRolePolicyCommand({
      RoleName: 'report-reader',
      PolicyArn: 'arn:aws:iam::aws:policy/AdministratorAccess',
    }),
  );
  const infra = await readInfra(aws);
  assert.deepEqual(
    infra.map(({kind, name, ...rest}) => ({
      kind,
      name,
      ...('keys' in rest && {keys: rest.keys}),
    })),
    [
      {kind: 'role', name: 'report-reader'},
      {kind: 'bucket', name: 'payroll', keys: ['salaries.csv']},
      {kind: 'bucket', name: 'reports', keys: ['january.csv']},
    ],
  );
  assert.deepEqual(infra[0]?.links, [
    {kind: 'allow', label: 's3:GetObject', to: 'arn:aws:s3:::reports'},
    {kind: 'allow', label: '*', to: '*'},
  ]);
});

test('finds the queues, their messages and where failures go', async () => {
  const aws = createAws('400000000002');
  const deadArn = `arn:aws:sqs:us-east-1:${aws.accountId}:orders-dead`;
  await aws.sqs.send(new CreateQueueCommand({QueueName: 'orders-dead'}));
  const {QueueUrl} = await aws.sqs.send(
    new CreateQueueCommand({
      QueueName: 'orders',
      Attributes: {
        RedrivePolicy: JSON.stringify({
          deadLetterTargetArn: deadArn,
          maxReceiveCount: 3,
        }),
      },
    }),
  );
  const before = (await readInfra(aws)).find(({name}) => name === 'orders');
  await aws.sqs.send(new SendMessageCommand({QueueUrl, MessageBody: 'hi'}));
  const after = (await readInfra(aws)).find(({name}) => name === 'orders');
  assert.ok(before?.kind === 'queue' && after?.kind === 'queue');
  assert.equal(after.waiting, before.waiting + 1);
  assert.deepEqual(after.links, [
    {kind: 'flow', label: 'after 3 receives', to: deadArn},
  ]);
});

test('reads a policy in every shape IAM accepts', () => {
  const document = JSON.stringify({
    Statement: {
      Effect: 'Deny',
      NotAction: ['s3:GetObject', 's3:ListBucket', 's3:PutObject'],
      Resource: ['a', 'b'],
    },
  });
  assert.deepEqual(policyLinks(document), [
    {kind: 'deny', label: 'not s3:GetObject +2', to: 'a'},
    {kind: 'deny', label: 'not s3:GetObject +2', to: 'b'},
  ]);
});
