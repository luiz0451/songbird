import {
  AcceptVpcPeeringConnectionCommand,
  AuthorizeSecurityGroupIngressCommand,
  CreateRouteCommand,
  CreateSecurityGroupCommand,
  CreateVpcPeeringConnectionCommand,
  DescribeRouteTablesCommand,
  DescribeSecurityGroupsCommand,
  DescribeVpcPeeringConnectionsCommand,
  DescribeVpcsCommand,
} from '@aws-sdk/client-ec2';
import {DescribeStreamSummaryCommand} from '@aws-sdk/client-kinesis';
import {PutObjectCommand} from '@aws-sdk/client-s3';
import type {Aws} from '../floci/aws.ts';
import {
  cidrContains,
  expectAccess,
  policyDocument,
  putBudget,
  putFile,
  putKey,
  putRole,
  putStream,
  putSubnet,
  putVpc,
  readFile,
  removeVpc,
  warnsBefore,
  type StoredFile,
} from './kit.ts';
import type {Lab} from './lab.ts';

const SHOP = {name: 'shop-data', cidr: '10.0.0.0/16', host: '10.0.1.0/24'};
const ANALYTICS = {
  name: 'analytics',
  cidr: '10.1.0.0/16',
  host: '10.1.1.0/24',
};
const ANALYST_HOST = '10.1.1.10';
/** A server of the shop, another private network, and the internet. */
const OTHERS = ['10.0.9.9', '10.2.0.9', '203.0.113.9'];
const POSTGRES = 5432;
const GROUP = 'orders-database';
const ROLE = 'analyst';
const STREAM = 'clicks';
const BUDGET = 'analytics-monthly';
const Bucket = 'exports';
const ORDERS: StoredFile = {Bucket, Key: 'orders.csv', Body: 'teapot,310\n'};
const PAYROLL: StoredFile = {Bucket, Key: 'payroll.csv', Body: 'ana,9000\n'};

async function vpcId({ec2}: Aws, name: string): Promise<string> {
  const {Vpcs = []} = await ec2.send(
    new DescribeVpcsCommand({Filters: [{Name: 'tag:Name', Values: [name]}]}),
  );
  return Vpcs[0]?.VpcId ?? '';
}

async function routesOf(aws: Aws, vpc: string) {
  const {RouteTables = []} = await aws.ec2.send(
    new DescribeRouteTablesCommand({
      Filters: [{Name: 'vpc-id', Values: [await vpcId(aws, vpc)]}],
    }),
  );
  return {
    tableId: RouteTables[0]?.RouteTableId,
    routes: RouteTables.flatMap(({Routes = []}) => Routes),
  };
}

/** Whether both sides send the traffic of the other to a live connection. */
async function isConnected(aws: Aws): Promise<boolean> {
  const {VpcPeeringConnections = []} = await aws.ec2.send(
    new DescribeVpcPeeringConnectionsCommand({}),
  );
  const active = new Set(
    VpcPeeringConnections.filter(({Status}) => Status?.Code === 'active').map(
      ({VpcPeeringConnectionId}) => VpcPeeringConnectionId,
    ),
  );
  for (const [from, to] of [
    [SHOP, ANALYTICS],
    [ANALYTICS, SHOP],
  ] as const) {
    const [address = ''] = to.host.split('/');
    const isThere = (await routesOf(aws, from.name)).routes.some(
      ({DestinationCidrBlock, VpcPeeringConnectionId}) =>
        DestinationCidrBlock &&
        cidrContains(DestinationCidrBlock, address) &&
        active.has(VpcPeeringConnectionId),
    );
    if (!isThere) return false;
  }
  return true;
}

/** Whether the group of the database lets this address in, on its port. */
async function databaseAccepts({ec2}: Aws, address: string): Promise<boolean> {
  const {SecurityGroups = []} = await ec2.send(
    new DescribeSecurityGroupsCommand({
      Filters: [{Name: 'group-name', Values: [GROUP]}],
    }),
  );
  return SecurityGroups.flatMap(({IpPermissions = []}) => IpPermissions)
    .filter(
      ({IpProtocol, FromPort = 0, ToPort = 65535}) =>
        IpProtocol === '-1' ||
        (IpProtocol === 'tcp' && FromPort <= POSTGRES && ToPort >= POSTGRES),
    )
    .flatMap(({IpRanges = []}) => IpRanges)
    .some(({CidrIp}) => CidrIp && cidrContains(CidrIp, address));
}

