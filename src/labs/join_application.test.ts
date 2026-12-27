import assert from 'node:assert/strict';
import {after, test} from 'node:test';
import {
  PutScalingPolicyCommand,
  UpdateAutoScalingGroupCommand,
} from '@aws-sdk/client-auto-scaling';
import {CreateEventSourceMappingCommand} from '@aws-sdk/client-lambda';
import {ChangeResourceRecordSetsCommand} from '@aws-sdk/client-route-53';
import {SubscribeCommand} from '@aws-sdk/client-sns';
import {SetQueueAttributesCommand} from '@aws-sdk/client-sqs';
import {createAws, type Aws} from '../floci/aws.ts';
import {JOIN_APPLICATION} from './join_application.ts';
import {distributionOf, putZone, queueUrl} from './kit.ts';
import {failures} from './testing.ts';

const AWS = createAws('100000000244');
const FILTERED = createAws('100000000245');
after(() =>
  Promise.all(
    [AWS, FILTERED].map(async aws => JOIN_APPLICATION.teardown?.(aws)),
  ),
);

const ALL = JOIN_APPLICATION.checks.map(({name}) => name);
const [SITE, SERVERS, WAITS, TAKES, HIDDEN, KEPT] = ALL;

function arn({accountId}: Aws, service: string, name: string): string {
  return `arn:aws:${service}:us-east-1:${accountId}:${name}`;
}

async function subscribe(aws: Aws, filter?: string): Promise<void> {
  await aws.sns.send(
    new SubscribeCommand({
      TopicArn: arn(aws, 'sns', 'orders-placed'),
      Protocol: 'sqs',
      Endpoint: arn(aws, 'sqs', 'invoices'),
      ...(filter && {Attributes: {FilterPolicy: filter}}),
    }),
  );
}

test('each part is connected alone, and setup breaks them again', async () => {
  await JOIN_APPLICATION.setup(AWS);
  assert.deepEqual(await failures(JOIN_APPLICATION, AWS), ALL);

  const site = await distributionOf(AWS, `site of the shop ${AWS.accountId}`);
  await AWS.route53.send(
    new ChangeResourceRecordSetsCommand({
      HostedZoneId: await putZone(AWS, 'shop.example.'),
      ChangeBatch: {
        Changes: [
          {
            Action: 'UPSERT',
            ResourceRecordSet: {
              Name: 'www.shop.example',
              Type: 'A',
              AliasTarget: {
                HostedZoneId: 'Z2FDTNDATAQYW2',
                DNSName: site?.DomainName,
                EvaluateTargetHealth: false,
              },
            },
          },
        ],
      },
    }),
  );
  assert.deepEqual(await failures(JOIN_APPLICATION, AWS), ALL.slice(1));

  const AutoScalingGroupName = 'web';
  await AWS.scaling.send(
    new UpdateAutoScalingGroupCommand({AutoScalingGroupName, MaxSize: 8}),
  );
  await AWS.scaling.send(
    new PutScalingPolicyCommand({
      AutoScalingGroupName,
      PolicyName: 'cpu',
      PolicyType: 'TargetTrackingScaling',
      TargetTrackingConfiguration: {
        PredefinedMetricSpecification: {
          PredefinedMetricType: 'ASGAverageCPUUtilization',
        },
        TargetValue: 60,
      },
    }),
  );
  await subscribe(AWS);
  assert.deepEqual(await failures(JOIN_APPLICATION, AWS), [
    TAKES,
    HIDDEN,
    KEPT,
  ]);

  await AWS.lambda.send(
    new CreateEventSourceMappingCommand({
      FunctionName: 'make-invoice',
      EventSourceArn: arn(AWS, 'sqs', 'invoices'),
    }),
  );
  await AWS.sqs.send(
    new SetQueueAttributesCommand({
      QueueUrl: await queueUrl(AWS, 'invoices'),
      Attributes: {
        VisibilityTimeout: '180',
        RedrivePolicy: JSON.stringify({
          deadLetterTargetArn: arn(AWS, 'sqs', 'invoices-failed'),
          maxReceiveCount: 5,
        }),
      },
    }),
  );
  assert.deepEqual(await failures(JOIN_APPLICATION, AWS), []);

  await JOIN_APPLICATION.setup(AWS);
  assert.deepEqual(await failures(JOIN_APPLICATION, AWS), ALL);
});

test('a subscription that filters orders is not enough', async () => {
  await JOIN_APPLICATION.setup(FILTERED);
  await subscribe(FILTERED, '{"kind": ["physical"]}');
  const failed = await failures(JOIN_APPLICATION, FILTERED);
  assert.ok(failed.includes(WAITS ?? ''));
  assert.ok(failed.includes(SITE ?? '') && failed.includes(SERVERS ?? ''));
});
