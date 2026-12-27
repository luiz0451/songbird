import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  PutRolePolicyCommand,
  UpdateAssumeRolePolicyCommand,
} from '@aws-sdk/client-iam';
import {createAws, type Aws} from '../floci/aws.ts';
import {IAM_2} from './iam_2.ts';
import {policyDocument, type Statement} from './kit.ts';

const PARTNER = 'arn:aws:iam::055500001111:root';
const WITH_ID = {StringEquals: {'sts:ExternalId': 'customer-7431'}};

const [READS, NO_ID, OTHER_ID, OTHER_ACCOUNT, WRITES] = IAM_2.checks.map(
  ({name}) => name,
);

async function failures(aws: Aws): Promise<string[]> {
  const failed: string[] = [];
  for (const check of IAM_2.checks) {
    if (!(await check.passes(aws))) failed.push(check.name);
  }
  return failed;
}

function trust(
  {iam}: Aws,
  AWS: string,
  Condition?: Statement['Condition'],
): Promise<unknown> {
  return iam.send(
    new UpdateAssumeRolePolicyCommand({
      RoleName: 'partner-reports',
      PolicyDocument: policyDocument({
        Effect: 'Allow',
        Principal: {AWS},
        Action: 'sts:AssumeRole',
        ...(Condition && {Condition}),
      }),
    }),
  );
}

test('starts broken: the partner cannot assume the role', async () => {
  const aws = createAws('100000000031');
  await IAM_2.setup(aws);
  assert.deepEqual(await failures(aws), [READS]);
});

test('passes with the account or the role of the partner, and setup breaks it again', async () => {
  const aws = createAws('100000000032');
  await IAM_2.setup(aws);
  await trust(aws, PARTNER, WITH_ID);
  assert.deepEqual(await failures(aws), []);
  await trust(aws, 'arn:aws:iam::055500001111:role/report-collector', WITH_ID);
  assert.deepEqual(await failures(aws), []);
  await IAM_2.setup(aws);
  assert.deepEqual(await failures(aws), [READS]);
});

test('fails when the repair lets in more than the partner', async () => {
  const aws = createAws('100000000033');
  await IAM_2.setup(aws);
  await trust(aws, PARTNER);
  assert.deepEqual(await failures(aws), [NO_ID, OTHER_ID]);
  await trust(aws, PARTNER, {StringLike: {'sts:ExternalId': '*'}});
  assert.deepEqual(await failures(aws), [OTHER_ID]);
  await trust(aws, '*', WITH_ID);
  assert.deepEqual(await failures(aws), [OTHER_ACCOUNT]);
});

test('fails when the role can do more than read', async () => {
  const aws = createAws('100000000034');
  await IAM_2.setup(aws);
  await trust(aws, PARTNER, WITH_ID);
  await aws.iam.send(
    new PutRolePolicyCommand({
      RoleName: 'partner-reports',
      PolicyName: 'read-sales',
      PolicyDocument: policyDocument({
        Effect: 'Allow',
        Action: 's3:*',
        Resource: '*',
      }),
    }),
  );
  assert.deepEqual(await failures(aws), [WRITES]);
});
