import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ListDistributionsCommand} from '@aws-sdk/client-cloudfront';
import {
  PutBucketPolicyCommand,
  PutPublicAccessBlockCommand,
} from '@aws-sdk/client-s3';
import {policyDocument} from './kit.ts';
import {createAws} from '../floci/aws.ts';
import {CDN_1} from './cdn_1.ts';
import {failures} from './testing.ts';

const Bucket = 'site-photos';
const [SHOP, STRANGER, DIRECT, BLOCK] = CDN_1.checks.map(({name}) => name);

test('only the distribution of the shop passes, and setup breaks it again', async () => {
  const aws = createAws('100000000151');
  const {s3} = aws;
  await CDN_1.setup(aws);
  const start = [STRANGER, DIRECT, BLOCK];
  assert.deepEqual(await failures(CDN_1, aws), start);

  const {DistributionList} = await aws.cloudfront.send(
    new ListDistributionsCommand({}),
  );
  const arn = DistributionList?.Items?.find(({Comment}) =>
    Comment?.endsWith(aws.accountId),
  )?.ARN;
  const letIn = (condition?: string) =>
    s3.send(
      new PutBucketPolicyCommand({
        Bucket,
        Policy: policyDocument({
          Effect: 'Allow',
          Principal: {Service: 'cloudfront.amazonaws.com'},
          Action: 's3:GetObject',
          Resource: `arn:aws:s3:::${Bucket}/*`,
          ...(condition && {
            Condition: {StringEquals: {'AWS:SourceArn': condition}},
          }),
        }),
      }),
    );
  await letIn();
  await s3.send(
    new PutPublicAccessBlockCommand({
      Bucket,
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        IgnorePublicAcls: true,
        BlockPublicPolicy: true,
        RestrictPublicBuckets: true,
      },
    }),
  );
  assert.deepEqual(await failures(CDN_1, aws), [STRANGER]);
  await letIn('arn:aws:cloudfront::1:distribution/OTHER');
  assert.deepEqual(await failures(CDN_1, aws), [SHOP]);
  await letIn(arn);
  assert.deepEqual(await failures(CDN_1, aws), []);

  await CDN_1.setup(aws);
  assert.deepEqual(await failures(CDN_1, aws), start);
});
