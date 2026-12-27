import {
  DescribeInstancesCommand,
  DescribeRouteTablesCommand,
  DescribeSubnetsCommand,
  DescribeVpcsCommand,
  type Instance,
  type Route,
  type RouteTable,
  type Subnet,
  type Tag,
} from '@aws-sdk/client-ec2';
import {GetInstanceProfileCommand} from '@aws-sdk/client-iam';
import type {Aws} from '../floci/aws.ts';
import type {Link, Resource} from './infra.ts';

function nameOf(tags: readonly Tag[] = [], id: string): string {
  return tags.find(({Key}) => Key === 'Name')?.Value || id;
}

function targetOf({GatewayId, NatGatewayId, ...route}: Route): string {
  if (NatGatewayId) return 'NAT gateway';
  if (GatewayId?.startsWith('igw-')) return 'internet gateway';
  return (
    GatewayId ??
    route.TransitGatewayId ??
    route.VpcPeeringConnectionId ??
    route.NetworkInterfaceId ??
    'unknown'
  );
}

/** A subnet with no route table of its own uses the main one of the VPC. */
function tableOf(
  {SubnetId, VpcId}: Subnet,
  tables: readonly RouteTable[],
): RouteTable | undefined {
  const uses = (
    isIt: (association: {SubnetId?: string; Main?: boolean}) => boolean,
  ) => tables.find(({Associations = []}) => Associations.some(isIt));
  return (
    uses(association => association.SubnetId === SubnetId) ??
    tables.find(
      table =>
        table.VpcId === VpcId && table.Associations?.some(({Main}) => Main),
    )
  );
}

async function roleLinks({iam}: Aws, instance: Instance): Promise<Link[]> {
  const InstanceProfileName =
    instance.IamInstanceProfile?.Arn?.split('/').at(-1);
  if (!InstanceProfileName) return [];
  const {InstanceProfile} = await iam.send(
    new GetInstanceProfileCommand({InstanceProfileName}),
  );
  return (InstanceProfile?.Roles ?? []).map(({Arn = ''}) => ({
    kind: 'flow',
    label: 'acts as',
    to: Arn,
  }));
}

/**
 * VPCs with what is inside them. Every account is born with a default VPC, so
 * that one only shows up, with the subnets in use, once it has an instance.
 */
export async function readNetwork(aws: Aws): Promise<Resource[]> {
  const {ec2, accountId} = aws;
  const [{Vpcs = []}, {Subnets = []}, {RouteTables = []}, {Reservations = []}] =
    await Promise.all([
      ec2.send(new DescribeVpcsCommand({})),
      ec2.send(new DescribeSubnetsCommand({})),
      ec2.send(new DescribeRouteTablesCommand({})),
      ec2.send(new DescribeInstancesCommand({})),
    ]);
  const region = await ec2.config.region();
  const arnOf = (kind: string, id = '') =>
    `arn:aws:ec2:${region}:${accountId}:${kind}/${id}`;
  const instances = Reservations.flatMap(
    ({Instances = []}) => Instances,
  ).filter(({State}) => State?.Name !== 'terminated');
  const defaults = new Set(
    Vpcs.filter(({IsDefault}) => IsDefault).map(({VpcId}) => VpcId),
  );
  const vpcs = Vpcs.filter(
    ({VpcId}) =>
      !defaults.has(VpcId) || instances.some(item => item.VpcId === VpcId),
  );
  const subnets = Subnets.filter(
    ({VpcId, SubnetId}) =>
      !defaults.has(VpcId) ||
      instances.some(item => item.SubnetId === SubnetId),
  );

  return [
    ...vpcs.map(({VpcId = '', CidrBlock = '', Tags}): Resource => ({
      arn: arnOf('vpc', VpcId),
      kind: 'vpc',
      name: nameOf(Tags, VpcId),
      cidr: CidrBlock,
      links: [],
    })),
    ...subnets.map((subnet): Resource => {
      const {SubnetId = '', CidrBlock = '', AvailabilityZone = ''} = subnet;
      const {Routes = []} = tableOf(subnet, RouteTables) ?? {};
      return {
        arn: arnOf('subnet', SubnetId),
        parent: arnOf('vpc', subnet.VpcId),
        kind: 'subnet',
        name: nameOf(subnet.Tags, SubnetId),
        cidr: CidrBlock,
        zone: AvailabilityZone,
        routes: Routes.filter(({GatewayId}) => GatewayId !== 'local').map(
          route => ({
            destination:
              route.DestinationCidrBlock ??
              route.DestinationPrefixListId ??
              route.DestinationIpv6CidrBlock ??
              '',
            target: targetOf(route),
          }),
        ),
        links: [],
      };
    }),
    ...(await Promise.all(
      instances.map(async (instance): Promise<Resource> => {
        const {InstanceId = '', SubnetId, SecurityGroups = []} = instance;
        return {
          arn: arnOf('instance', InstanceId),
          parent: arnOf('subnet', SubnetId),
          kind: 'instance',
          name: nameOf(instance.Tags, InstanceId),
          state: instance.State?.Name ?? 'unknown',
          securityGroups: SecurityGroups.map(({GroupName = ''}) => GroupName),
          links: await roleLinks(aws, instance),
        };
      }),
    )),
  ];
}
