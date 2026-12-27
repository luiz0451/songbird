import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  PutRolePolicyCommand,
  UpdateAssumeRolePolicyCommand,
} from '@aws-sdk/client-iam';
import {createAws, type Aws} from '../floci/aws.ts';
import {IAM_2} from './iam_2.ts';
import {deployEdited, failures} from './testing.ts';
import {policyDocument, type Statement} from './kit.ts';

const PARTNER = 'arn:aws:iam::055500001111:root';
const WITH_ID = {StringEquals: {'sts:ExternalId': 'customer-7431'}};

const [READS, NO_ID, OTHER_ID, OTHER_ACCOUNT, WRITES] = IAM_2.checks.map(
  ({name}) => name,
);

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
  assert.deepEqual(await failures(IAM_2, aws), [READS]);
});

test('passes with the account or the role of the partner, and setup breaks it again', async () => {
  const aws = createAws('100000000032');
  await IAM_2.setup(aws);
  await trust(aws, PARTNER, WITH_ID);
  assert.deepEqual(await failures(IAM_2, aws), []);
  await trust(aws, 'arn:aws:iam::055500001111:role/report-collector', WITH_ID);
  assert.deepEqual(await failures(IAM_2, aws), []);
  await IAM_2.setup(aws);
  assert.deepEqual(await failures(IAM_2, aws), [READS]);
});

test('fails when the repair lets in more than the partner', async () => {
  const aws = createAws('100000000033');
  await IAM_2.setup(aws);
  await trust(aws, PARTNER);
  assert.deepEqual(await failures(IAM_2, aws), [NO_ID, OTHER_ID]);
  await trust(aws, PARTNER, {StringLike: {'sts:ExternalId': '*'}});
  assert.deepEqual(await failures(IAM_2, aws), [OTHER_ID]);
  await trust(aws, '*', WITH_ID);
  assert.deepEqual(await failures(IAM_2, aws), [OTHER_ACCOUNT]);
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
  assert.deepEqual(await failures(IAM_2, aws), [WRITES]);
});

test('passes when repaired in the template', async () => {
  const aws = createAws('100000000035');
  await IAM_2.setup(aws);
  await deployEdited(IAM_2, aws, [
    `              AWS: !Sub arn:aws:iam::\${AWS::AccountId}:root
`,
    `              AWS: ${PARTNER}
            Condition:
              StringEquals:
                sts:ExternalId: customer-7431
`,
  ]);
  assert.deepEqual(await failures(IAM_2, aws), []);
});
