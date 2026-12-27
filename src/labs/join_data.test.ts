import assert from 'node:assert/strict';
import {test} from 'node:test';
import {UpdateContinuousBackupsCommand} from '@aws-sdk/client-dynamodb';
import {
  CopySnapshotCommand,
  CreateSnapshotCommand,
  CreateVolumeCommand,
  DescribeVolumesCommand,
} from '@aws-sdk/client-ec2';
import {
  PutBucketLifecycleConfigurationCommand,
  PutBucketVersioningCommand,
  type LifecycleRule,
} from '@aws-sdk/client-s3';
import {createAws, type Aws} from '../floci/aws.ts';
import {JOIN_DATA} from './join_data.ts';
import {failures} from './testing.ts';

const Bucket = 'product-photos';
const RULE: LifecycleRule = {
  ID: 'photos',
  Status: 'Enabled',
  Filter: {Prefix: ''},
  Transitions: [{Days: 0, StorageClass: 'INTELLIGENT_TIERING'}],
  NoncurrentVersionExpiration: {NoncurrentDays: 90},
};
const [ORDERS, DELETED, KEPT, CLASS, DISK] = JOIN_DATA.checks.map(
  ({name}) => name,
);
const ALL = [ORDERS, DELETED, KEPT, CLASS, DISK];

async function putRule({s3}: Aws, rule: LifecycleRule): Promise<void> {
  await s3.send(
    new PutBucketLifecycleConfigurationCommand({
      Bucket,
      LifecycleConfiguration: {Rules: [rule]},
    }),
  );
}

/** By the two ways: a copy of the snapshot, or the volume itself. */
async function encryptDisk({ec2}: Aws, withCopy: boolean): Promise<void> {
  const {Volumes = []} = await ec2.send(new DescribeVolumesCommand({}));
  const taken = await ec2.send(
    new CreateSnapshotCommand({VolumeId: Volumes[0]?.VolumeId}),
  );
  const {SnapshotId} = withCopy
    ? await ec2.send(
        new CopySnapshotCommand({
          SourceRegion: 'us-east-1',
          SourceSnapshotId: taken.SnapshotId,
          Encrypted: true,
        }),
      )
    : taken;
  await ec2.send(
    new CreateVolumeCommand({
      AvailabilityZone: 'us-east-1a',
      SnapshotId,
      Encrypted: true,
    }),
  );
}

test('passes when every promise is kept, and setup breaks it again', async () => {
  const aws = createAws('100000000242');
  await JOIN_DATA.setup(aws);
  assert.deepEqual(await failures(JOIN_DATA, aws), ALL);
  await aws.dynamodb.send(
    new UpdateContinuousBackupsCommand({
      TableName: 'orders',
      PointInTimeRecoverySpecification: {PointInTimeRecoveryEnabled: true},
    }),
  );
  await aws.s3.send(
    new PutBucketVersioningCommand({
      Bucket,
      VersioningConfiguration: {Status: 'Enabled'},
    }),
  );
  await putRule(aws, RULE);
  await encryptDisk(aws, true);
  assert.deepEqual(await failures(JOIN_DATA, aws), []);
  await JOIN_DATA.setup(aws);
  assert.deepEqual(await failures(JOIN_DATA, aws), ALL);
});

test('refuses a rule that deletes photos, and an empty encrypted disk', async () => {
  const aws = createAws('100000000243');
  await JOIN_DATA.setup(aws);
  await putRule(aws, {...RULE, Expiration: {Days: 365}});
  await aws.ec2.send(
    new CreateVolumeCommand({
      AvailabilityZone: 'us-east-1a',
      Size: 8,
      Encrypted: true,
    }),
  );
  assert.deepEqual(await failures(JOIN_DATA, aws), [
    ORDERS,
    DELETED,
    KEPT,
    DISK,
  ]);
});
