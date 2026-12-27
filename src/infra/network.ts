import {
  DescribeInstancesCommand,
  DescribeNatGatewaysCommand,
  DescribeRouteTablesCommand,
  DescribeSubnetsCommand,
  DescribeVpcEndpointsCommand,
  DescribeVpcsCommand,
  type Instance,
  type Route,
  type Tag,
} from '@aws-sdk/client-ec2';
import {GetInstanceProfileCommand} from '@aws-sdk/client-iam';
import type {Aws} from '../floci/aws.ts';
import type {Link, Resource} from './infra.ts';
import {pathsOf, tableOf} from './path.ts';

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
  const [
    {Vpcs = []},
    {Subnets = []},
    {RouteTables = []},
    {Reservations = []},
    {NatGateways = []},
    {VpcEndpoints = []},
  ] = await Promise.all([
    ec2.send(new DescribeVpcsCommand({})),
    ec2.send(new DescribeSubnetsCommand({})),
    ec2.send(new DescribeRouteTablesCommand({})),
    ec2.send(new DescribeInstancesCommand({})),
    ec2.send(new DescribeNatGatewaysCommand({})),
    ec2.send(new DescribeVpcEndpointsCommand({})),
  ]);
  const routing = {
    subnets: Subnets,
    tables: RouteTables,
    natGateways: NatGateways,
    endpoints: VpcEndpoints,
  };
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
        paths: pathsOf(subnet, routing),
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
