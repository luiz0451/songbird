import assert from 'node:assert/strict';
import {afterEach, test} from 'node:test';
import {
  CreateVpcEndpointCommand,
  DeleteNatGatewayCommand,
  DescribeAddressesCommand,
  DescribeNatGatewaysCommand,
  DescribeRouteTablesCommand,
  DescribeSubnetsCommand,
  DescribeVpcEndpointsCommand,
  ModifyVpcEndpointCommand,
  type VpcEndpointType,
} from '@aws-sdk/client-ec2';
import {createAws, type Aws} from '../floci/aws.ts';
import {SHOP_2} from './shop_2.ts';
import {deployEdited, failures} from './testing.ts';

const BROKEN = createAws('100000000021');
const REPAIRED = createAws('100000000022');
const OTHER_WAY = createAws('100000000023');
const BY_TEMPLATE = createAws('100000000024');

/**
 * Each test stops its own instance. Floci ends one only after it has started,
 * and many that start together take longer than the lab waits.
 */
afterEach(() =>
  Promise.all(
    [BROKEN, REPAIRED, OTHER_WAY, BY_TEMPLATE].map(async aws =>
      SHOP_2.teardown?.(aws),
    ),
  ),
);

const [PHOTOS, ORDERS, SUPPLIER] = SHOP_2.checks.map(({name}) => name);

async function privateSubnet({ec2}: Aws) {
  const {Subnets = []} = await ec2.send(
    new DescribeSubnetsCommand({
      Filters: [{Name: 'tag:Name', Values: ['private']}],
    }),
  );
  const {SubnetId = '', VpcId = ''} = Subnets[0] ?? {};
  const {RouteTables = []} = await ec2.send(
    new DescribeRouteTablesCommand({
      Filters: [{Name: 'association.subnet-id', Values: [SubnetId]}],
    }),
  );
  return {SubnetId, VpcId, RouteTableId: RouteTables[0]?.RouteTableId ?? ''};
}

async function addEndpoint(
  aws: Aws,
  service: string,
  VpcEndpointType: VpcEndpointType,
): Promise<void> {
  const {SubnetId, VpcId, RouteTableId} = await privateSubnet(aws);
  await aws.ec2.send(
    new CreateVpcEndpointCommand({
      VpcId,
      VpcEndpointType,
      ServiceName: `com.amazonaws.us-east-1.${service}`,
      ...(VpcEndpointType === 'Interface'
        ? {SubnetIds: [SubnetId], PrivateDnsEnabled: true}
        : {RouteTableIds: [RouteTableId]}),
    }),
  );
}

test('starts broken: the endpoint is there and the worker does not use it', async () => {
  await SHOP_2.setup(BROKEN);
  assert.deepEqual(await failures(SHOP_2, BROKEN), [PHOTOS, ORDERS]);
});

test('passes when repaired, and setup breaks it again', async () => {
  const {ec2} = REPAIRED;
  await SHOP_2.setup(REPAIRED);
  const {VpcEndpoints = []} = await ec2.send(
    new DescribeVpcEndpointsCommand({}),
  );
  const {RouteTableId} = await privateSubnet(REPAIRED);
  await ec2.send(
    new ModifyVpcEndpointCommand({
      VpcEndpointId: VpcEndpoints[0]?.VpcEndpointId,
      AddRouteTableIds: [RouteTableId],
    }),
  );
  assert.deepEqual(await failures(SHOP_2, REPAIRED), [ORDERS]);
  await addEndpoint(REPAIRED, 'sqs', 'Interface');
  assert.deepEqual(await failures(SHOP_2, REPAIRED), []);
  await SHOP_2.setup(REPAIRED);
  assert.deepEqual(await failures(SHOP_2, REPAIRED), [PHOTOS, ORDERS]);
  const {Addresses = []} = await ec2.send(new DescribeAddressesCommand({}));
  assert.equal(Addresses.length, 1);
});

test('a second gateway endpoint is fine, and removing the NAT gateway is not', async () => {
  await SHOP_2.setup(OTHER_WAY);
  await addEndpoint(OTHER_WAY, 's3', 'Gateway');
  await addEndpoint(OTHER_WAY, 'sqs', 'Interface');
  assert.deepEqual(await failures(SHOP_2, OTHER_WAY), []);
  const {NatGateways = []} = await OTHER_WAY.ec2.send(
    new DescribeNatGatewaysCommand({}),
  );
  await OTHER_WAY.ec2.send(
    new DeleteNatGatewayCommand({NatGatewayId: NatGateways[0]?.NatGatewayId}),
  );
  assert.deepEqual(await failures(SHOP_2, OTHER_WAY), [SUPPLIER]);
});

test('passes when repaired in the template', async () => {
  await SHOP_2.setup(BY_TEMPLATE);
  await deployEdited(SHOP_2, BY_TEMPLATE, [
    '      RouteTableIds: [!Ref PublicRoutes]\n',
    `      RouteTableIds: [!Ref PrivateRoutes]
  QueueEndpoint:
    Type: AWS::EC2::VPCEndpoint
    Properties:
      VpcId: !Ref Vpc
      VpcEndpointType: Interface
      ServiceName: !Sub com.amazonaws.\${AWS::Region}.sqs
      SubnetIds: [!Ref PrivateSubnet]
      PrivateDnsEnabled: true
`,
  ]);
  assert.deepEqual(await failures(SHOP_2, BY_TEMPLATE), []);
  await SHOP_2.setup(BY_TEMPLATE);
  assert.deepEqual(await failures(SHOP_2, BY_TEMPLATE), [PHOTOS, ORDERS]);
});
