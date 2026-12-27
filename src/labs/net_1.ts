import {
  AuthorizeSecurityGroupIngressCommand,
  CreateNetworkAclCommand,
  CreateNetworkAclEntryCommand,
  CreateSecurityGroupCommand,
  DescribeNetworkAclsCommand,
  DescribeSecurityGroupsCommand,
  DescribeSubnetsCommand,
  ReplaceNetworkAclAssociationCommand,
  type NetworkAcl,
  type NetworkAclEntry,
  type SecurityGroup,
} from '@aws-sdk/client-ec2';
import {BlockList} from 'node:net';
import type {Aws} from '../floci/aws.ts';
import {named, putSubnet, putVpc, removeVpc} from './kit.ts';
import type {Check, Lab} from './lab.ts';

const VPC = 'shop-filters';
const WEB_SUBNET = '10.0.1.0/24';
const WEB_SERVER = '10.0.1.10';
const NEIGHBOR = '10.0.9.9';
const POSTGRES = 5432;
const TCP = '6';

function contains(cidr: string, address: string): boolean {
  const [network = '', prefix] = cidr.split('/');
  const list = new BlockList();
  list.addSubnet(network, Number(prefix));
  return list.check(address);
}

/** The first rule that matches decides, by its number. */
function aclAllows(
  entries: readonly NetworkAclEntry[],
  way: 'in' | 'out',
  port: number,
  address: string,
): boolean {
  const match = entries
    .filter(({Egress}) => Egress === (way === 'out'))
    .toSorted((one, other) => (one.RuleNumber ?? 0) - (other.RuleNumber ?? 0))
    .find(
      ({Protocol, PortRange, CidrBlock = '0.0.0.0/0'}) =>
        (Protocol === '-1' ||
          (Protocol === TCP &&
            port >= (PortRange?.From ?? 0) &&
            port <= (PortRange?.To ?? 65535))) &&
        contains(CidrBlock, address),
    );
  return match?.RuleAction === 'allow';
}

/** The network ACL that a subnet uses now. */
async function aclOf(
  {ec2}: Aws,
  subnetId: string | undefined,
): Promise<{acl?: NetworkAcl; associationId?: string}> {
  const {NetworkAcls = []} = await ec2.send(new DescribeNetworkAclsCommand({}));
  for (const acl of NetworkAcls) {
    const associationId = acl.Associations?.find(
      ({SubnetId}) => SubnetId === subnetId,
    )?.NetworkAclAssociationId;
    if (associationId) return {acl, associationId};
  }
  return {};
}

async function databaseEntries(aws: Aws): Promise<NetworkAclEntry[]> {
  const {Subnets = []} = await aws.ec2.send(
    new DescribeSubnetsCommand({
      Filters: [{Name: 'tag:Name', Values: ['database']}],
    }),
  );
  return (await aclOf(aws, Subnets[0]?.SubnetId)).acl?.Entries ?? [];
}

function expectAcl(
  name: string,
  expected: boolean,
  way: 'in' | 'out',
  ports: readonly number[],
): Check {
  return {
    name,
    async passes(aws) {
      const entries = await databaseEntries(aws);
      return ports.every(
        port => aclAllows(entries, way, port, WEB_SERVER) === expected,
      );
    },
  };
}

async function groupNamed(
  {ec2}: Aws,
  name: string,
): Promise<SecurityGroup | undefined> {
  const {SecurityGroups = []} = await ec2.send(
    new DescribeSecurityGroupsCommand({
      Filters: [{Name: 'group-name', Values: [name]}],
    }),
  );
  return SecurityGroups[0];
}

/** Whether the group of the database lets in an address, or a group. */
async function databaseAccepts(
  aws: Aws,
  from: {address: string; groupId?: string},
): Promise<boolean> {
  const {IpPermissions = []} = (await groupNamed(aws, 'database')) ?? {};
  return IpPermissions.filter(
    ({IpProtocol, FromPort = 0, ToPort = 65535}) =>
      IpProtocol === '-1' ||
      (IpProtocol === 'tcp' && FromPort <= POSTGRES && ToPort >= POSTGRES),
  ).some(
    ({IpRanges = [], UserIdGroupPairs = []}) =>
      IpRanges.some(({CidrIp}) => CidrIp && contains(CidrIp, from.address)) ||
      UserIdGroupPairs.some(
        ({GroupId}) => from.groupId && GroupId === from.groupId,
      ),
  );
}

