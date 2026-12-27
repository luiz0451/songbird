import assert from 'node:assert/strict';
import {after, test} from 'node:test';
import {CreateNotificationCommand} from '@aws-sdk/client-budgets';
import {
  AuthorizeSecurityGroupIngressCommand,
  CreateRouteCommand,
  DescribeRouteTablesCommand,
  DescribeSecurityGroupsCommand,
  DescribeVpcPeeringConnectionsCommand,
  RevokeSecurityGroupIngressCommand,
} from '@aws-sdk/client-ec2';
import {PutRolePolicyCommand} from '@aws-sdk/client-iam';
import {IncreaseStreamRetentionPeriodCommand} from '@aws-sdk/client-kinesis';
import {createAws} from '../floci/aws.ts';
import {JOIN_OPERATIONS} from './join_operations.ts';
import {keyOf, policyDocument} from './kit.ts';
import {failures} from './testing.ts';

const AWS = createAws('100000000246');
const {budgets, ec2, iam, kinesis, accountId} = AWS;
after(async () => JOIN_OPERATIONS.teardown?.(AWS));

const [NETWORK, ACCEPTS, REFUSES, OPENS, PAYROLL, WEEKEND, FORECAST] =
  JOIN_OPERATIONS.checks.map(({name}) => name);

async function letAnalystDecrypt(Resource: string): Promise<void> {
  await iam.send(
    new PutRolePolicyCommand({
      RoleName: 'analyst',
      PolicyName: 'open-exports',
      PolicyDocument: policyDocument({
        Effect: 'Allow',
        Action: 'kms:Decrypt',
        Resource,
      }),
    }),
  );
}

function fromCidr(CidrIp: string) {
  return {
    IpPermissions: [
      {
        IpProtocol: 'tcp',
        FromPort: 5432,
        ToPort: 5432,
        IpRanges: [{CidrIp}],
      },
    ],
  };
}

test('each part is repaired alone, and setup breaks them again', async () => {
  await JOIN_OPERATIONS.setup(AWS);
  const broken = [NETWORK, REFUSES, OPENS, WEEKEND, FORECAST];
  assert.deepEqual(await failures(JOIN_OPERATIONS, AWS), broken);

  const {VpcPeeringConnections = []} = await ec2.send(
    new DescribeVpcPeeringConnectionsCommand({}),
  );
  const peering = VpcPeeringConnections.find(
    ({Status}) => Status?.Code === 'active',
  );
  const {RouteTables = []} = await ec2.send(
    new DescribeRouteTablesCommand({
      Filters: [
        {Name: 'vpc-id', Values: [peering?.RequesterVpcInfo?.VpcId ?? '']},
      ],
    }),
  );
  await ec2.send(
    new CreateRouteCommand({
      RouteTableId: RouteTables[0]?.RouteTableId,
      DestinationCidrBlock: '10.1.0.0/16',
      VpcPeeringConnectionId: peering?.VpcPeeringConnectionId,
    }),
  );
  assert.deepEqual(await failures(JOIN_OPERATIONS, AWS), broken.slice(1));

  const {SecurityGroups = []} = await ec2.send(
    new DescribeSecurityGroupsCommand({
      Filters: [{Name: 'group-name', Values: ['orders-database']}],
    }),
  );
  const GroupId = SecurityGroups[0]?.GroupId;
  await ec2.send(
    new RevokeSecurityGroupIngressCommand({GroupId, ...fromCidr('0.0.0.0/0')}),
  );
  assert.deepEqual(await failures(JOIN_OPERATIONS, AWS), [
    ACCEPTS,
    OPENS,
    WEEKEND,
    FORECAST,
  ]);
  await ec2.send(
    new AuthorizeSecurityGroupIngressCommand({
      GroupId,
      ...fromCidr('10.1.0.0/16'),
    }),
  );

  // Every key: the orders open, and so does the payroll.
  await letAnalystDecrypt('*');
  assert.deepEqual(await failures(JOIN_OPERATIONS, AWS), [
    PAYROLL,
    WEEKEND,
    FORECAST,
  ]);
  const key = await keyOf(AWS, 'alias/exports');
  await letAnalystDecrypt(`arn:aws:kms:us-east-1:${accountId}:key/${key}`);

  await kinesis.send(
    new IncreaseStreamRetentionPeriodCommand({
      StreamName: 'clicks',
      RetentionPeriodHours: 72,
    }),
  );
  await budgets.send(
    new CreateNotificationCommand({
      AccountId: accountId,
      BudgetName: 'analytics-monthly',
      Notification: {
        NotificationType: 'FORECASTED',
        ComparisonOperator: 'GREATER_THAN',
        Threshold: 100,
      },
      Subscribers: [{SubscriptionType: 'EMAIL', Address: 'a@shop.example'}],
    }),
  );
  assert.deepEqual(await failures(JOIN_OPERATIONS, AWS), []);

  await JOIN_OPERATIONS.setup(AWS);
  assert.deepEqual(await failures(JOIN_OPERATIONS, AWS), broken);
});
