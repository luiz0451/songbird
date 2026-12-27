import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {RouteTable, VpcEndpoint} from '@aws-sdk/client-ec2';
import {pathsOf, type VpcRouting} from './path.ts';

const DEFAULT = '0.0.0.0/0';
const PUBLIC = {SubnetId: 'subnet-public', VpcId: 'vpc'};
const PRIVATE = {SubnetId: 'subnet-private', VpcId: 'vpc'};
const MAIN: RouteTable = {
  RouteTableId: 'rtb-main',
  VpcId: 'vpc',
  Associations: [{Main: true}],
  Routes: [{DestinationCidrBlock: DEFAULT, GatewayId: 'igw-1'}],
};
const OWN: RouteTable = {
  RouteTableId: 'rtb-private',
  VpcId: 'vpc',
  Associations: [{SubnetId: PRIVATE.SubnetId}],
  Routes: [{DestinationCidrBlock: DEFAULT, NatGatewayId: 'nat-1'}],
};
const ROUTING: VpcRouting = {
  subnets: [PUBLIC, PRIVATE],
  tables: [MAIN, OWN],
  natGateways: [
    {NatGatewayId: 'nat-1', SubnetId: PUBLIC.SubnetId, State: 'available'},
  ],
  endpoints: [],
};

function endpoint(service: string, rest: VpcEndpoint): VpcEndpoint {
  return {
    VpcId: 'vpc',
    ServiceName: `com.amazonaws.us-east-1.${service}`,
    ...rest,
  };
}

function viaOf(routing: VpcRouting, subnet = PRIVATE): string[] {
  return pathsOf(subnet, routing).map(({to, via}) => `${to}: ${via}`);
}

const inTable = (id: string) => ({
  ...ROUTING,
  endpoints: [
    endpoint('s3', {VpcEndpointType: 'Gateway', RouteTableIds: [id]}),
  ],
});

const withDns = (PrivateDnsEnabled: boolean) => ({
  ...ROUTING,
  endpoints: [
    endpoint('sqs', {VpcEndpointType: 'Interface', PrivateDnsEnabled}),
  ],
});

test('with no endpoint, everything follows the default route', () => {
  assert.deepEqual(viaOf(ROUTING), [
    'S3: NAT gateway',
    'SQS: NAT gateway',
    'internet: NAT gateway',
  ]);
  assert.equal(viaOf(ROUTING, PUBLIC)[0], 'S3: internet gateway');
});

test('a gateway endpoint only serves the route tables it is in', () => {
  assert.equal(viaOf(inTable('rtb-main'))[0], 'S3: NAT gateway');
  assert.deepEqual(viaOf(inTable('rtb-private')), [
    'S3: gateway endpoint',
    'SQS: NAT gateway',
    'internet: NAT gateway',
  ]);
});

test('an interface endpoint serves the whole VPC, only with private DNS', () => {
  assert.equal(viaOf(withDns(true))[1], 'SQS: interface endpoint');
  assert.equal(viaOf(withDns(true), PUBLIC)[1], 'SQS: interface endpoint');
  assert.equal(viaOf(withDns(false))[1], 'SQS: NAT gateway');
});

test('a paid interface endpoint for S3 takes the traffic of the free one', () => {
  const routing = {
    ...ROUTING,
    endpoints: [
      endpoint('s3', {
        VpcEndpointType: 'Gateway',
        RouteTableIds: ['rtb-private'],
      }),
      endpoint('s3', {VpcEndpointType: 'Interface', PrivateDnsEnabled: true}),
    ],
  };
  assert.equal(viaOf(routing)[0], 'S3: interface endpoint');
});

test('a NAT gateway that is gone, or in a private subnet, leads nowhere', () => {
  const gone = {...ROUTING, natGateways: []};
  assert.equal(viaOf(gone)[2], 'internet: no path');
  const inside = {
    ...ROUTING,
    natGateways: [
      {NatGatewayId: 'nat-1', SubnetId: PRIVATE.SubnetId, State: 'available'},
    ],
  } satisfies VpcRouting;
  assert.equal(viaOf(inside)[2], 'internet: no path');
});
