import {
  GetPolicyCommand,
  GetPolicyVersionCommand,
  GetRolePolicyCommand,
  ListAttachedRolePoliciesCommand,
  ListRolePoliciesCommand,
  ListRolesCommand,
} from '@aws-sdk/client-iam';
import {ListBucketsCommand, ListObjectsV2Command} from '@aws-sdk/client-s3';
import {
  GetQueueAttributesCommand,
  ListQueuesCommand,
} from '@aws-sdk/client-sqs';
import type {Aws} from '../floci/aws.ts';
import {shortArn, type Link, type Resource} from './infra.ts';
import {readNetwork} from './network.ts';
import {policyLinks} from './policy.ts';
import {SERVICE_READERS} from './services.ts';

/** Finds the resources of one service. A new service is one more of these. */
export type Reader = (aws: Aws) => Promise<Resource[]>;

async function managedPolicy({iam}: Aws, PolicyArn: string): Promise<Link[]> {
  const {Policy} = await iam.send(new GetPolicyCommand({PolicyArn}));
  const {PolicyVersion} = await iam.send(
    new GetPolicyVersionCommand({
      PolicyArn,
      VersionId: Policy?.DefaultVersionId,
    }),
  );
  return policyLinks(decodeURIComponent(PolicyVersion?.Document ?? '{}'));
}

async function inlinePolicy(
  {iam}: Aws,
  RoleName: string,
  PolicyName: string,
): Promise<Link[]> {
  const {PolicyDocument} = await iam.send(
    new GetRolePolicyCommand({RoleName, PolicyName}),
  );
  return policyLinks(decodeURIComponent(PolicyDocument ?? '{}'));
}

const readRoles: Reader = async aws => {
  const {Roles = []} = await aws.iam.send(new ListRolesCommand({}));
  return Promise.all(
    Roles.map(async ({Arn = '', RoleName = ''}) => {
      const [inline, attached] = await Promise.all([
        aws.iam.send(new ListRolePoliciesCommand({RoleName})),
        aws.iam.send(new ListAttachedRolePoliciesCommand({RoleName})),
      ]);
      const links = await Promise.all([
        ...(inline.PolicyNames ?? []).map(name =>
          inlinePolicy(aws, RoleName, name),
        ),
        ...(attached.AttachedPolicies ?? []).map(({PolicyArn = ''}) =>
          managedPolicy(aws, PolicyArn),
        ),
      ]);
      return {
        arn: Arn,
        kind: 'role',
        name: RoleName,
        links: links.flat(),
      };
    }),
  );
};

const readBuckets: Reader = async ({s3}) => {
  const {Buckets = []} = await s3.send(new ListBucketsCommand({}));
  return Promise.all(
    Buckets.map(async ({Name = ''}) => {
      const {Contents = []} = await s3.send(
        new ListObjectsV2Command({Bucket: Name}),
      );
      return {
        arn: `arn:aws:s3:::${Name}`,
        kind: 'bucket',
        name: Name,
        keys: Contents.map(({Key = ''}) => Key),
        links: [],
      };
    }),
  );
};

function deadLetterLinks(redrivePolicy: string | undefined): Link[] {
  if (!redrivePolicy) return [];
  const {deadLetterTargetArn, maxReceiveCount}: Record<string, unknown> =
    JSON.parse(redrivePolicy);
  return [
    {
      kind: 'flow',
      label: `after ${String(maxReceiveCount)} receives`,
      to: String(deadLetterTargetArn),
    },
  ];
}

const readQueues: Reader = async ({sqs}) => {
  const {QueueUrls = []} = await sqs.send(new ListQueuesCommand({}));
  return Promise.all(
    QueueUrls.map(async QueueUrl => {
      const {Attributes = {}} = await sqs.send(
        new GetQueueAttributesCommand({QueueUrl, AttributeNames: ['All']}),
      );
      const arn = Attributes.QueueArn ?? QueueUrl;
      return {
        arn,
        kind: 'queue',
        name: shortArn(arn),
        waiting: Number(Attributes.ApproximateNumberOfMessages ?? 0),
        inFlight: Number(Attributes.ApproximateNumberOfMessagesNotVisible ?? 0),
        links: deadLetterLinks(Attributes.RedrivePolicy),
      };
    }),
  );
};

const READERS: readonly Reader[] = [
  readNetwork,
  readRoles,
  readBuckets,
  readQueues,
  ...SERVICE_READERS,
];

/** Everything the readers know how to find in the account. */
export async function readInfra(aws: Aws): Promise<Resource[]> {
  return (await Promise.all(READERS.map(read => read(aws)))).flat();
}
