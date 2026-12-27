import {
  CreateDistributionCommand,
  CreateOriginAccessControlCommand,
  ListDistributionsCommand,
  type DistributionSummary,
} from '@aws-sdk/client-cloudfront';
import {
  DeletePublicAccessBlockCommand,
  GetBucketPolicyCommand,
  GetPublicAccessBlockCommand,
  PutBucketPolicyCommand,
} from '@aws-sdk/client-s3';
import {randomUUID} from 'node:crypto';
import type {Aws} from '../floci/aws.ts';
import {policyAllows, policyDocument, putFile} from './kit.ts';
import type {Check, Lab} from './lab.ts';

const Bucket = 'site-photos';
const SERVICE = 'cloudfront.amazonaws.com';
/** A managed cache policy of AWS, the same id in every account. */
const CACHING_OPTIMIZED = '658327ea-f89d-4fab-a63d-7e88639e58f6';

/** Floci mixes the distributions of all accounts, so this one has a mark. */
function commentOf({accountId}: Aws): string {
  return `photos of the shop ${accountId}`;
}

async function distributionOf(
  aws: Aws,
): Promise<DistributionSummary | undefined> {
  const {DistributionList} = await aws.cloudfront.send(
    new ListDistributionsCommand({}),
  );
  return DistributionList?.Items?.find(
    ({Comment}) => Comment === commentOf(aws),
  );
}

async function bucketPolicy({s3}: Aws): Promise<string> {
  try {
    const {Policy = '{}'} = await s3.send(new GetBucketPolicyCommand({Bucket}));
    return Policy;
  } catch (error) {
    if (error instanceof Error && error.name === 'NoSuchBucketPolicy') {
      return '{}';
    }
    throw error;
  }
}

function expectReader(
  name: string,
  expected: boolean,
  principal: string,
  sourceArn: (aws: Aws) => Promise<string>,
): Check {
  return {
    name,
    async passes(aws) {
      const allowed = await policyAllows(
        aws,
        await bucketPolicy(aws),
        principal,
        's3:GetObject',
        {'AWS:SourceArn': await sourceArn(aws)},
      );
      return allowed === expected;
    },
  };
}

export const CDN_1: Lab = {
  id: 'cdn-1',
  domain: 'performing',
  title: 'The photos that go around the cache',
  brief: `The photos of the shop are in the **site-photos** bucket, and Amazon CloudFront delivers them close to each customer. The bucket was made **public** for that, so other sites link straight to Amazon S3. The shop pays for every one of those downloads, and nothing is cached.

The distribution already signs its requests with an **origin access control (OAC)**.

1. The bucket policy must let in CloudFront, and only for the distribution of the shop.
2. Nobody else may read the bucket.
3. The bucket must block all public access.

Press **t** to use the AWS CLI. The checks evaluate the bucket policy and make no download.`,
  startCommand:
    "aws cloudfront list-distributions --query 'DistributionList.Items[].[ARN,Comment]'",
  hint: `The distribution of this lab has your account number in its comment:

\`aws sts get-caller-identity --query Account\`

The principal is a service, and the condition says which distribution:

\`{"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Principal": {"Service": "${SERVICE}"}, "Action": "s3:GetObject", "Resource": "arn:aws:s3:::${Bucket}/*", "Condition": {"StringEquals": {"AWS:SourceArn": "ARN"}}}]}\`

\`aws s3api put-bucket-policy --bucket ${Bucket} --policy 'JSON'\`

\`aws s3api put-public-access-block --bucket ${Bucket} --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true\``,
  lesson: `CloudFront does not need a public bucket. With OAC it signs the request, and the bucket policy accepts that signature from **one** distribution. Without the condition, a distribution of any other account could be pointed at your bucket.

CloudFront also helps what is **not** cached. A path such as \`/api/*\` can have a cache time of zero: the request still enters the AWS network near the user and reuses open connections to the origin.

On the exam: content over HTTP, with cache, is **CloudFront**. TCP or UDP, or fixed IP addresses, is **AWS Global Accelerator**. Faster uploads to a distant bucket is **S3 Transfer Acceleration**.`,
  docUrl:
    'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html',
  checks: [
    expectReader(
      'The distribution of the shop reads the photos',
      true,
      SERVICE,
      async aws => (await distributionOf(aws))?.ARN ?? '',
    ),
    expectReader(
      'Refuses the distribution of someone else',
      false,
      SERVICE,
      async () => 'arn:aws:cloudfront::055500002222:distribution/ESTRANGER',
    ),
    expectReader(
      'Refuses a direct download',
      false,
      '"AWS":"*"',
      async () => '',
    ),
    {
      name: 'The bucket blocks public access',
      async passes({s3}) {
        try {
          const {PublicAccessBlockConfiguration: block} = await s3.send(
            new GetPublicAccessBlockCommand({Bucket}),
          );
          return !!(
            block?.BlockPublicAcls &&
            block.IgnorePublicAcls &&
            block.BlockPublicPolicy &&
            block.RestrictPublicBuckets
          );
        } catch (error) {
          if (
            error instanceof Error &&
            error.name === 'NoSuchPublicAccessBlockConfiguration'
          ) {
            return false;
          }
          throw error;
        }
      },
    },
  ],
  async setup(aws) {
    const {s3, cloudfront} = aws;
    await putFile(aws, {Bucket, Key: 'teapot.jpg', Body: 'a teapot\n'});
    await s3.send(new DeletePublicAccessBlockCommand({Bucket}));
    await s3.send(
      new PutBucketPolicyCommand({
        Bucket,
        // The defect: everyone.
        Policy: policyDocument({
          Effect: 'Allow',
          Principal: {AWS: '*'},
          Action: 's3:GetObject',
          Resource: `arn:aws:s3:::${Bucket}/*`,
        }),
      }),
    );
    if (await distributionOf(aws)) return;
    const {OriginAccessControl} = await cloudfront.send(
      new CreateOriginAccessControlCommand({
        OriginAccessControlConfig: {
          Name: commentOf(aws),
          SigningProtocol: 'sigv4',
          SigningBehavior: 'always',
          OriginAccessControlOriginType: 's3',
        },
      }),
    );
    await cloudfront.send(
      new CreateDistributionCommand({
        DistributionConfig: {
          CallerReference: randomUUID(),
          Comment: commentOf(aws),
          Enabled: true,
          Origins: {
            Quantity: 1,
            Items: [
              {
                Id: 'photos',
                DomainName: `${Bucket}.s3.us-east-1.amazonaws.com`,
                OriginAccessControlId: OriginAccessControl?.Id,
                S3OriginConfig: {OriginAccessIdentity: ''},
              },
            ],
          },
          DefaultCacheBehavior: {
            TargetOriginId: 'photos',
            ViewerProtocolPolicy: 'redirect-to-https',
            CachePolicyId: CACHING_OPTIMIZED,
          },
        },
      }),
    );
  },
};
