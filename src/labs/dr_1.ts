import {
  BucketAlreadyOwnedByYou,
  CreateBucketCommand,
  DeleteBucketReplicationCommand,
  DeleteObjectCommand,
  GetBucketReplicationCommand,
  GetBucketVersioningCommand,
  GetObjectCommand,
  PutBucketVersioningCommand,
  type BucketVersioningStatus,
} from '@aws-sdk/client-s3';
import {UpdateAssumeRolePolicyCommand} from '@aws-sdk/client-iam';
import type {Aws} from '../floci/aws.ts';
import {policyDocument, putFile, putRole, type StoredFile} from './kit.ts';
import type {Lab} from './lab.ts';

const ROLE = 'photos-replication';
const COPY = 'photos-copy';
const PHOTO: StoredFile = {
  Bucket: 'photos',
  Key: 'teapot.jpg',
  Body: 'a teapot\n',
};

/** Floci names some errors of S3 by code only. */
function isNamed(error: unknown, ...names: readonly string[]): boolean {
  return error instanceof Error && names.includes(error.name);
}

function setVersioning(
  {s3}: Aws,
  Bucket: string,
  Status: BucketVersioningStatus,
): Promise<unknown> {
  return s3.send(
    new PutBucketVersioningCommand({
      Bucket,
      VersioningConfiguration: {Status},
    }),
  );
}

export const DR_1: Lab = {
  id: 'dr-1',
  domain: 'resilient',
  title: 'The photo that someone deleted',
  brief: `Someone deleted \`teapot.jpg\` from the **photos** bucket, and its page is broken. The bucket has versioning on.

The company also wants to survive the loss of the whole Region. The **photos-copy** bucket already exists in **us-west-2**, and the **photos-replication** role has the permissions. Nothing was ever connected.

1. Bring \`teapot.jpg\` back, from what is in the bucket.
2. Replicate every new object of **photos** to **photos-copy**.

Press **t** to use the AWS CLI. The photo is really deleted. Floci keeps the replication rule, but does not copy the objects.`,
  startCommand: 'aws s3api list-object-versions --bucket photos',
  hint: `With versioning on, a delete only puts a **delete marker** on top. Delete the marker, by its version, and the photo is back:

\`aws s3api delete-object --bucket photos --key teapot.jpg --version-id ID\`

Replication needs versioning on **both** sides:

\`aws s3api put-bucket-versioning --bucket photos-copy --versioning-configuration Status=Enabled\`

\`aws iam get-role --role-name photos-replication --query Role.Arn\`

\`aws s3api put-bucket-replication --bucket photos --replication-configuration 'JSON'\`

\`{"Role": "ARN", "Rules": [{"Status": "Enabled", "Priority": 1, "Filter": {}, "DeleteMarkerReplication": {"Status": "Disabled"}, "Destination": {"Bucket": "arn:aws:s3:::photos-copy"}}]}\``,
  lesson: `**Versioning** protects from people: what is deleted or overwritten can come back. **Replication** to another Region protects from losing a Region. One does not replace the other.

Replication only takes objects written **after** the rule. For what was already there, use S3 Batch Replication.

This is the storage part of a disaster recovery plan. The data is in the other Region, and the rest of the system decides the strategy: created when needed (backup and restore), only the core running (pilot light), a small copy running (warm standby), or everything running (active-active).`,
  docUrl:
    'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html',
  checks: [
    {
      name: 'The photo is back',
      async passes({s3}) {
        const {Bucket, Key, Body: original} = PHOTO;
        try {
          const {Body} = await s3.send(new GetObjectCommand({Bucket, Key}));
          return (await Body?.transformToString()) === original;
        } catch (error) {
          if (isNamed(error, 'NoSuchKey')) return false;
          throw error;
        }
      },
    },
    {
      name: 'Both buckets keep versions',
      async passes({s3}) {
        const states = await Promise.all(
          [PHOTO.Bucket, COPY].map(Bucket =>
            s3.send(new GetBucketVersioningCommand({Bucket})),
          ),
        );
        return states.every(({Status}) => Status === 'Enabled');
      },
    },
    {
      name: 'New photos are replicated to us-west-2',
      async passes({s3}) {
        try {
          const {ReplicationConfiguration} = await s3.send(
            new GetBucketReplicationCommand({Bucket: PHOTO.Bucket}),
          );
          return !!ReplicationConfiguration?.Rules?.some(
            ({Status, Filter, Destination}) =>
              Status === 'Enabled' &&
              !Filter?.Prefix &&
              !Filter?.Tag &&
              !Filter?.And &&
              Destination?.Bucket === `arn:aws:s3:::${COPY}`,
          );
        } catch (error) {
          if (isNamed(error, 'ReplicationConfigurationNotFoundError')) {
            return false;
          }
          throw error;
        }
      },
    },
  ],
  async setup(aws) {
    const {s3, iam, accountId} = aws;
    await putFile(aws, PHOTO);
    await s3.send(new DeleteBucketReplicationCommand({Bucket: PHOTO.Bucket}));
    await setVersioning(aws, PHOTO.Bucket, 'Enabled');
    // Again, so that there is a version below the marker.
    await putFile(aws, PHOTO);
    const {Bucket, Key} = PHOTO;
    await s3.send(new DeleteObjectCommand({Bucket, Key}));
    try {
      await s3.send(
        new CreateBucketCommand({
          Bucket: COPY,
          CreateBucketConfiguration: {LocationConstraint: 'us-west-2'},
        }),
      );
    } catch (error) {
      if (!(error instanceof BucketAlreadyOwnedByYou)) throw error;
    }
    await setVersioning(aws, COPY, 'Suspended');
    await putRole(aws, ROLE, {
      replicate: policyDocument(
        {
          Effect: 'Allow',
          Action: ['s3:GetReplicationConfiguration', 's3:ListBucket'],
          Resource: `arn:aws:s3:::${PHOTO.Bucket}`,
        },
        {
          Effect: 'Allow',
          Action: 's3:GetObjectVersionForReplication',
          Resource: `arn:aws:s3:::${PHOTO.Bucket}/*`,
        },
        {
          Effect: 'Allow',
          Action: 's3:ReplicateObject',
          Resource: `arn:aws:s3:::${COPY}/*`,
        },
      ),
    });
    await iam.send(
      new UpdateAssumeRolePolicyCommand({
        RoleName: ROLE,
        PolicyDocument: policyDocument({
          Effect: 'Allow',
          Principal: {Service: 's3.amazonaws.com'},
          Action: 'sts:AssumeRole',
          Condition: {StringEquals: {'aws:SourceAccount': accountId}},
        }),
      }),
    );
  },
};
