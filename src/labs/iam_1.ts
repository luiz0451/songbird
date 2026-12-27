import {
  CreateRoleCommand,
  DeleteRoleCommand,
  DeleteRolePolicyCommand,
  DetachRolePolicyCommand,
  ListAttachedRolePoliciesCommand,
  ListRolePoliciesCommand,
  NoSuchEntityException,
  PutRolePolicyCommand,
} from '@aws-sdk/client-iam';
import {
  CreateBucketCommand,
  DeleteBucketPolicyCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3ServiceException,
  type S3Client,
} from '@aws-sdk/client-s3';
import type {Aws} from '../floci/aws.ts';
import type {Check, Lab} from './lab.ts';

const ROLE = 'report-reader';
const POLICY = 'read-reports';
const REPORTS = {
  Bucket: 'reports',
  Key: 'january.csv',
  Body: 'month,total\njanuary,1200\n',
};
const PAYROLL = {
  Bucket: 'payroll',
  Key: 'salaries.csv',
  Body: 'name,salary\nana,9000\n',
};

/** Only a denial counts as "not allowed". Any other error is a broken lab. */
async function isAllowed(request: Promise<unknown>): Promise<boolean> {
  try {
    await request;
    return true;
  } catch (error) {
    if (error instanceof S3ServiceException && error.name === 'AccessDenied') {
      return false;
    }
    throw error;
  }
}

async function readObject(
  s3: S3Client,
  {Bucket, Key}: {Bucket: string; Key: string},
): Promise<void> {
  const {Body} = await s3.send(new GetObjectCommand({Bucket, Key}));
  // An unread body keeps the connection, and the process, open.
  await Body?.transformToByteArray();
}

function asApp(
  name: string,
  expected: 'allowed' | 'denied',
  request: (s3: S3Client) => Promise<unknown>,
): Check {
  return {
    name,
    async passes(aws) {
      const allowed = await isAllowed(request((await aws.as(ROLE)).s3));
      return allowed === (expected === 'allowed');
    },
  };
}

async function deleteRole({iam}: Aws): Promise<void> {
  const RoleName = ROLE;
  try {
    const [attached, inline] = await Promise.all([
      iam.send(new ListAttachedRolePoliciesCommand({RoleName})),
      iam.send(new ListRolePoliciesCommand({RoleName})),
    ]);
    await Promise.all([
      ...(attached.AttachedPolicies ?? []).map(({PolicyArn}) =>
        iam.send(new DetachRolePolicyCommand({RoleName, PolicyArn})),
      ),
      ...(inline.PolicyNames ?? []).map(PolicyName =>
        iam.send(new DeleteRolePolicyCommand({RoleName, PolicyName})),
      ),
    ]);
    await iam.send(new DeleteRoleCommand({RoleName}));
  } catch (error) {
    if (!(error instanceof NoSuchEntityException)) throw error;
  }
}

export const IAM_1: Lab = {
  id: 'iam-1',
  title: 'The role that cannot read the report',
  brief: `An application uses the **report-reader** role to read \`reports/january.csv\` from Amazon S3. It gets **AccessDenied**, even though the role has the **read-reports** policy.

Fix the permission. The application may only read objects in the **reports** bucket. It must not write, delete, or read other buckets.

Press **t** to use the AWS CLI.`,
  startCommand:
    'aws iam get-role-policy --role-name report-reader --policy-name read-reports',
  hint: 'Compare the action in the policy with the ARN in Resource. Does the action work on the bucket or on the objects in it?',
  lesson: `**s3:GetObject** works on objects, so Resource must be the ARN of the objects: \`arn:aws:s3:::reports/*\`. The ARN without \`/*\` is the bucket itself, used by actions such as **s3:ListBucket**.

On the exam, \`s3:*\` would also clear the error, but it loses to the least-privilege option.`,
  docUrl:
    'https://docs.aws.amazon.com/AmazonS3/latest/userguide/security_iam_service-with-iam.html',
  checks: [
    asApp('Reads reports/january.csv', 'allowed', s3 =>
      readObject(s3, REPORTS),
    ),
    // Writes the same content, so a wrong policy does no harm to the scenario.
    asApp('Cannot write to reports', 'denied', s3 =>
      s3.send(new PutObjectCommand(REPORTS)),
    ),
    // The key does not exist: S3 checks the permission before the object.
    asApp('Cannot delete from reports', 'denied', s3 =>
      s3.send(
        new DeleteObjectCommand({Bucket: REPORTS.Bucket, Key: 'missing'}),
      ),
    ),
    asApp('Cannot read payroll', 'denied', s3 => readObject(s3, PAYROLL)),
  ],
  async setup(aws) {
    await deleteRole(aws);
    for (const file of [REPORTS, PAYROLL]) {
      const {Bucket} = file;
      await aws.s3.send(new CreateBucketCommand({Bucket}));
      await aws.s3.send(new DeleteBucketPolicyCommand({Bucket}));
      await aws.s3.send(new PutObjectCommand(file));
    }
    await aws.iam.send(
      new CreateRoleCommand({
        RoleName: ROLE,
        AssumeRolePolicyDocument: JSON.stringify({
          Version: '2012-10-17',
          Statement: [
            {
              Effect: 'Allow',
              Principal: {AWS: `arn:aws:iam::${aws.accountId}:root`},
              Action: 'sts:AssumeRole',
            },
          ],
        }),
      }),
    );
    await aws.iam.send(
      new PutRolePolicyCommand({
        RoleName: ROLE,
        PolicyName: POLICY,
        PolicyDocument: JSON.stringify({
          Version: '2012-10-17',
          Statement: [
            {
              Effect: 'Allow',
              Action: 's3:GetObject',
              // The defect: the bucket, not the objects in it.
              Resource: `arn:aws:s3:::${REPORTS.Bucket}`,
            },
          ],
        }),
      }),
    );
  },
};