export const JOIN_OPERATIONS: Lab = {
  id: 'join-operations',
  domain: 'secure',
  title: 'The team that asked for all the data',
  brief: `This lab joins the topics of **Security, networks and cost**. A new analytics team got a VPC of its own, and a **peering connection** to the VPC of the shop. It is accepted and active.

| VPC | Addresses |
|---|---|
| **${SHOP.name}** | \`${SHOP.cidr}\` |
| **${ANALYTICS.name}** | \`${ANALYTICS.cidr}\` |

The team still cannot work. In a hurry, someone opened the database to the whole internet, and that did not help.

1. Traffic must be able to go **and come back** between the two VPCs.
2. The **${GROUP}** security group must accept port ${POSTGRES} from the addresses of **${ANALYTICS.name}**, and from nowhere else.
3. The **${ROLE}** role must open \`${ORDERS.Key}\` in the **${Bucket}** bucket. It must **not** open \`${PAYROLL.Key}\`, which has another key.
4. The team does not work on weekends. The **${STREAM}** stream must keep what arrives for at least **3 days**.
5. The **${BUDGET}** budget must warn when AWS **forecasts** that the month will pass the limit.

Press **t** to use the AWS CLI. The files are really encrypted. The network is calculated from your configuration.`,
  startCommand:
    "aws ec2 describe-route-tables --query 'RouteTables[].[RouteTableId,VpcId,Routes[].DestinationCidrBlock]'",
  hint: `**The network.** One of the two VPCs has no route back:

\`aws ec2 describe-vpc-peering-connections --query 'VpcPeeringConnections[].[VpcPeeringConnectionId,Status.Code]'\`

\`aws ec2 create-route --route-table-id ID --destination-cidr-block ${ANALYTICS.cidr} --vpc-peering-connection-id ID\`

**The database.**

\`aws ec2 describe-security-groups --group-names ${GROUP} --query 'SecurityGroups[].GroupId'\`

\`aws ec2 authorize-security-group-ingress --group-id ID --protocol tcp --port ${POSTGRES} --cidr ${ANALYTICS.cidr}\`

\`aws ec2 revoke-security-group-ingress --group-id ID --protocol tcp --port ${POSTGRES} --cidr 0.0.0.0/0\`

**The file.** The role may read the object. Its key is a second lock:

\`aws kms describe-key --key-id alias/exports --query KeyMetadata.Arn\`

\`aws iam put-role-policy --role-name ${ROLE} --policy-name open-exports --policy-document 'JSON'\` with \`kms:Decrypt\` on that ARN

**The stream and the budget.**

\`aws kinesis increase-stream-retention-period --stream-name ${STREAM} --retention-period-hours 72\`

\`aws budgets create-notification --account-id ACCOUNT --budget-name ${BUDGET} --notification NotificationType=FORECASTED,ComparisonOperator=GREATER_THAN,Threshold=100 --subscribers SubscriptionType=EMAIL,Address=team@shop.example\``,
  lesson: `A connection timed out, and someone opened the firewall. The cause was a route. Look in this order: **is there a path, does a filter stop it, does a policy refuse it**.

| Symptom | Where to look |
|---|---|
| Hangs until it times out | Routes, security groups, network ACLs |
| Answers \`AccessDenied\` | IAM, the policy of the resource, the KMS key, an SCP |
| Works, and the data is gone | Retention, lifecycle, versioning |
| Works, and is expensive | Budgets, Cost Explorer, the path of the traffic |

The two keys in one bucket separate who opens what, even with the same \`s3:GetObject\`. In AWS, the use of each key is also in CloudTrail.

Who should notice the open port? **AWS Config** has a rule for it, **Security Hub** shows it with the others, and **GuardDuty** sees the attack when it comes.

If a third VPC needs this data, the peering does not extend to it. That is when the exam goes to **Transit Gateway**, or to **PrivateLink** for one service only.`,
  docUrl:
    'https://docs.aws.amazon.com/vpc/latest/peering/what-is-vpc-peering.html',
  checks: [
    {name: 'Traffic goes and comes back', passes: isConnected},
    {
      name: 'The database accepts analytics',
      passes: aws => databaseAccepts(aws, ANALYST_HOST),
    },
    {
      name: 'The database refuses everyone else',
      async passes(aws) {
        for (const address of OTHERS) {
          if (await databaseAccepts(aws, address)) return false;
        }
        return true;
      },
    },
    expectAccess('The analyst opens the orders', 'allowed', async aws =>
      readFile((await aws.as(ROLE)).s3, ORDERS),
    ),
    expectAccess('The analyst cannot open payroll', 'denied', async aws =>
      readFile((await aws.as(ROLE)).s3, PAYROLL),
    ),
    {
      name: 'The clicks of the weekend are there on Monday',
      async passes({kinesis}) {
        const {StreamDescriptionSummary} = await kinesis.send(
          new DescribeStreamSummaryCommand({StreamName: STREAM}),
        );
        return (StreamDescriptionSummary?.RetentionPeriodHours ?? 0) >= 72;
      },
    },
    {
      name: 'The team hears about the forecast',
      passes: aws => warnsBefore(aws, BUDGET),
    },
  ],
  async setup(aws) {
    const {ec2, s3} = aws;
    const ids: string[] = [];
    for (const {name, cidr, host} of [SHOP, ANALYTICS]) {
      await removeVpc(aws, name);
      const id = await putVpc(aws, name, cidr);
      await putSubnet(aws, id, 'servers', host);
      ids.push(id);
    }
    const [VpcId, PeerVpcId] = ids;
    const {VpcPeeringConnection} = await ec2.send(
      new CreateVpcPeeringConnectionCommand({VpcId, PeerVpcId}),
    );
    const VpcPeeringConnectionId = VpcPeeringConnection?.VpcPeeringConnectionId;
    await ec2.send(
      new AcceptVpcPeeringConnectionCommand({VpcPeeringConnectionId}),
    );
    // The first defect: only on this side.
    await ec2.send(
      new CreateRouteCommand({
        RouteTableId: (await routesOf(aws, ANALYTICS.name)).tableId,
        DestinationCidrBlock: SHOP.cidr,
        VpcPeeringConnectionId,
      }),
    );
    const {GroupId} = await ec2.send(
      new CreateSecurityGroupCommand({
        VpcId,
        GroupName: GROUP,
        Description: 'Database of the orders',
      }),
    );
    await ec2.send(
      new AuthorizeSecurityGroupIngressCommand({
        GroupId,
        IpPermissions: [
          {
            IpProtocol: 'tcp',
            FromPort: POSTGRES,
            ToPort: POSTGRES,
            // The second one: the internet.
            IpRanges: [{CidrIp: '0.0.0.0/0'}],
          },
        ],
      }),
    );
    for (const [file, alias] of [
      [ORDERS, 'alias/exports'],
      [PAYROLL, 'alias/payroll'],
    ] as const) {
      await putFile(aws, file);
      await s3.send(
        new PutObjectCommand({
          ...file,
          ServerSideEncryption: 'aws:kms',
          SSEKMSKeyId: await putKey(aws, alias),
        }),
      );
    }
    // The third one: the object, and not its key.
    await putRole(aws, ROLE, {
      'read-exports': policyDocument({
        Effect: 'Allow',
        Action: 's3:GetObject',
        Resource: `arn:aws:s3:::${Bucket}/*`,
      }),
    });
    await putStream(aws, STREAM, 1);
    await putBudget(aws, BUDGET, 200);
  },
  async teardown(aws) {
    for (const {name} of [SHOP, ANALYTICS]) await removeVpc(aws, name);
  },
};
