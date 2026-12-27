import {DeleteObjectCommand, PutObjectCommand} from '@aws-sdk/client-s3';
import {
  expectAccess,
  policyDocument,
  putFile,
  putRole,
  readFile,
  type StoredFile,
} from './kit.ts';
import type {Lab} from './lab.ts';

const ROLE = 'report-reader';
const REPORTS: StoredFile = {
  Bucket: 'reports',
  Key: 'january.csv',
  Body: 'month,total\njanuary,1200\n',
};
const PAYROLL: StoredFile = {
  Bucket: 'payroll',
  Key: 'salaries.csv',
  Body: 'name,salary\nana,9000\n',
};

export const IAM_1: Lab = {
  id: 'iam-1',
  domain: 'secure',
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
    expectAccess('Reads reports/january.csv', 'allowed', async aws =>
      readFile((await aws.as(ROLE)).s3, REPORTS),
    ),
    // Writes the same content, so a wrong policy does no harm to the scenario.
    expectAccess('Cannot write to reports', 'denied', async aws =>
      (await aws.as(ROLE)).s3.send(new PutObjectCommand(REPORTS)),
    ),
    // The key does not exist: S3 checks the permission before the object.
    expectAccess('Cannot delete from reports', 'denied', async aws =>
      (await aws.as(ROLE)).s3.send(
        new DeleteObjectCommand({Bucket: REPORTS.Bucket, Key: 'missing'}),
      ),
    ),
    expectAccess('Cannot read payroll', 'denied', async aws =>
      readFile((await aws.as(ROLE)).s3, PAYROLL),
    ),
  ],
  async setup(aws) {
    await putFile(aws, REPORTS);
    await putFile(aws, PAYROLL);
    await putRole(aws, ROLE, {
      'read-reports': policyDocument({
        Effect: 'Allow',
        Action: 's3:GetObject',
        // The defect: the bucket, not the objects in it.
        Resource: `arn:aws:s3:::${REPORTS.Bucket}`,
      }),
    });
  },
};
