import {
  CreateTableCommand,
  DeleteTableCommand,
  DescribeContinuousBackupsCommand,
  ResourceNotFoundException,
  waitUntilTableExists,
  waitUntilTableNotExists,
} from '@aws-sdk/client-dynamodb';
import {
  CreateVolumeCommand,
  DeleteSnapshotCommand,
  DeleteVolumeCommand,
  DescribeSnapshotsCommand,
  DescribeVolumesCommand,
  type Volume,
} from '@aws-sdk/client-ec2';
import {
  DeleteBucketLifecycleCommand,
  GetBucketLifecycleConfigurationCommand,
  GetBucketVersioningCommand,
  PutBucketVersioningCommand,
  type LifecycleRule,
} from '@aws-sdk/client-s3';
import type {Aws} from '../floci/aws.ts';
import {named, putFile, type StoredFile} from './kit.ts';
import type {Lab} from './lab.ts';

const TableName = 'orders';
const DISK = 'invoices';
const PHOTO: StoredFile = {
  Bucket: 'product-photos',
  Key: 'teapot.jpg',
  Body: 'a teapot\n',
};
const {Bucket} = PHOTO;

async function volumesOf({ec2}: Aws): Promise<Volume[]> {
  const {Volumes = []} = await ec2.send(new DescribeVolumesCommand({}));
  return Volumes;
}

/** The active rules that reach every photo. */
async function photoRules({s3}: Aws): Promise<LifecycleRule[]> {
  try {
    const {Rules = []} = await s3.send(
      new GetBucketLifecycleConfigurationCommand({Bucket}),
    );
    return Rules.filter(
      ({Status, Filter}) =>
        Status === 'Enabled' && !Filter?.Prefix && !Filter?.Tag && !Filter?.And,
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === 'NoSuchLifecycleConfiguration'
    ) {
      return [];
    }
    throw error;
  }
}

async function putOrders({dynamodb}: Aws): Promise<void> {
  const wait = {client: dynamodb, minDelay: 1, maxDelay: 1, maxWaitTime: 30};
  try {
    await dynamodb.send(new DeleteTableCommand({TableName}));
    await waitUntilTableNotExists(wait, {TableName});
  } catch (error) {
    if (!(error instanceof ResourceNotFoundException)) throw error;
  }
  await dynamodb.send(
    new CreateTableCommand({
      TableName,
      AttributeDefinitions: [{AttributeName: 'order_id', AttributeType: 'S'}],
      KeySchema: [{AttributeName: 'order_id', KeyType: 'HASH'}],
      BillingMode: 'PAY_PER_REQUEST',
    }),
  );
  await waitUntilTableExists(wait, {TableName});
}

