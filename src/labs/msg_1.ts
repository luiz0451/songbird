import {randomUUID} from 'node:crypto';
import {setTimeout} from 'node:timers/promises';
import {
  CreateTopicCommand,
  ListSubscriptionsByTopicCommand,
  PublishCommand,
  SubscribeCommand,
  UnsubscribeCommand,
} from '@aws-sdk/client-sns';
import {
  DeleteMessageCommand,
  ReceiveMessageCommand,
  SetQueueAttributesCommand,
} from '@aws-sdk/client-sqs';
import type {Aws} from '../floci/aws.ts';
import {policyDocument, putQueue, queueUrl} from './kit.ts';
import type {Check, Lab} from './lab.ts';

const TOPIC = 'orders-placed';
const QUEUES = ['billing', 'shipping'];
const TRIES = 8;
const PAUSE_MS = 100;

function topicArn(accountId: string): string {
  return `arn:aws:sns:us-east-1:${accountId}:${TOPIC}`;
}

/** Takes the message out if it is there, so that no check leaves one behind. */
async function takes({sqs}: Aws, url: string, id: string): Promise<boolean> {
  const {Messages = []} = await sqs.send(
    new ReceiveMessageCommand({
      QueueUrl: url,
      MaxNumberOfMessages: 10,
      VisibilityTimeout: 0,
    }),
  );
  const found = Messages.find(({Body}) => Body?.includes(id));
  if (!found) return false;
  const {ReceiptHandle} = found;
  await sqs.send(new DeleteMessageCommand({QueueUrl: url, ReceiptHandle}));
  return true;
}

/** Publishes one order and tells which queues got it. */
async function deliver(aws: Aws, kind: string): Promise<Set<string>> {
  const id = randomUUID();
  await aws.sns.send(
    new PublishCommand({
      TopicArn: topicArn(aws.accountId),
      Message: JSON.stringify({order: id}),
      MessageAttributes: {kind: {DataType: 'String', StringValue: kind}},
    }),
  );
  const reached = new Set<string>();
  for (let tries = 0; tries < TRIES; tries++) {
    for (const name of QUEUES) {
      if (await takes(aws, await queueUrl(aws, name), id)) reached.add(name);
    }
    if (reached.size === QUEUES.length) break;
    await setTimeout(PAUSE_MS);
  }
  return reached;
}

function expectDelivery(
  name: string,
  kind: string,
  queues: readonly string[],
): Check {
  return {
    name,
    async passes(aws) {
      const reached = await deliver(aws, kind);
      return QUEUES.every(item => reached.has(item) === queues.includes(item));
    },
  };
}

export const MSG_1: Lab = {
  id: 'msg-1',
  domain: 'resilient',
  title: 'The order that nobody ships',
  brief: `When a customer buys, the checkout publishes one message to the **orders-placed** topic in Amazon SNS. The **billing** queue gets it. The shipping team made a **shipping** queue, and it is always empty.

Some products are digital, such as a recipe book. They are paid for and never shipped. Each message has an attribute called \`kind\`, which is \`physical\` or \`digital\`.

1. An order of a physical product must reach **billing** and **shipping**.
2. An order of a digital product must reach **billing** only.
3. The checkout does not change: it publishes one message, and knows no queue.

Press **t** to use the AWS CLI. The checks publish real orders.`,
  startCommand:
    "aws sns list-subscriptions --query 'Subscriptions[].[TopicArn,Endpoint]'",
  hint: `Each queue has its own subscription to the topic:

\`aws sns subscribe --topic-arn TOPIC --protocol sqs --notification-endpoint QUEUE_ARN\`

A subscription can have a filter, and the topic drops what does not match:

\`aws sns set-subscription-attributes --subscription-arn ARN --attribute-name FilterPolicy --attribute-value '{"kind": ["physical"]}'\``,
  lesson: `This is a **fan-out**: one topic, and one queue for each consumer. Each one works at its own pace, and one that is down finds its messages in the queue later. With only a queue, the two teams would take messages **from each other**.

The filter is in the subscription. Without it, the shipping code would receive, pay for and throw away each digital order.

In AWS, the queue also needs a policy that lets the topic send to it. It is already there in this lab, and Floci would deliver without it.

On the exam: one consumer for each message is a **queue**. Many for the same message is a **topic**. Choosing by the content of events, or from many sources, is **EventBridge**. Steps in order, with waits and retries, is **Step Functions**.`,
  docUrl:
    'https://docs.aws.amazon.com/sns/latest/dg/sns-sqs-as-subscriber.html',
  checks: [
    expectDelivery('A physical order reaches both', 'physical', QUEUES),
    expectDelivery('A digital order is not shipped', 'digital', ['billing']),
  ],
  async setup(aws) {
    const {sns, sqs, accountId} = aws;
    const {TopicArn} = await sns.send(new CreateTopicCommand({Name: TOPIC}));
    const {Subscriptions = []} = await sns.send(
      new ListSubscriptionsByTopicCommand({TopicArn}),
    );
    for (const {SubscriptionArn} of Subscriptions) {
      await sns.send(new UnsubscribeCommand({SubscriptionArn}));
    }
    const arnOf = (queue: string) =>
      `arn:aws:sqs:us-east-1:${accountId}:${queue}`;
    for (const name of QUEUES) {
      const url = await putQueue(aws, name);
      await sqs.send(
        new SetQueueAttributesCommand({
          QueueUrl: url,
          Attributes: {
            Policy: policyDocument({
              Effect: 'Allow',
              Principal: {Service: 'sns.amazonaws.com'},
              Action: 'sqs:SendMessage',
              Resource: arnOf(name),
              Condition: {ArnEquals: {'aws:SourceArn': topicArn(accountId)}},
            }),
          },
        }),
      );
    }
    // The defect: only one of the two.
    await sns.send(
      new SubscribeCommand({
        TopicArn,
        Protocol: 'sqs',
        Endpoint: arnOf('billing'),
      }),
    );
  },
};
