import assert from 'node:assert/strict';
import {after, test} from 'node:test';
import {
  PutScalingPolicyCommand,
  UpdateAutoScalingGroupCommand,
} from '@aws-sdk/client-auto-scaling';
import {DescribeSubnetsCommand} from '@aws-sdk/client-ec2';
import {createAws} from '../floci/aws.ts';
import {SCALING_1} from './scaling_1.ts';
import {failures} from './testing.ts';

const AutoScalingGroupName = 'web';
const ALL = SCALING_1.checks.map(({name}) => name);
const aws = createAws('100000000131');

after(() => SCALING_1.teardown?.(aws));

test('passes when repaired, and setup breaks it again', async () => {
  const {ec2, scaling} = aws;
  await SCALING_1.setup(aws);
  assert.deepEqual(await failures(SCALING_1, aws), ALL);

  const {Subnets = []} = await ec2.send(new DescribeSubnetsCommand({}));
  await scaling.send(
    new UpdateAutoScalingGroupCommand({
      AutoScalingGroupName,
      MaxSize: 6,
      VPCZoneIdentifier: Subnets.slice(0, 2)
        .map(({SubnetId}) => SubnetId)
        .join(','),
      MixedInstancesPolicy: {
        LaunchTemplate: {
          LaunchTemplateSpecification: {
            LaunchTemplateName: 'web',
            Version: '$Latest',
          },
          Overrides: [{InstanceType: 't3.micro'}, {InstanceType: 't3a.micro'}],
        },
        InstancesDistribution: {
          OnDemandBaseCapacity: 2,
          OnDemandPercentageAboveBaseCapacity: 0,
          SpotAllocationStrategy: 'price-capacity-optimized',
        },
      },
    }),
  );
  assert.deepEqual(await failures(SCALING_1, aws), ALL.slice(1, 2));

  await scaling.send(
    new PutScalingPolicyCommand({
      AutoScalingGroupName,
      PolicyName: 'cpu',
      PolicyType: 'TargetTrackingScaling',
      TargetTrackingConfiguration: {
        PredefinedMetricSpecification: {
          PredefinedMetricType: 'ASGAverageCPUUtilization',
        },
        TargetValue: 50,
      },
    }),
  );
  assert.deepEqual(await failures(SCALING_1, aws), []);

  await SCALING_1.setup(aws);
  assert.deepEqual(await failures(SCALING_1, aws), ALL);
});
