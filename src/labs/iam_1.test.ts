import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  AttachRolePolicyCommand,
  PutRolePolicyCommand,
} from '@aws-sdk/client-iam';
import {createAws, type Aws} from '../floci/aws.ts';
import {IAM_1} from './iam_1.ts';
import {deployEdited, failures} from './testing.ts';

// One account for each test: they run apart from each other and from the
// account the person studies in.

function putPolicy(aws: Aws, action: string, resource: string) {
  return aws.iam.send(
    new PutRolePolicyCommand({
      RoleName: 'report-reader',
      PolicyName: 'read-reports',
      PolicyDocument: JSON.stringify({
        Version: '2012-10-17',
        Statement: [{Effect: 'Allow', Action: action, Resource: resource}],
      }),
    }),
  );
}

test('starts broken: the role cannot read the report', async () => {
  const aws = createAws('100000000001');
  await IAM_1.setup(aws);
  assert.deepEqual(await failures(IAM_1, aws), ['Reads reports/january.csv']);
});

test('passes when the policy points at the objects', async () => {
  const aws = createAws('100000000002');
  await IAM_1.setup(aws);
  await putPolicy(aws, 's3:GetObject', 'arn:aws:s3:::reports/*');
  assert.deepEqual(await failures(IAM_1, aws), []);
});

test('fails when the fix gives away too much', async () => {
  const aws = createAws('100000000003');
  await IAM_1.setup(aws);
  await putPolicy(aws, 's3:*', '*');
  assert.deepEqual(await failures(IAM_1, aws), [
    'Cannot write to reports',
    'Cannot delete from reports',
    'Cannot read payroll',
  ]);
});

test('setup undoes what the person changed', async () => {
  const aws = createAws('100000000004');
  await IAM_1.setup(aws);
  await aws.iam.send(
    new AttachRolePolicyCommand({
      RoleName: 'report-reader',
      PolicyArn: 'arn:aws:iam::aws:policy/AmazonS3FullAccess',
    }),
  );
  await IAM_1.setup(aws);
  assert.deepEqual(await failures(IAM_1, aws), ['Reads reports/january.csv']);
});

test('passes when repaired in the template', async () => {
  const aws = createAws('100000000005');
  await IAM_1.setup(aws);
  await deployEdited(IAM_1, aws, [
    '!GetAtt Reports.Arn',
    '!Sub ${Reports.Arn}/*',
  ]);
  assert.deepEqual(await failures(IAM_1, aws), []);
  await IAM_1.setup(aws);
  assert.deepEqual(await failures(IAM_1, aws), ['Reads reports/january.csv']);
});
