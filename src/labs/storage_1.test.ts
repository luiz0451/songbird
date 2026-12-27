import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  DescribeSubnetsCommand,
  DescribeVolumesCommand,
  ModifyVolumeCommand,
} from '@aws-sdk/client-ec2';
import {
  CreateMountTargetCommand,
  DescribeFileSystemsCommand,
  PutLifecycleConfigurationCommand,
} from '@aws-sdk/client-efs';
import {createAws} from '../floci/aws.ts';
import {STORAGE_1} from './storage_1.ts';
import {failures} from './testing.ts';

const [, ZONE_B, UNUSED, IOPS] = STORAGE_1.checks.map(({name}) => name);

test('passes when repaired, and setup breaks it again', async () => {
  const aws = createAws('100000000071');
  const {ec2, efs} = aws;
  await STORAGE_1.setup(aws);
  assert.deepEqual(await failures(STORAGE_1, aws), [ZONE_B, UNUSED, IOPS]);

  const {FileSystems = []} = await efs.send(new DescribeFileSystemsCommand({}));
  const FileSystemId = FileSystems[0]?.FileSystemId;
  const {Subnets = []} = await ec2.send(
    new DescribeSubnetsCommand({
      Filters: [{Name: 'availability-zone', Values: ['us-east-1b']}],
    }),
  );
  await efs.send(
    new CreateMountTargetCommand({
      FileSystemId,
      SubnetId: Subnets[0]?.SubnetId,
    }),
  );
  await efs.send(
    new PutLifecycleConfigurationCommand({
      FileSystemId,
      LifecyclePolicies: [{TransitionToIA: 'AFTER_30_DAYS'}],
    }),
  );
  const {Volumes = []} = await ec2.send(new DescribeVolumesCommand({}));
  const VolumeId = Volumes[0]?.VolumeId;
  await ec2.send(
    new ModifyVolumeCommand({VolumeId, VolumeType: 'io2', Iops: 6000}),
  );
  assert.deepEqual(await failures(STORAGE_1, aws), [IOPS]);
  await ec2.send(
    new ModifyVolumeCommand({VolumeId, VolumeType: 'gp3', Iops: 6000}),
  );
  assert.deepEqual(await failures(STORAGE_1, aws), []);

  await STORAGE_1.setup(aws);
  assert.deepEqual(await failures(STORAGE_1, aws), [ZONE_B, UNUSED, IOPS]);
});