export const JOIN_DATA: Lab = {
  id: 'join-data',
  domain: 'resilient',
  title: 'The recovery plan that is only on paper',
  brief: `This lab joins the topics of **Data**. The shop has a recovery plan. Nobody ever configured it, and an audit is next week.

| Data | Where | What the plan promises |
|---|---|---|
| Orders | **${TableName}** table, DynamoDB | Go back to **any second** of the last 35 days |
| Photos | **${Bucket}** bucket, S3 | Bring back what is deleted or overwritten, for **90 days** |
| Invoices | **${DISK}** volume, Amazon EBS | The disk is **encrypted**, with the data it has today |

There is also a request about cost. Some photos are opened every day and others are forgotten for months, and nobody can say which. Each one must open at once.

1. Make the promise about the orders true.
2. Make the promise about the photos true. After 90 days, an old version is deleted. A current photo is **never** deleted by a rule.
3. Move every photo to the storage class for a use that **nobody can predict**, within 30 days.
4. Make an encrypted volume from the data of **${DISK}**. You may keep or delete the old one.

Press **t** to use the AWS CLI. The checks read the configuration.`,
  startCommand:
    "aws ec2 describe-volumes --query 'Volumes[].[VolumeId,Encrypted,AvailabilityZone,Tags[0].Value]'",
  hint: `**Orders.** This is point-in-time recovery:

\`aws dynamodb update-continuous-backups --table-name ${TableName} --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true\`

**Photos.** First the versions, and then one rule for the old ones and for the class:

\`aws s3api put-bucket-versioning --bucket ${Bucket} --versioning-configuration Status=Enabled\`

\`aws s3api put-bucket-lifecycle-configuration --bucket ${Bucket} --lifecycle-configuration 'JSON'\`

\`{"Rules": [{"ID": "photos", "Status": "Enabled", "Filter": {"Prefix": ""}, "Transitions": [{"Days": 0, "StorageClass": "INTELLIGENT_TIERING"}], "NoncurrentVersionExpiration": {"NoncurrentDays": 90}}]}\`

**Invoices.** A volume cannot become encrypted. A new one can come from its snapshot:

\`aws ec2 create-snapshot --volume-id ID\`

\`aws ec2 create-volume --snapshot-id ID --encrypted --availability-zone us-east-1a --volume-type gp3\``,
  lesson: `Each kind of data goes back in its own way:

| Data | A mistake of someone | What it does not cover |
|---|---|---|
| DynamoDB | Point-in-time recovery, to a new table | The loss of the Region: global tables |
| S3 | Versioning | The loss of the Region: replication |
| EBS | Snapshots | What was written after the last one |
| RDS | Automated backups, to a new instance | A fast failover: Multi-AZ |

A replica is not a backup. The mistake is replicated too.

Encryption of a disk is decided when it is created. The way there is always snapshot, and then an encrypted copy. It is the same for an RDS database.

**S3 Intelligent-Tiering** charges a small fee to watch each object, and has no charge to read it back. With a pattern that is known, a rule to Standard-IA or Glacier is cheaper.

On the exam, look for the two numbers: how much data can be lost (**RPO**), and how long it can take to come back (**RTO**).`,
  docUrl:
    'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html',
  checks: [
    {
      name: 'Orders go back to any second',
      async passes({dynamodb}) {
        const {ContinuousBackupsDescription: backups} = await dynamodb.send(
          new DescribeContinuousBackupsCommand({TableName}),
        );
        const {PointInTimeRecoveryStatus, RecoveryPeriodInDays = 35} =
          backups?.PointInTimeRecoveryDescription ?? {};
        return (
          PointInTimeRecoveryStatus === 'ENABLED' && RecoveryPeriodInDays === 35
        );
      },
    },
    {
      name: 'A deleted photo can come back',
      async passes({s3}) {
        const {Status} = await s3.send(
          new GetBucketVersioningCommand({Bucket}),
        );
        return Status === 'Enabled';
      },
    },
    {
      name: 'Old versions stay for 90 days, and photos for good',
      async passes(aws) {
        const rules = await photoRules(aws);
        const ends = rules.flatMap(
          ({NoncurrentVersionExpiration: old}) => old ?? [],
        );
        return (
          ends.length > 0 &&
          ends.every(
            ({NoncurrentDays, NewerNoncurrentVersions}) =>
              NoncurrentDays === 90 && !NewerNoncurrentVersions,
          ) &&
          !rules.some(({Expiration}) => Expiration?.Days ?? Expiration?.Date)
        );
      },
    },
    {
      name: 'Photos are in the class for an unknown use',
      async passes(aws) {
        const moves = (await photoRules(aws)).flatMap(
          ({Transitions = []}) => Transitions,
        );
        return (
          moves.some(({Days = 0}) => Days <= 30) &&
          moves.every(
            ({StorageClass}) => StorageClass === 'INTELLIGENT_TIERING',
          )
        );
      },
    },
    {
      name: 'The invoices are on an encrypted disk',
      passes: async aws =>
        (await volumesOf(aws)).some(
          ({Encrypted, SnapshotId}) => Encrypted && SnapshotId,
        ),
    },
  ],
  async setup(aws) {
    const {ec2, s3} = aws;
    await putOrders(aws);
    await putFile(aws, PHOTO);
    await s3.send(new DeleteBucketLifecycleCommand({Bucket}));
    await s3.send(
      new PutBucketVersioningCommand({
        Bucket,
        VersioningConfiguration: {Status: 'Suspended'},
      }),
    );
    for (const {VolumeId} of await volumesOf(aws)) {
      await ec2.send(new DeleteVolumeCommand({VolumeId}));
    }
    const {Snapshots = []} = await ec2.send(
      new DescribeSnapshotsCommand({OwnerIds: ['self']}),
    );
    for (const {SnapshotId} of Snapshots) {
      await ec2.send(new DeleteSnapshotCommand({SnapshotId}));
    }
    await ec2.send(
      new CreateVolumeCommand({
        AvailabilityZone: 'us-east-1a',
        Size: 8,
        VolumeType: 'gp3',
        ...named('volume', DISK),
      }),
    );
  },
};
