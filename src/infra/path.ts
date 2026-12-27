import type {
  NatGateway,
  RouteTable,
  Subnet,
  VpcEndpoint,
} from '@aws-sdk/client-ec2';

export type Destination = 'S3' | 'SQS' | 'internet';

export type Via =
  | 'gateway endpoint'
  | 'interface endpoint'
  | 'NAT gateway'
  | 'internet gateway'
  | 'no path';

export interface Path {
  to: Destination;
  via: Via;
}

export interface VpcRouting {
  subnets: readonly Subnet[];
  tables: readonly RouteTable[];
  natGateways: readonly NatGateway[];
  endpoints: readonly VpcEndpoint[];
}

/** A subnet with no route table of its own uses the main one of the VPC. */
export function tableOf(
  {SubnetId, VpcId}: Subnet,
  tables: readonly RouteTable[],
): RouteTable | undefined {
  return (
    tables.find(({Associations = []}) =>
      Associations.some(association => association.SubnetId === SubnetId),
    ) ??
    tables.find(
      table =>
        table.VpcId === VpcId && table.Associations?.some(({Main}) => Main),
    )
  );
}

function defaultRoute(subnet: Subnet, {tables}: VpcRouting) {
  return tableOf(subnet, tables)?.Routes?.find(
    ({DestinationCidrBlock}) => DestinationCidrBlock === '0.0.0.0/0',
  );
}

function defaultVia(subnet: Subnet, routing: VpcRouting): Via {
  const route = defaultRoute(subnet, routing);
  if (route?.GatewayId?.startsWith('igw-')) return 'internet gateway';
  const nat = routing.natGateways.find(
    ({NatGatewayId, State}) =>
      NatGatewayId === route?.NatGatewayId && State === 'available',
  );
  const natSubnet = routing.subnets.find(
    ({SubnetId}) => nat && SubnetId === nat.SubnetId,
  );
  // A NAT gateway only reaches the internet from a public subnet.
  const isPublic =
    natSubnet &&
    defaultRoute(natSubnet, routing)?.GatewayId?.startsWith('igw-');
  return isPublic ? 'NAT gateway' : 'no path';
}

function endpointVia(
  subnet: Subnet,
  service: string,
  {tables, endpoints}: VpcRouting,
): Via | undefined {
  const mine = endpoints.filter(
    ({VpcId, ServiceName}) =>
      VpcId === subnet.VpcId && ServiceName?.endsWith(`.${service}`),
  );
  // Private DNS answers for the whole VPC, before any route is looked at.
  if (
    mine.some(
      ({VpcEndpointType, PrivateDnsEnabled}) =>
        VpcEndpointType === 'Interface' && PrivateDnsEnabled,
    )
  ) {
    return 'interface endpoint';
  }
  const table = tableOf(subnet, tables)?.RouteTableId ?? '';
  // Its route names the addresses of the service, so it beats 0.0.0.0/0.
  return mine.some(
    ({VpcEndpointType, RouteTableIds}) =>
      VpcEndpointType === 'Gateway' && RouteTableIds?.includes(table),
  )
    ? 'gateway endpoint'
    : undefined;
}

/**
 * Where the traffic of a subnet goes, by the rules of AWS. Floci keeps the
 * configuration but does not route by it, so a request there proves nothing.
 * Looks at endpoints and the default route, not at security groups or NACLs.
 */
export function pathsOf(subnet: Subnet, routing: VpcRouting): Path[] {
  const fallback = defaultVia(subnet, routing);
  return [
    {to: 'S3', via: endpointVia(subnet, 's3', routing) ?? fallback},
    {to: 'SQS', via: endpointVia(subnet, 'sqs', routing) ?? fallback},
    {to: 'internet', via: fallback},
  ];
}
