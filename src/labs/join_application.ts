import {
  CreateDistributionCommand,
  type DistributionSummary,
} from '@aws-sdk/client-cloudfront';
import {DescribePoliciesCommand} from '@aws-sdk/client-auto-scaling';
import {GetFunctionCommand} from '@aws-sdk/client-lambda';
import {ChangeResourceRecordSetsCommand} from '@aws-sdk/client-route-53';
import {
  CreateTopicCommand,
  GetSubscriptionAttributesCommand,
  ListSubscriptionsByTopicCommand,
  UnsubscribeCommand,
} from '@aws-sdk/client-sns';
import {
  GetQueueAttributesCommand,
  SetQueueAttributesCommand,
} from '@aws-sdk/client-sqs';
import {randomUUID} from 'node:crypto';
import type {Aws} from '../floci/aws.ts';
import {
  addressRecords,
  distributionOf,
  mappingsOf,
  policyDocument,
  putFunction,
  putGroup,
  putQueue,
  putRole,
  putZone,
  queueUrl,
  readGroup,
  removeGroup,
} from './kit.ts';
import type {Lab} from './lab.ts';

const TOPIC = 'orders-placed';
const QUEUE = 'invoices';
const FAILED = 'invoices-failed';
const FUNCTION = 'make-invoice';
const TIMEOUT_S = 30;
const SERVERS = 'web';
const ZONE = 'shop.example.';
const SITE = `www.${ZONE}`;
/** Every alias to CloudFront has this hosted zone, in every account. */
const CLOUDFRONT_ZONE = 'Z2FDTNDATAQYW2';
/** Managed policies of AWS: nothing is cached, and everything is passed on. */
const CACHING_DISABLED = '4135ea2d-6df8-44a3-9df3-4b5a84be39ad';
const ALL_VIEWER = '216adef6-5c7f-47e4-b989-5492eafa07d3';

function commentOf({accountId}: Aws): string {
  return `site of the shop ${accountId}`;
}

