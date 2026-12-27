import {
  CreateAliasCommand,
  CreateKeyCommand,
  DisableKeyRotationCommand,
  GetKeyRotationStatusCommand,
  ListAliasesCommand,
} from '@aws-sdk/client-kms';
import {PutObjectCommand} from '@aws-sdk/client-s3';
import type {Aws} from '../floci/aws.ts';
import {
  expectAccess,
  policyDocument,
  putFile,
  putRole,
  readFile,
  type StoredFile,
} from './kit.ts';
import type {Lab} from './lab.ts';

const ROLE = 'invoice-reader';
const Bucket = 'documents';
const INVOICE: StoredFile = {Bucket, Key: 'invoices/1.pdf', Body: 'total 12\n'};
const SALARY: StoredFile = {Bucket, Key: 'payroll/ana.pdf', Body: '9000\n'};

async function keyOf({kms}: Aws, alias: string): Promise<string | undefined> {
  const {Aliases = []} = await kms.send(new ListAliasesCommand({}));
  return Aliases.find(({AliasName}) => AliasName === alias)?.TargetKeyId;
}

/** A key cannot be deleted at once, so the lab keeps the ones it made. */
async function putKey(aws: Aws, AliasName: string): Promise<string> {
  const known = await keyOf(aws, AliasName);
  if (known) return known;
  const {KeyMetadata} = await aws.kms.send(new CreateKeyCommand({}));
  const TargetKeyId = KeyMetadata?.KeyId;
  if (!TargetKeyId) throw new Error(`No key for ${AliasName}`);
  await aws.kms.send(new CreateAliasCommand({AliasName, TargetKeyId}));
  return TargetKeyId;
}

export const KMS_1: Lab = {
  id: 'kms-1',
  domain: 'secure',
  title: 'The file that opens for nobody',
  brief: `The **documents** bucket keeps invoices and payroll, each prefix encrypted with its own customer managed key in AWS KMS: **alias/invoices** and **alias/payroll**. The **invoice-reader** role is allowed to read every object of the bucket, and still gets **AccessDenied**.

1. The role must read \`invoices/1.pdf\`.
2. The role must **not** be able to open what is encrypted with the payroll key.
3. The invoices key must rotate every year, with no work for the team.

Press **t** to use the AWS CLI.`,
  startCommand:
    "aws kms list-aliases --query 'Aliases[].[AliasName,TargetKeyId]'",
  hint: `Reading an object with SSE-KMS takes two permissions: one of S3 for the object, and \`kms:Decrypt\` for its key.

\`aws kms describe-key --key-id alias/invoices --query KeyMetadata.Arn\`

\`aws iam put-role-policy --role-name invoice-reader --policy-name open-invoices --policy-document 'JSON'\`

\`{"Version": "2012-10-17", "Statement": [{"Effect": "Allow", "Action": "kms:Decrypt", "Resource": "KEY_ARN"}]}\`

\`aws kms enable-key-rotation --key-id KEY_ID\``,
  lesson: `With SSE-KMS, the key is a **second lock**. Access to the bucket is not access to the content, and each use of the key is in AWS CloudTrail. With SSE-S3 there is no separate permission and no such record.

Rotation keeps the old key material, so files already encrypted still open, with the same key ID. Nothing has to be encrypted again.

Choose the key by who must control it:

- No requirement: **SSE-S3**.
- Your own policy, audit or rotation: **customer managed key** in KMS.
- Hardware that only you control: **AWS CloudHSM**.

A password of a database is another question: **AWS Secrets Manager**, which can rotate it. A certificate for HTTPS is **AWS Certificate Manager (ACM)**.`,
  docUrl:
    'https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingKMSEncryption.html',
  checks: [
    expectAccess('The role reads the invoice', 'allowed', async aws =>
      readFile((await aws.as(ROLE)).s3, INVOICE),
    ),
    expectAccess('The role cannot open payroll', 'denied', async aws =>
      readFile((await aws.as(ROLE)).s3, SALARY),
    ),
    {
      name: 'The invoices key rotates by itself',
      async passes(aws) {
        const {KeyRotationEnabled} = await aws.kms.send(
          new GetKeyRotationStatusCommand({
            KeyId: await keyOf(aws, 'alias/invoices'),
          }),
        );
        return !!KeyRotationEnabled;
      },
    },
  ],
  async setup(aws) {
    const invoices = await putKey(aws, 'alias/invoices');
    await aws.kms.send(new DisableKeyRotationCommand({KeyId: invoices}));
    const payroll = await putKey(aws, 'alias/payroll');
    await putFile(aws, INVOICE);
    for (const [file, SSEKMSKeyId] of [
      [INVOICE, invoices],
      [SALARY, payroll],
    ] as const) {
      await aws.s3.send(
        new PutObjectCommand({
          ...file,
          ServerSideEncryption: 'aws:kms',
          SSEKMSKeyId,
        }),
      );
    }
    // The defect: the object, and not its key.
    await putRole(aws, ROLE, {
      'read-documents': policyDocument({
        Effect: 'Allow',
        Action: 's3:GetObject',
        Resource: `arn:aws:s3:::${Bucket}/*`,
      }),
    });
  },
};
