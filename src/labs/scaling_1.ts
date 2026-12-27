import {
  CreateAutoScalingGroupCommand,
  DeleteAutoScalingGroupCommand,
  DescribeAutoScalingGroupsCommand,
  DescribePoliciesCommand,
  waitUntilGroupNotExists,
  type AutoScalingGroup,
} from '@aws-sdk/client-auto-scaling';
import {
  CreateLaunchTemplateCommand,
  DescribeLaunchTemplatesCommand,
  DescribeSubnetsCommand,
} from '@aws-sdk/client-ec2';
import type {Aws} from '../floci/aws.ts';
import type {Lab} from './lab.ts';

const GROUP = 'web';
const LaunchTemplateName = 'web';

async function readGroup({scaling}: Aws): Promise<AutoScalingGroup> {
  const {AutoScalingGroups = []} = await scaling.send(
    new DescribeAutoScalingGroupsCommand({AutoScalingGroupNames: [GROUP]}),
  );
  return (
    AutoScalingGroups[0] ?? {
      AutoScalingGroupName: undefined,
      MinSize: 0,
      MaxSize: 0,
      DesiredCapacity: 0,
      DefaultCooldown: 0,
      AvailabilityZones: [],
      HealthCheckType: undefined,
      CreatedTime: undefined,
    }
  );
}

async function removeGroup(aws: Aws): Promise<void> {
  const {scaling} = aws;
  if (!(await readGroup(aws)).AutoScalingGroupName) return;
  await scaling.send(
    new DeleteAutoScalingGroupCommand({
      AutoScalingGroupName: GROUP,
      ForceDelete: true,
    }),
  );
  await waitUntilGroupNotExists(
    {client: scaling, minDelay: 1, maxDelay: 1, maxWaitTime: 60},
    {AutoScalingGroupNames: [GROUP]},
  );
}

export const SCALING_1: Lab = {
  id: 'scaling-1',
  domain: 'cost',
  title: 'The servers that do not grow',
  brief: `The web servers of the shop are in the **web** Auto Scaling group. It has one Availability Zone, only On-Demand Instances of one type, and nothing that tells it to grow. Any server can stop at any moment and the customer does not notice, because the session is not kept in the server.

1. The group must use at least **two Availability Zones** and go up to **6** instances.
2. It must follow the load by itself, and keep the average CPU near **50%**.
3. The first **2** instances are On-Demand. Everything above them is **Spot**, with at least two instance types.

Press **t** to use the AWS CLI. The group wants zero instances here, so that nothing starts on your computer. Leave the minimum and the desired capacity as they are.`,
  startCommand:
    "aws autoscaling describe-auto-scaling-groups --query 'AutoScalingGroups[].[AvailabilityZones,MaxSize,MixedInstancesPolicy]'",
  hint: `The zones come from the subnets:

\`aws ec2 describe-subnets --query 'Subnets[].[SubnetId,AvailabilityZone]'\`

\`aws autoscaling update-auto-scaling-group --auto-scaling-group-name web --max-size 6 --vpc-zone-identifier SUBNET,SUBNET --mixed-instances-policy 'JSON'\`

\`{"LaunchTemplate": {"LaunchTemplateSpecification": {"LaunchTemplateName": "web", "Version": "$Latest"}, "Overrides": [{"InstanceType": "t3.micro"}, {"InstanceType": "t3a.micro"}]}, "InstancesDistribution": {"OnDemandBaseCapacity": 2, "OnDemandPercentageAboveBaseCapacity": 0, "SpotAllocationStrategy": "price-capacity-optimized"}}\`

\`aws autoscaling put-scaling-policy --auto-scaling-group-name web --policy-name cpu --policy-type TargetTrackingScaling --target-tracking-configuration '{"PredefinedMetricSpecification": {"PredefinedMetricType": "ASGAverageCPUUtilization"}, "TargetValue": 50}'\``,
  lesson: `**Target tracking** works like a thermostat: you give the value, and it adds and removes instances. Use step scaling to react in a different way to each size of alarm, scheduled scaling for a known hour, and predictive scaling for a pattern that repeats.

**Spot** is spare capacity at a discount, that AWS can take back with a two-minute notice. It fits what can be interrupted. More instance types and zones give more places to find it.

The base that is always on is what a **Savings Plan** or Reserved Instances make cheaper. On the exam, "steady for years" is a commitment, "can be interrupted" is Spot, and "short and cannot stop" is On-Demand.`,
  docUrl:
    'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-mixed-instances-groups.html',
  checks: [
    {
      name: 'It uses two zones and goes up to 6 instances',
      async passes(aws) {
        const {AvailabilityZones = [], MaxSize} = await readGroup(aws);
        return new Set(AvailabilityZones).size >= 2 && MaxSize === 6;
      },
    },
    {
      name: 'It keeps the CPU near 50%',
      async passes({scaling}) {
        const {ScalingPolicies = []} = await scaling.send(
          new DescribePoliciesCommand({AutoScalingGroupName: GROUP}),
        );
        return ScalingPolicies.some(
          ({TargetTrackingConfiguration: target}) =>
            target?.TargetValue === 50 &&
            target.PredefinedMetricSpecification?.PredefinedMetricType ===
              'ASGAverageCPUUtilization',
        );
      },
    },
    {
      name: 'Two are On-Demand and the others are Spot',
      async passes(aws) {
        const {MixedInstancesPolicy: mix} = await readGroup(aws);
        const {OnDemandBaseCapacity, OnDemandPercentageAboveBaseCapacity} =
          mix?.InstancesDistribution ?? {};
        return (
          OnDemandBaseCapacity === 2 &&
          OnDemandPercentageAboveBaseCapacity === 0
        );
      },
    },
    {
      name: 'It can choose between instance types',
      async passes(aws) {
        const {MixedInstancesPolicy: mix} = await readGroup(aws);
        const overrides = mix?.LaunchTemplate?.Overrides ?? [];
        const types = new Set(overrides.map(({InstanceType}) => InstanceType));
        types.delete(undefined);
        return types.size >= 2;
      },
    },
  ],
  async setup(aws) {
    const {ec2, scaling} = aws;
    await removeGroup(aws);
    const {LaunchTemplates = []} = await ec2.send(
      new DescribeLaunchTemplatesCommand({}),
    );
    if (
      !LaunchTemplates.some(
        template => template.LaunchTemplateName === LaunchTemplateName,
      )
    ) {
      await ec2.send(
        new CreateLaunchTemplateCommand({
          LaunchTemplateName,
          LaunchTemplateData: {
            ImageId: 'ami-12345678',
            InstanceType: 't3.micro',
          },
        }),
      );
    }
    const {Subnets = []} = await ec2.send(new DescribeSubnetsCommand({}));
    await scaling.send(
      new CreateAutoScalingGroupCommand({
        AutoScalingGroupName: GROUP,
        LaunchTemplate: {LaunchTemplateName, Version: '$Latest'},
        MinSize: 0,
        MaxSize: 2,
        DesiredCapacity: 0,
        VPCZoneIdentifier: Subnets[0]?.SubnetId,
      }),
    );
  },
  teardown: removeGroup,
};
