import assert from 'node:assert/strict';
import {after, test} from 'node:test';
import {
  AcceptVpcPeeringConnectionCommand,
  CreateRouteCommand,
  DescribeRouteTablesCommand,
  DescribeVpcPeeringConnectionsCommand,
  DescribeVpcsCommand,
} from '@aws-sdk/client-ec2';
import {createAws} from '../floci/aws.ts';
import {NET_2} from './net_2.ts';
import {failures} from './testing.ts';

const ALL = NET_2.checks.map(({name}) => name);
const aws = createAws('100000000191');

after(() => NET_2.teardown?.(aws));

test('passes with a route on each side, and setup breaks it again', async () => {
  const {ec2} = aws;
  await NET_2.setup(aws);
  assert.deepEqual(await failures(NET_2, aws), ALL);

  const {VpcPeeringConnections = []} = await ec2.send(
    new DescribeVpcPeeringConnectionsCommand({
      Filters: [{Name: 'status-code', Values: ['pending-acceptance']}],
    }),
  );
  const VpcPeeringConnectionId =
    VpcPeeringConnections[0]?.VpcPeeringConnectionId;
  await ec2.send(
    new AcceptVpcPeeringConnectionCommand({VpcPeeringConnectionId}),
  );
  assert.deepEqual(await failures(NET_2, aws), ALL.slice(1));

  const addRoute = async (name: string, DestinationCidrBlock: string) => {
    const {Vpcs = []} = await ec2.send(
      new DescribeVpcsCommand({Filters: [{Name: 'tag:Name', Values: [name]}]}),
    );
    const {RouteTables = []} = await ec2.send(
      new DescribeRouteTablesCommand({
        Filters: [{Name: 'vpc-id', Values: [Vpcs[0]?.VpcId ?? '']}],
      }),
    );
    await ec2.send(
      new CreateRouteCommand({
        RouteTableId: RouteTables[0]?.RouteTableId,
        DestinationCidrBlock,
        VpcPeeringConnectionId,
      }),
    );
  };
  await addRoute('shop-orders', '10.1.0.0/16');
  assert.deepEqual(await failures(NET_2, aws), ALL.slice(2));
  await addRoute('reports', '10.0.0.0/16');
  assert.deepEqual(await failures(NET_2, aws), []);

  await NET_2.setup(aws);
  assert.deepEqual(await failures(NET_2, aws), ALL);
});
