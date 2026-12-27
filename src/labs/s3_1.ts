import {
  GetBucketLifecycleConfigurationCommand,
  PutBucketLifecycleConfigurationCommand,
  PutBucketVersioningCommand,
  type LifecycleRule,
} from '@aws-sdk/client-s3';
import type {Aws} from '../floci/aws.ts';
import {putFile, type StoredFile} from './kit.ts';
import type {Check, Lab} from './lab.ts';

const Bucket = 'archive';
const LOG: StoredFile = {Bucket, Key: 'logs/december.log', Body: 'GET /\n'};
const INVOICE: StoredFile = {Bucket, Key: 'invoices/1.pdf', Body: 'total 12\n'};

async function rulesFor({s3}: Aws, key: string): Promise<LifecycleRule[]> {
  const {Rules = []} = await s3.send(
    new GetBucketLifecycleConfigurationCommand({Bucket}),
  );
  return Rules.filter(({Status, Filter}) => {
    const prefix = Filter?.Prefix ?? Filter?.And?.Prefix ?? '';
    // No object of the lab has a tag, or a size worth a filter.
    const isPlain = !Filter?.Tag && !Filter?.And?.Tags?.length;
    return Status === 'Enabled' && isPlain && key.startsWith(prefix);
  });
}

/** Where an object of this age is, or `deleted`, by the rules of the bucket. */
async function classAt(aws: Aws, key: string, age: number): Promise<string> {
  const rules = await rulesFor(aws, key);
  if (rules.some(({Expiration}) => (Expiration?.Days ?? Infinity) <= age)) {
    return 'deleted';
  }
  const past = rules
    .flatMap(({Transitions = []}) => Transitions)
    .filter(({Days = 0}) => Days <= age)
    .toSorted((one, other) => (one.Days ?? 0) - (other.Days ?? 0));
  return past.at(-1)?.StorageClass ?? 'STANDARD';
}

function expectClasses(
  name: string,
  key: string,
  expected: Readonly<Record<number, string>>,
): Check {
  return {
    name,
    async passes(aws) {
      for (const [age, storageClass] of Object.entries(expected)) {
        if ((await classAt(aws, key, Number(age))) !== storageClass) {
          return false;
        }
      }
      return true;
    },
  };
}

export const S3_1: Lab = {
  id: 's3-1',
  domain: 'cost',
  title: 'The rule that would delete the invoices',
  brief: `The **archive** bucket has versioning on and two prefixes: \`logs/\` and \`invoices/\`. One lifecycle rule deletes **everything** after a year. The invoices must stay for ten years, and the logs cost too much until they go.

1. Logs stay in S3 Standard for 30 days, while the team reads them.
2. From day 30 they are rarely read, but must open at once: **S3 Standard-IA**.
3. From day 90 they are only for audits, which can wait hours: **S3 Glacier Flexible Retrieval**, called \`GLACIER\` in the API.
4. Logs are deleted after 365 days, and an old version of a log 30 days after it stops being the current one.
5. No rule touches the invoices.

Press **t** to use the AWS CLI. No time passes here: the checks calculate what your rules do to an object of each age.`,
  startCommand: 'aws s3api get-bucket-lifecycle-configuration --bucket archive',
  hint: `The command replaces **every** rule of the bucket:

\`aws s3api put-bucket-lifecycle-configuration --bucket archive --lifecycle-configuration 'JSON'\`

One rule is enough. It has these parts:

\`{"Rules": [{"ID": "logs", "Status": "Enabled", "Filter": {"Prefix": "logs/"}, "Transitions": [{"Days": 30, "StorageClass": "STANDARD_IA"}], "Expiration": {"Days": 365}, "NoncurrentVersionExpiration": {"NoncurrentDays": 30}}]}\`

What is missing from it?`,
  lesson: `A rule with an empty prefix is for the whole bucket. The prefix is what separates data with different lives.

With versioning on, \`Expiration\` only puts a delete marker over the object. The bytes stay as an old version, and you keep paying for them until \`NoncurrentVersionExpiration\`.

This works because the access pattern is **known**. When it is unknown or changes, the exam looks for S3 Intelligent-Tiering, which moves each object by its use.`,
  docUrl:
    'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html',
  checks: [
    expectClasses('Logs are in Standard, and then in Standard-IA', LOG.Key, {
      29: 'STANDARD',
      30: 'STANDARD_IA',
      89: 'STANDARD_IA',
    }),
    expectClasses('Logs are archived from day 90', LOG.Key, {
      90: 'GLACIER',
      364: 'GLACIER',
    }),
    expectClasses('Logs are deleted after a year', LOG.Key, {365: 'deleted'}),
    {
      name: 'Old versions of logs are deleted after 30 days',
      async passes(aws) {
        const rules = await rulesFor(aws, LOG.Key);
        return rules.some(
          ({NoncurrentVersionExpiration: old}) =>
            old?.NoncurrentDays === 30 && !old.NewerNoncurrentVersions,
        );
      },
    },
    {
      name: 'No rule touches the invoices',
      passes: async aws => !(await rulesFor(aws, INVOICE.Key)).length,
    },
  ],
  async setup(aws) {
    await putFile(aws, LOG);
    await putFile(aws, INVOICE);
    await aws.s3.send(
      new PutBucketVersioningCommand({
        Bucket,
        VersioningConfiguration: {Status: 'Enabled'},
      }),
    );
    await aws.s3.send(
      new PutBucketLifecycleConfigurationCommand({
        Bucket,
        LifecycleConfiguration: {
          Rules: [
            {
              ID: 'clean-up',
              Status: 'Enabled',
              // The defect: the whole bucket.
              Filter: {Prefix: ''},
              Expiration: {Days: 365},
            },
          ],
        },
      }),
    );
  },
};
