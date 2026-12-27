import assert from 'node:assert/strict';
import {after, test} from 'node:test';
import {PutRolePolicyCommand} from '@aws-sdk/client-iam';
import {SetQueueAttributesCommand} from '@aws-sdk/client-sqs';
import {createAws, type Aws} from '../floci/aws.ts';
import {readInfra} from '../infra/readers.ts';
import {policyDocument, queueUrl} from './kit.ts';
import {SHOP_1} from './shop_1.ts';

const BROKEN = createAws('100000000011');
const REPAIRED = createAws('100000000012');

after(async () => {
  for (const aws of [BROKEN, REPAIRED]) await SHOP_1.teardown?.(aws);
});

/** One at a time, as in the program: the checks share the queues. */
async function failures(aws: Aws): Promise<string[]> {
  const failed: string[] = [];
  for (const check of SHOP_1.checks) {
    if (!(await check.passes(aws))) failed.push(check.name);
  }
  return failed;
}

async function repair(aws: Aws, maxReceiveCount: number): Promise<void> {
  const arnOf = (queue: string) =>
    `arn:aws:sqs:us-east-1:${aws.accountId}:${queue}`;
  await aws.iam.send(
    new PutRolePolicyCommand({
      RoleName: 'shop-web',
      PolicyName: 'shop',
      PolicyDocument: policyDocument(
        {
          Effect: 'Allow',
          Action: 's3:GetObject',
          Resource: 'arn:aws:s3:::catalog/*',
        },
        {
          Effect: 'Allow',
          Action: 'sqs:SendMessage',
          Resource: arnOf('orders'),
        },
      ),
    }),
  );
  await aws.sqs.send(
    new SetQueueAttributesCommand({
      QueueUrl: await queueUrl(aws, 'orders'),
      Attributes: {
        RedrivePolicy: JSON.stringify({
          deadLetterTargetArn: arnOf('orders-dead'),
          maxReceiveCount,
        }),
      },
    }),
  );
}

const NO_ORDERS = 'The web server sends orders';
const NO_DEAD_LETTERS = '3 failures send an order to orders-dead';

test('starts broken: orders do not arrive and failures never leave', async () => {
  await SHOP_1.setup(BROKEN);
  assert.deepEqual(await failures(BROKEN), [NO_ORDERS, NO_DEAD_LETTERS]);
});

test('passes when repaired, and setup breaks it again', async () => {
  await SHOP_1.setup(REPAIRED);
  await repair(REPAIRED, 5);
  assert.deepEqual(await failures(REPAIRED), [NO_DEAD_LETTERS]);
  await repair(REPAIRED, 3);
  assert.deepEqual(await failures(REPAIRED), []);
  // The broken order of the scenario went with the ones of the checks.
  const queues = (await readInfra(REPAIRED)).flatMap(item =>
    item.kind === 'queue' ? [[item.name, item.waiting]] : [],
  );
  assert.deepEqual(queues, [
    ['orders', 0],
    ['orders-dead', 1],
  ]);
  await SHOP_1.setup(REPAIRED);
  assert.deepEqual(await failures(REPAIRED), [NO_ORDERS, NO_DEAD_LETTERS]);
});
