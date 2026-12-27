import {
  QueueDoesNotExist,
  ReceiveMessageCommand,
  SendMessageCommand,
} from '@aws-sdk/client-sqs';
import type {Aws} from '../floci/aws.ts';
import {
  expectAccess,
  putFile,
  putPublicSubnet,
  putQueue,
  queueUrl,
  readFile,
  removeRole,
  removeVpc,
  runInstance,
  takeMessage,
} from './kit.ts';
import type {Lab} from './lab.ts';
import {putStack} from './stack.ts';

const VPC = 'shop';
const ROLE = 'shop-web';
const ORDERS = 'orders';
const FAILED_ORDERS = 'orders-dead';
const CATALOG = {Bucket: 'catalog', Key: 'prices.json', Body: '{"tea": 4}\n'};
const MAX_FAILURES = 3;

const TEMPLATE = `# The network and the instance are not here: they are not the problem.
Resources:
  Catalog:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: catalog

  Orders:
    Type: AWS::SQS::Queue
    Properties:
      QueueName: orders

  FailedOrders:
    Type: AWS::SQS::Queue
    Properties:
      QueueName: orders-dead

  # The web server acts as this role.
  Web:
    Type: AWS::IAM::Role
    Properties:
      RoleName: shop-web
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal:
              AWS: !Sub arn:aws:iam::\${AWS::AccountId}:root
            Action: sts:AssumeRole
      Policies:
        - PolicyName: shop
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - Effect: Allow
                Action: s3:GetObject
                Resource: !Sub \${Catalog.Arn}/*
              - Effect: Allow
                Action: sqs:SendMessage
                Resource: !Sub arn:aws:sqs:\${AWS::Region}:\${AWS::AccountId}:order
`;

/**
 * Plays a consumer that receives an order and never deletes it, and counts how
 * many times the order comes back before it reaches the other queue.
 */
async function failuresUntilDead(aws: Aws): Promise<number | undefined> {
  const [orders, dead] = await Promise.all([
    queueUrl(aws, ORDERS),
    queueUrl(aws, FAILED_ORDERS),
  ]);
  const body = `check ${crypto.randomUUID()}`;
  await aws.sqs.send(
    new SendMessageCommand({QueueUrl: orders, MessageBody: body}),
  );
  let failures = 0;
  // One more than allowed is enough to know that nothing moves it.
  while (failures <= MAX_FAILURES) {
    const {Messages = []} = await aws.sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: orders,
        VisibilityTimeout: 0,
        MaxNumberOfMessages: 10,
      }),
    );
    if (Messages.some(({Body}) => Body === body)) failures += 1;
    else if (await takeMessage(aws, dead, body)) return failures;
  }
  await takeMessage(aws, orders, body);
  return undefined;
}

export const SHOP_1: Lab = {
  id: 'shop-1',
  domain: 'resilient',
  title: 'The shop that loses its orders',
  brief: `An online shop runs on an EC2 instance. It reads prices from the **catalog** bucket and sends each order to the **orders** queue in Amazon SQS.

Two things are wrong:

1. No order reaches the queue. The **shop-web** role gets **AccessDenied**.
2. An order that the consumer cannot process comes back forever. After **3** failed receives it must go to the **orders-dead** queue.

Keep least privilege: the web server only sends orders. One broken order is already in the queue.

Press **d** to see the shop, and **t** to repair it with the AWS CLI, or **e** to repair its CloudFormation template.`,
  startCommand: `aws iam get-role-policy --role-name ${ROLE} --policy-name shop`,
  hint: `In the diagram, look for a dashed box: an arrow points at something that does not exist. For the second problem, the source queue needs a redrive policy:

\`aws sqs set-queue-attributes --queue-url $(aws sqs get-queue-url --queue-name orders --query QueueUrl --output text) --attributes '{"RedrivePolicy":"{\\"deadLetterTargetArn\\":\\"ARN\\",\\"maxReceiveCount\\":\\"3\\"}"}'\``,
  lesson: `A policy with an ARN that does not exist is valid. IAM does not warn, it only never matches.

The **redrive policy** goes on the source queue and names the dead-letter queue. On the exam, "messages that fail again and again block the others" points to a dead-letter queue, not to a longer visibility timeout.

Press **d** to see the broken order in **orders-dead**.`,
  docUrl:
    'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html',
  template: TEMPLATE,
  checks: [
    expectAccess('The web server reads the prices', 'allowed', async aws =>
      readFile((await aws.as(ROLE)).s3, CATALOG),
    ),
    expectAccess('The web server sends orders', 'allowed', async aws => {
      const QueueUrl = await queueUrl(aws, ORDERS);
      const {sqs} = await aws.as(ROLE);
      const MessageBody = `check ${crypto.randomUUID()}`;
      await sqs.send(new SendMessageCommand({QueueUrl, MessageBody}));
      await takeMessage(aws, QueueUrl, MessageBody);
    }),
    expectAccess('The web server cannot read orders', 'denied', async aws => {
      const QueueUrl = await queueUrl(aws, ORDERS);
      const {sqs} = await aws.as(ROLE);
      await sqs.send(new ReceiveMessageCommand({QueueUrl}));
    }),
    {
      name: `${MAX_FAILURES} failures send an order to ${FAILED_ORDERS}`,
      async passes(aws) {
        try {
          return (await failuresUntilDead(aws)) === MAX_FAILURES;
        } catch (error) {
          if (error instanceof QueueDoesNotExist) return false;
          throw error;
        }
      },
    },
  ],
  async setup(aws) {
    await removeVpc(aws, VPC);
    await removeRole(aws, ROLE);
    await putStack(aws, TEMPLATE);
    await putFile(aws, CATALOG);
    // Floci keeps a queue that was there before the stack, with its messages.
    await putQueue(aws, FAILED_ORDERS);
    const QueueUrl = await putQueue(aws, ORDERS);
    await aws.sqs.send(
      new SendMessageCommand({QueueUrl, MessageBody: 'order 41, no address'}),
    );
    const subnetId = await putPublicSubnet(aws, VPC);
    await runInstance(aws, {name: 'web', subnetId, roleName: ROLE});
  },
  async teardown(aws) {
    await removeVpc(aws, VPC);
  },
};