function siteOf(aws: Aws): Promise<DistributionSummary | undefined> {
  return distributionOf(aws, commentOf(aws));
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

function topicArn({accountId}: Aws): string {
  return `arn:aws:sns:us-east-1:${accountId}:${TOPIC}`;
}

async function subscriptionsOf(aws: Aws) {
  const {Subscriptions = []} = await aws.sns.send(
    new ListSubscriptionsByTopicCommand({TopicArn: topicArn(aws)}),
  );
  return Subscriptions;
}

export const JOIN_APPLICATION: Lab = {
  id: 'join-application',
  domain: 'resilient',
  title: 'The sale that starts tomorrow',
  brief: `This lab joins the topics of **Applications**. Tomorrow is the biggest sale of the year. This is the path of a customer and of an order:

\`\`\`text
www.shop.example --> CloudFront --> web servers --> orders-placed topic
                                                         |
                    make-invoice function <-- invoices queue
\`\`\`

Every part exists. Several were never connected, and the ones that are would not survive the sale.

1. **${SITE.slice(0, -1)}** still answers with the address of one server. It must lead to the CloudFront distribution, with an **alias** record.
2. The **${SERVERS}** Auto Scaling group must go up to **8** servers, and keep the average CPU near **60%** by itself.
3. Every order published to **${TOPIC}** must wait in the **${QUEUE}** queue.
4. The **${FUNCTION}** function must take the orders from that queue. An order must stay hidden for **six times** the timeout of the function, which is ${TIMEOUT_S} seconds.
5. An order that keeps failing must go to the **${FAILED}** queue.

Press **t** to use the AWS CLI. The checks read the configuration. The group wants zero servers here, so that nothing starts on your computer: leave the minimum and the desired capacity as they are.`,
  startCommand:
    "aws sns list-subscriptions --query 'Subscriptions[].[TopicArn,Endpoint]'",
  hint: `Go along the path, from the customer to the invoice.

**The name.** The distribution of this lab has your account number in its comment:

\`aws cloudfront list-distributions --query 'DistributionList.Items[].[DomainName,Comment]'\`

\`aws route53 list-hosted-zones --query 'HostedZones[].[Id,Name]'\`

\`aws route53 change-resource-record-sets --hosted-zone-id ID --change-batch 'JSON'\`

\`{"Changes": [{"Action": "UPSERT", "ResourceRecordSet": {"Name": "www.shop.example", "Type": "A", "AliasTarget": {"HostedZoneId": "${CLOUDFRONT_ZONE}", "DNSName": "DOMAIN", "EvaluateTargetHealth": false}}}]}\`

**The servers.**

\`aws autoscaling update-auto-scaling-group --auto-scaling-group-name ${SERVERS} --max-size 8\`

\`aws autoscaling put-scaling-policy --auto-scaling-group-name ${SERVERS} --policy-name cpu --policy-type TargetTrackingScaling --target-tracking-configuration '{"PredefinedMetricSpecification": {"PredefinedMetricType": "ASGAverageCPUUtilization"}, "TargetValue": 60}'\`

**The order.**

\`aws sns subscribe --topic-arn TOPIC_ARN --protocol sqs --notification-endpoint QUEUE_ARN\`

\`aws lambda create-event-source-mapping --function-name ${FUNCTION} --event-source-arn QUEUE_ARN\`

\`aws sqs set-queue-attributes --queue-url URL --attributes 'JSON'\`

\`{"VisibilityTimeout": "180", "RedrivePolicy": "{\\"deadLetterTargetArn\\": \\"FAILED_ARN\\", \\"maxReceiveCount\\": 5}"}\``,
  lesson: `Each part of the path takes the hit in its own way:

| Part | In the peak | When something fails |
|---|---|---|
| CloudFront | Answers near the customer what it can cache | Can go to a second origin |
| Auto Scaling | Adds servers, in minutes | Replaces the server |
| Topic | One message, many teams | Tries again |
| Queue | **Holds what waits** | Gives the message again |
| Function | More copies, in seconds | The order goes to the dead-letter queue |

The queue is the piece that makes the others independent. The checkout answers the customer and does not wait for the invoice. If the function is down for an hour, the invoices are late and not lost.

An **alias** can be at the top of the domain, where a CNAME cannot, and Route 53 does not charge for its queries.

On the exam, "loosely coupled" and "no order may be lost" point to a queue between the two parts. "Unpredictable peaks" points to something that grows by itself on **each** side of it.`,
  docUrl:
    'https://docs.aws.amazon.com/sns/latest/dg/sns-sqs-as-subscriber.html',
  checks: [
    {
      name: 'Customers enter through CloudFront',
      async passes(aws) {
        const domain = (await siteOf(aws))?.DomainName;
        const records = await addressRecords(aws, ZONE, SITE);
        return (
          !!domain &&
          records.length > 0 &&
          records.every(
            ({AliasTarget}) =>
              AliasTarget?.DNSName?.replace(/\.$/, '') === domain,
          )
        );
      },
    },
    {
      name: 'The servers follow the load, up to 8',
      async passes(aws) {
        const {MaxSize} = await readGroup(aws, SERVERS);
        const {ScalingPolicies = []} = await aws.scaling.send(
          new DescribePoliciesCommand({AutoScalingGroupName: SERVERS}),
        );
        return (
          MaxSize === 8 &&
          ScalingPolicies.some(
            ({TargetTrackingConfiguration: target}) =>
              target?.TargetValue === 60 &&
              target.PredefinedMetricSpecification?.PredefinedMetricType ===
                'ASGAverageCPUUtilization',
          )
        );
      },
    },
    {
      name: 'Every order waits in the queue',
      async passes(aws) {
        for (const {Endpoint, SubscriptionArn} of await subscriptionsOf(aws)) {
          if (!Endpoint?.endsWith(`:${QUEUE}`)) continue;
          const {Attributes} = await aws.sns.send(
            new GetSubscriptionAttributesCommand({SubscriptionArn}),
          );
          // With a filter, some orders would not get there.
          if (!Attributes?.['FilterPolicy']) return true;
        }
        return false;
      },
    },
    {
      name: 'The function takes the orders from it',
      passes: async aws =>
        (await mappingsOf(aws, FUNCTION)).some(
          ({EventSourceArn, State}) =>
            EventSourceArn?.endsWith(`:${QUEUE}`) &&
            !State?.startsWith('Disabl'),
        ),
    },
    {
      name: 'An order stays hidden while the function works',
      async passes(aws) {
        const {Configuration} = await aws.lambda.send(
          new GetFunctionCommand({FunctionName: FUNCTION}),
        );
        const {VisibilityTimeout} = await queueAttributes(aws);
        const timeout = Configuration?.Timeout ?? 0;
        return timeout >= TIMEOUT_S && Number(VisibilityTimeout) >= 6 * timeout;
      },
    },
    {
      name: 'An order that keeps failing is not lost',
      passes: async aws =>
        !!(await queueAttributes(aws))['RedrivePolicy']?.includes(
          `:${FAILED}"`,
        ),
    },
  ],
  async setup(aws) {
    const {accountId, cloudfront, route53, sns, sqs} = aws;
    const queueArn = `arn:aws:sqs:us-east-1:${accountId}:${QUEUE}`;
    await putQueue(aws, FAILED);
    const QueueUrl = await putQueue(aws, QUEUE);
    await sqs.send(
      new SetQueueAttributesCommand({
        QueueUrl,
        Attributes: {
          VisibilityTimeout: '30',
          Policy: policyDocument({
            Effect: 'Allow',
            Principal: {Service: 'sns.amazonaws.com'},
            Action: 'sqs:SendMessage',
            Resource: queueArn,
            Condition: {ArnEquals: {'aws:SourceArn': topicArn(aws)}},
          }),
        },
      }),
    );
    await sns.send(new CreateTopicCommand({Name: TOPIC}));
    for (const {SubscriptionArn} of await subscriptionsOf(aws)) {
      await sns.send(new UnsubscribeCommand({SubscriptionArn}));
    }
    await putRole(aws, FUNCTION, {
      'take-orders': policyDocument({
        Effect: 'Allow',
        Action: [
          'sqs:ReceiveMessage',
          'sqs:DeleteMessage',
          'sqs:GetQueueAttributes',
        ],
        Resource: queueArn,
      }),
    });
    await putFunction(aws, FUNCTION, TIMEOUT_S);
    await putGroup(aws, SERVERS);
    if (!(await siteOf(aws))) {
      await cloudfront.send(
        new CreateDistributionCommand({
          DistributionConfig: {
            CallerReference: randomUUID(),
            Comment: commentOf(aws),
            Enabled: true,
            Origins: {
              Quantity: 1,
              Items: [
                {
                  Id: 'web',
                  DomainName: 'servers.shop.example',
                  CustomOriginConfig: {
                    HTTPPort: 80,
                    HTTPSPort: 443,
                    OriginProtocolPolicy: 'https-only',
                  },
                },
              ],
            },
            DefaultCacheBehavior: {
              TargetOriginId: 'web',
              ViewerProtocolPolicy: 'redirect-to-https',
              CachePolicyId: CACHING_DISABLED,
              OriginRequestPolicyId: ALL_VIEWER,
            },
          },
        }),
      );
    }
    const HostedZoneId = await putZone(aws, ZONE);
    const old = await addressRecords(aws, ZONE, SITE);
    await route53.send(
      new ChangeResourceRecordSetsCommand({
        HostedZoneId,
        ChangeBatch: {
          Changes: [
            ...old.map(ResourceRecordSet => ({
              Action: 'DELETE' as const,
              ResourceRecordSet,
            })),
            {
              Action: 'CREATE',
              ResourceRecordSet: {
                Name: SITE,
                Type: 'A',
                TTL: 300,
                ResourceRecords: [{Value: '203.0.113.10'}],
              },
            },
          ],
        },
      }),
    );
  },
  async teardown(aws) {
    await removeGroup(aws, SERVERS);
  },
};
