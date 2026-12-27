import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  SetSubscriptionAttributesCommand,
  SubscribeCommand,
} from '@aws-sdk/client-sns';
import {createAws} from '../floci/aws.ts';
import {MSG_1} from './msg_1.ts';
import {failures} from './testing.ts';

const [PHYSICAL, DIGITAL] = MSG_1.checks.map(({name}) => name);

test('passes with a filtered subscription, and setup breaks it again', async () => {
  const aws = createAws('100000000111');
  await MSG_1.setup(aws);
  assert.deepEqual(await failures(MSG_1, aws), [PHYSICAL]);

  const {SubscriptionArn} = await aws.sns.send(
    new SubscribeCommand({
      TopicArn: `arn:aws:sns:us-east-1:${aws.accountId}:orders-placed`,
      Protocol: 'sqs',
      Endpoint: `arn:aws:sqs:us-east-1:${aws.accountId}:shipping`,
      ReturnSubscriptionArn: true,
    }),
  );
  assert.deepEqual(await failures(MSG_1, aws), [DIGITAL]);

  await aws.sns.send(
    new SetSubscriptionAttributesCommand({
      SubscriptionArn,
      AttributeName: 'FilterPolicy',
      AttributeValue: JSON.stringify({kind: ['physical']}),
    }),
  );
  assert.deepEqual(await failures(MSG_1, aws), []);

  await MSG_1.setup(aws);
  assert.deepEqual(await failures(MSG_1, aws), [PHYSICAL]);
});
