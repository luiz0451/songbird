import assert from 'node:assert/strict';
import {afterEach, test} from 'node:test';
import {PutRolePolicyCommand} from '@aws-sdk/client-iam';
import {SetQueueAttributesCommand} from '@aws-sdk/client-sqs';
import {createAws, type Aws} from '../floci/aws.ts';
import {readInfra} from '../infra/readers.ts';
import {policyDocument, queueUrl} from './kit.ts';
import {SHOP_1} from './shop_1.ts';
import {deployEdited, failures} from './testing.ts';

const BROKEN = createAws('100000000011');
const REPAIRED = createAws('100000000012');
const BY_TEMPLATE = createAws('100000000013');

/** Floci ends an instance only after it has started, so few may run at once. */
afterEach(() =>
  Promise.all(
    [BROKEN, REPAIRED, BY_TEMPLATE].map(async aws => SHOP_1.teardown?.(aws)),
  ),
);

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
  assert.deepEqual(await failures(SHOP_1, BROKEN), [
    NO_ORDERS,
    NO_DEAD_LETTERS,
  ]);
});

test('passes when repaired, and setup breaks it again', async () => {
  await SHOP_1.setup(REPAIRED);
  await repair(REPAIRED, 5);
  assert.deepEqual(await failures(SHOP_1, REPAIRED), [NO_DEAD_LETTERS]);
  await repair(REPAIRED, 3);
  assert.deepEqual(await failures(SHOP_1, REPAIRED), []);
  // The broken order of the scenario went with the ones of the checks.
  const queues = (await readInfra(REPAIRED)).flatMap(item =>
    item.kind === 'queue' ? [[item.name, item.waiting]] : [],
  );
  assert.deepEqual(queues, [
    ['orders', 0],
    ['orders-dead', 1],
  ]);
  await SHOP_1.setup(REPAIRED);
  assert.deepEqual(await failures(SHOP_1, REPAIRED), [
    NO_ORDERS,
    NO_DEAD_LETTERS,
  ]);
});

test('passes when repaired in the template', async () => {
  await SHOP_1.setup(BY_TEMPLATE);
  await deployEdited(
    SHOP_1,
    BY_TEMPLATE,
    [
      '      QueueName: orders\n',
      `      QueueName: orders
      RedrivePolicy:
        deadLetterTargetArn: !GetAtt FailedOrders.Arn
        maxReceiveCount: 3
`,
    ],
    [
      '!Sub arn:aws:sqs:${AWS::Region}:${AWS::AccountId}:order',
      '!GetAtt Orders.Arn',
    ],
  );
  assert.deepEqual(await failures(SHOP_1, BY_TEMPLATE), []);
  await SHOP_1.setup(BY_TEMPLATE);
  assert.deepEqual(await failures(SHOP_1, BY_TEMPLATE), [
    NO_ORDERS,
    NO_DEAD_LETTERS,
  ]);
});
