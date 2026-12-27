import {
  CreateVpcPeeringConnectionCommand,
  DescribeRouteTablesCommand,
  DescribeVpcPeeringConnectionsCommand,
  DescribeVpcsCommand,
} from '@aws-sdk/client-ec2';
import type {Aws} from '../floci/aws.ts';
import {putSubnet, putVpc, removeVpc} from './kit.ts';
import type {Check, Lab} from './lab.ts';

const SHOP = {name: 'shop-orders', cidr: '10.0.0.0/16', host: '10.0.1.0/24'};
const REPORTS = {name: 'reports', cidr: '10.1.0.0/16', host: '10.1.1.0/24'};

async function vpcId({ec2}: Aws, name: string): Promise<string> {
  const {Vpcs = []} = await ec2.send(
    new DescribeVpcsCommand({Filters: [{Name: 'tag:Name', Values: [name]}]}),
  );
  return Vpcs[0]?.VpcId ?? '';
}

/** The connection between the two VPCs, whoever asked for it. */
async function activePeering(aws: Aws): Promise<string | undefined> {
  const wanted = new Set([
    await vpcId(aws, SHOP.name),
    await vpcId(aws, REPORTS.name),
  ]);
  const {VpcPeeringConnections = []} = await aws.ec2.send(
    new DescribeVpcPeeringConnectionsCommand({}),
  );
  return VpcPeeringConnections.find(
    ({Status, AccepterVpcInfo, RequesterVpcInfo}) =>
      Status?.Code === 'active' &&
      wanted.has(AccepterVpcInfo?.VpcId ?? '') &&
      wanted.has(RequesterVpcInfo?.VpcId ?? ''),
  )?.VpcPeeringConnectionId;
}

function expectRoute(name: string, from: string, to: string): Check {
  return {
    name,
    async passes(aws) {
      const peering = await activePeering(aws);
      if (!peering) return false;
      const {RouteTables = []} = await aws.ec2.send(
        new DescribeRouteTablesCommand({
          Filters: [{Name: 'vpc-id', Values: [await vpcId(aws, from)]}],
        }),
      );
      return RouteTables.flatMap(({Routes = []}) => Routes).some(
        ({DestinationCidrBlock, VpcPeeringConnectionId}) =>
          DestinationCidrBlock === to && VpcPeeringConnectionId === peering,
      );
    },
  };
}

export const NET_2: Lab = {
  id: 'net-2',
  domain: 'performing',
  title: 'The two networks that do not talk',
  brief: `The reports of the shop run in a VPC of their own, and must read from the VPC of the orders over private addresses.

| VPC | Addresses |
|---|---|
| **shop-orders** | \`${SHOP.cidr}\` |
| **reports** | \`${REPORTS.cidr}\` |

Someone asked for a **VPC peering connection** and stopped there.

1. The connection must be active.
2. Each VPC must have a route to the addresses of the other.

Press **t** to use the AWS CLI. Each VPC has one route table. The checks read the configuration and send no traffic.`,
  startCommand:
    "aws ec2 describe-vpc-peering-connections --query 'VpcPeeringConnections[].[VpcPeeringConnectionId,Status.Code]'",
  hint: `The other side has to accept, even in the same account:

\`aws ec2 accept-vpc-peering-connection --vpc-peering-connection-id ID\`

Then the routes, one for each side:

\`aws ec2 describe-route-tables --query 'RouteTables[].[RouteTableId,VpcId,Routes[].DestinationCidrBlock]'\`

\`aws ec2 create-route --route-table-id ID --destination-cidr-block ${REPORTS.cidr} --vpc-peering-connection-id ID\``,
  lesson: `A peering connection is only a cable. Each side still needs a **route**, because the answer has to find its way back, and the security groups must allow the traffic.

Peering is **not transitive**. If A talks to B and B talks to C, A does not reach C. Ten VPCs that all talk need 45 connections. That is when the exam looks for **AWS Transit Gateway**: one hub, with each network attached once. Networks with the same addresses cannot be peered.

To reach a data center:

- Ready today, encrypted, over the internet: **Site-to-Site VPN**.
- Steady bandwidth and latency, in weeks: **Direct Connect**, which does not encrypt by itself.
- The second with a cheap reserve: Direct Connect, and a VPN as the backup.

To offer **one service** to other VPCs, and not the whole network: **AWS PrivateLink**.`,
  docUrl:
    'https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-routing.html',
  checks: [
    {
      name: 'The connection is active',
      passes: async aws => (await activePeering(aws)) !== undefined,
    },
    expectRoute('Orders has a route to reports', SHOP.name, REPORTS.cidr),
    expectRoute('Reports has a route to orders', REPORTS.name, SHOP.cidr),
  ],
  async setup(aws) {
    const ids: string[] = [];
    for (const {name, cidr, host} of [SHOP, REPORTS]) {
      await removeVpc(aws, name);
      const id = await putVpc(aws, name, cidr);
      await putSubnet(aws, id, 'servers', host);
      ids.push(id);
    }
    // The defect: nobody accepted it, and there are no routes.
    await aws.ec2.send(
      new CreateVpcPeeringConnectionCommand({
        VpcId: ids[0],
        PeerVpcId: ids[1],
      }),
    );
  },
  async teardown(aws) {
    for (const {name} of [SHOP, REPORTS]) await removeVpc(aws, name);
  },
};
