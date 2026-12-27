import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AttachRolePolicyCommand} from '@aws-sdk/client-iam';
import {
  AssociateRouteTableCommand,
  AttachInternetGatewayCommand,
  CreateInternetGatewayCommand,
  CreateRouteCommand,
  CreateRouteTableCommand,
  CreateSubnetCommand,
  CreateVpcCommand,
  type ResourceType,
} from '@aws-sdk/client-ec2';
import {CreateQueueCommand, SendMessageCommand} from '@aws-sdk/client-sqs';
import {createAws} from '../floci/aws.ts';
import {DDB_1} from '../labs/ddb_1.ts';
import {IAM_1} from '../labs/iam_1.ts';
import {removeVpc} from '../labs/kit.ts';
import {typeOf} from './infra.ts';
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

const named = (ResourceType: ResourceType, Value: string) => ({
  TagSpecifications: [{ResourceType, Tags: [{Key: 'Name', Value}]}],
});

test('finds a network with its routes, and hides the unused default', async () => {
  const aws = createAws('400000000003');
  await removeVpc(aws, 'shop');
  const {Vpc} = await aws.ec2.send(
    new CreateVpcCommand({CidrBlock: '10.0.0.0/16', ...named('vpc', 'shop')}),
  );
  const VpcId = Vpc?.VpcId;
  try {
    const {Subnet} = await aws.ec2.send(
      new CreateSubnetCommand({
        VpcId,
        CidrBlock: '10.0.1.0/24',
        ...named('subnet', 'public'),
      }),
    );
    const {RouteTable} = await aws.ec2.send(
      new CreateRouteTableCommand({VpcId}),
    );
    const {InternetGateway} = await aws.ec2.send(
      new CreateInternetGatewayCommand({}),
    );
    const InternetGatewayId = InternetGateway?.InternetGatewayId;
    await aws.ec2.send(
      new AttachInternetGatewayCommand({VpcId, InternetGatewayId}),
    );
    await aws.ec2.send(
      new CreateRouteCommand({
        RouteTableId: RouteTable?.RouteTableId,
        DestinationCidrBlock: '0.0.0.0/0',
        GatewayId: InternetGatewayId,
      }),
    );
    const routesOf = async () =>
      (await readInfra(aws)).flatMap(item =>
        item.kind === 'subnet' && item.name === 'public' ? [item.routes] : [],
      );
    assert.deepEqual(await routesOf(), [[]]);
    await aws.ec2.send(
      new AssociateRouteTableCommand({
        SubnetId: Subnet?.SubnetId,
        RouteTableId: RouteTable?.RouteTableId,
      }),
    );
    assert.deepEqual(await routesOf(), [
      [{destination: '0.0.0.0/0', target: 'internet gateway'}],
    ]);
    const infra = await readInfra(aws);
    // Only what the test made: the default VPC of the account is not there.
    assert.deepEqual(
      infra.map(({kind, name}) => [kind, name]),
      [
        ['vpc', 'shop'],
        ['subnet', 'public'],
      ],
    );
    assert.equal(infra[1]?.parent, infra[0]?.arn);
  } finally {
    await removeVpc(aws, 'shop');
  }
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

test('finds a service that has no drawing of its own, with its facts', async () => {
  const aws = createAws('400000000009');
  await DDB_1.setup(aws);
  const infra = await readInfra(aws);
  assert.deepEqual(
    infra.map(item => [typeOf(item), item.name, 'facts' in item && item.facts]),
    [['table', 'orders', ['provisioned']]],
  );
});
