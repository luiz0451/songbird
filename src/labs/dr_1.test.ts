import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  DeleteObjectCommand,
  ListObjectVersionsCommand,
  PutBucketReplicationCommand,
  PutBucketVersioningCommand,
} from '@aws-sdk/client-s3';
import {createAws} from '../floci/aws.ts';
import {DR_1} from './dr_1.ts';
import {failures} from './testing.ts';

const [PHOTO, VERSIONS, REPLICATION] = DR_1.checks.map(({name}) => name);

test('passes with the photo back and a rule, and setup breaks it again', async () => {
  const aws = createAws('100000000101');
  const {s3} = aws;
  await DR_1.setup(aws);
  const start = [PHOTO, VERSIONS, REPLICATION];
  assert.deepEqual(await failures(DR_1, aws), start);

  const {DeleteMarkers = []} = await s3.send(
    new ListObjectVersionsCommand({Bucket: 'photos'}),
  );
  await s3.send(
    new DeleteObjectCommand({
      Bucket: 'photos',
      Key: 'teapot.jpg',
      VersionId: DeleteMarkers.find(({IsLatest}) => IsLatest)?.VersionId,
    }),
  );
  assert.deepEqual(await failures(DR_1, aws), [VERSIONS, REPLICATION]);

  await s3.send(
    new PutBucketVersioningCommand({
      Bucket: 'photos-copy',
      VersioningConfiguration: {Status: 'Enabled'},
    }),
  );
  await s3.send(
    new PutBucketReplicationCommand({
      Bucket: 'photos',
      ReplicationConfiguration: {
        Role: `arn:aws:iam::${aws.accountId}:role/photos-replication`,
        Rules: [
          {
            Status: 'Enabled',
            Priority: 1,
            Filter: {},
            DeleteMarkerReplication: {Status: 'Disabled'},
            Destination: {Bucket: 'arn:aws:s3:::photos-copy'},
          },
        ],
      },
    }),
  );
  assert.deepEqual(await failures(DR_1, aws), []);

  await DR_1.setup(aws);
  assert.deepEqual(await failures(DR_1, aws), start);
});