export const NET_1: Lab = {
  id: 'net-1',
  domain: 'secure',
  title: 'The answer that never comes back',
  brief: `The web servers of the shop, in \`${WEB_SUBNET}\`, open connections to a PostgreSQL database in another subnet, on port 5432. A security review added a custom **network ACL** to the subnet of the database. Since then every connection hangs until it times out.

The review also found that the **database** security group accepts port 5432 from any address.

1. The answers of the database must reach the web servers. Their connections use ports from **1024 to 65535**.
2. The database must accept port 5432 from the **web** servers, and from nothing else in the network.
3. The network ACL must still refuse what is not for the database, such as SSH on port 22.

Press **t** to use the AWS CLI. The checks calculate the filters by the rules of AWS, and send no traffic.`,
  startCommand:
    "aws ec2 describe-network-acls --query 'NetworkAcls[?!IsDefault].[NetworkAclId,Entries]'",
  hint: `A network ACL has **no memory**: the answer needs its own rule on the way out, and it does not go to port 5432.

\`aws ec2 create-network-acl-entry --network-acl-id ID --egress --rule-number 110 --protocol tcp --port-range From=1024,To=65535 --cidr-block ${WEB_SUBNET} --rule-action allow\`

A security group can name another group instead of addresses:

\`aws ec2 describe-security-groups --query 'SecurityGroups[].[GroupId,GroupName]'\`

\`aws ec2 authorize-security-group-ingress --group-id DATABASE --protocol tcp --port 5432 --source-group WEB\`

\`aws ec2 revoke-security-group-ingress --group-id DATABASE --protocol tcp --port 5432 --cidr 0.0.0.0/0\``,
  lesson: `| | Security group | Network ACL |
|---|---|---|
| Works on | A network interface | A subnet |
| Rules | Allow only | Allow and deny, in the order of the numbers |
| Remembers a connection | Yes, it is stateful | No, it is stateless |

The question arrived at port 5432. The answer went to the high port that the web server had opened, and nothing let it out.

Naming the group of the web servers keeps working when Auto Scaling adds one, with any address.

On the exam, "block one IP address" is a network ACL, because a security group cannot deny. "SQL injection" is AWS WAF, on the load balancer, CloudFront or API Gateway. "DDoS" with a response team and cost protection is AWS Shield Advanced.`,
  docUrl:
    'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html',
  checks: [
    expectAcl('The question enters the subnet', true, 'in', [POSTGRES]),
    expectAcl(
      'The answer leaves the subnet',
      true,
      'out',
      [1024, 32768, 65535],
    ),
    expectAcl('The network ACL refuses SSH', false, 'in', [22]),
    {
      name: 'The database accepts the web servers',
      async passes(aws) {
        const web = await groupNamed(aws, 'web');
        return databaseAccepts(aws, {
          address: WEB_SERVER,
          ...(web?.GroupId && {groupId: web.GroupId}),
        });
      },
    },
    {
      name: 'The database refuses everything else',
      passes: async aws => !(await databaseAccepts(aws, {address: NEIGHBOR})),
    },
  ],
  async setup(aws) {
    const {ec2} = aws;
    await removeVpc(aws, VPC);
    const VpcId = await putVpc(aws, VPC, '10.0.0.0/16');
    await putSubnet(aws, VpcId, 'web', WEB_SUBNET);
    const subnetId = await putSubnet(aws, VpcId, 'database', '10.0.2.0/24');
    const {NetworkAcl} = await ec2.send(
      new CreateNetworkAclCommand({VpcId, ...named('network-acl', 'database')}),
    );
    const NetworkAclId = NetworkAcl?.NetworkAclId;
    for (const Egress of [false, true]) {
      await ec2.send(
        new CreateNetworkAclEntryCommand({
          NetworkAclId,
          Egress,
          RuleNumber: 100,
          Protocol: TCP,
          // The defect: on the way out, this is not where the answer goes.
          PortRange: {From: POSTGRES, To: POSTGRES},
          CidrBlock: WEB_SUBNET,
          RuleAction: 'allow',
        }),
      );
    }
    const {associationId} = await aclOf(aws, subnetId);
    await ec2.send(
      new ReplaceNetworkAclAssociationCommand({
        NetworkAclId,
        AssociationId: associationId,
      }),
    );
    await ec2.send(
      new CreateSecurityGroupCommand({
        VpcId,
        GroupName: 'web',
        Description: 'Web servers',
      }),
    );
    const {GroupId} = await ec2.send(
      new CreateSecurityGroupCommand({
        VpcId,
        GroupName: 'database',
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
            IpRanges: [{CidrIp: '0.0.0.0/0'}],
          },
        ],
      }),
    );
  },
};
