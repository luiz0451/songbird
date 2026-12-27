import assert from 'node:assert/strict';
import {test} from 'node:test';
import {UpdateAssumeRolePolicyCommand} from '@aws-sdk/client-iam';
import {createAws, type Aws} from '../floci/aws.ts';
import {IAM_3} from './iam_3.ts';
import {policyDocument, type Statement} from './kit.ts';
import {failures} from './testing.ts';

const ISSUER = 'token.actions.githubusercontent.com';
const [MAIN, OTHER, PULL, AUDIENCE] = IAM_3.checks.map(({name}) => name);

function trust(
  {iam, accountId}: Aws,
  Condition: Statement['Condition'],
): Promise<unknown> {
  return iam.send(
    new UpdateAssumeRolePolicyCommand({
      RoleName: 'site-deploy',
      PolicyDocument: policyDocument({
        Effect: 'Allow',
        Principal: {
          Federated: `arn:aws:iam::${accountId}:oidc-provider/${ISSUER}`,
        },
        Action: 'sts:AssumeRoleWithWebIdentity',
        ...(Condition && {Condition}),
      }),
    }),
  );
}

test('only the exact branch and audience pass, and setup breaks it again', async () => {
  const aws = createAws('100000000051');
  const aud = {[`${ISSUER}:aud`]: 'sts.amazonaws.com'};
  const main = 'repo:shop/site:ref:refs/heads/main';
  await IAM_3.setup(aws);
  assert.deepEqual(await failures(IAM_3, aws), [OTHER, PULL]);

  await trust(aws, {StringEquals: {...aud, [`${ISSUER}:sub`]: main}});
  assert.deepEqual(await failures(IAM_3, aws), []);

  await trust(aws, {
    StringEquals: aud,
    StringLike: {[`${ISSUER}:sub`]: 'repo:shop/site:*'},
  });
  assert.deepEqual(await failures(IAM_3, aws), [PULL]);

  await trust(aws, {StringEquals: {[`${ISSUER}:sub`]: main}});
  assert.deepEqual(await failures(IAM_3, aws), [AUDIENCE]);

  await trust(aws, {StringEquals: {[`${ISSUER}:sub`]: 'repo:shop/site'}});
  assert.deepEqual(await failures(IAM_3, aws), [MAIN]);

  await IAM_3.setup(aws);
  assert.deepEqual(await failures(IAM_3, aws), [OTHER, PULL]);
});
