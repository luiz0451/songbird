import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PutRolePolicyCommand} from '@aws-sdk/client-iam';
import {
  EnableKeyRotationCommand,
  ListAliasesCommand,
} from '@aws-sdk/client-kms';
import {policyDocument} from './kit.ts';
import {createAws} from '../floci/aws.ts';
import {KMS_1} from './kms_1.ts';
import {failures} from './testing.ts';

const [READS, PAYROLL, ROTATES] = KMS_1.checks.map(({name}) => name);

test('passes with the key of the invoices only, and setup breaks it again', async () => {
  const aws = createAws('100000000181');
  const {iam, kms, accountId} = aws;
  await KMS_1.setup(aws);
  assert.deepEqual(await failures(KMS_1, aws), [READS, ROTATES]);

  const {Aliases = []} = await kms.send(new ListAliasesCommand({}));
  const KeyId = Aliases.find(
    ({AliasName}) => AliasName === 'alias/invoices',
  )?.TargetKeyId;
  await kms.send(new EnableKeyRotationCommand({KeyId}));
  const allowDecrypt = (Resource: string) =>
    iam.send(
      new PutRolePolicyCommand({
        RoleName: 'invoice-reader',
        PolicyName: 'open-invoices',
        PolicyDocument: policyDocument({
          Effect: 'Allow',
          Action: 'kms:Decrypt',
          Resource,
        }),
      }),
    );
  await allowDecrypt('*');
  assert.deepEqual(await failures(KMS_1, aws), [PAYROLL]);
  await allowDecrypt(`arn:aws:kms:us-east-1:${accountId}:key/${KeyId}`);
  assert.deepEqual(await failures(KMS_1, aws), []);

  await KMS_1.setup(aws);
  assert.deepEqual(await failures(KMS_1, aws), [READS, ROTATES]);
});
