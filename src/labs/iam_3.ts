import {
  CreateOpenIDConnectProviderCommand,
  EntityAlreadyExistsException,
  GetRoleCommand,
  SimulateCustomPolicyCommand,
  UpdateAssumeRolePolicyCommand,
} from '@aws-sdk/client-iam';
import type {Aws} from '../floci/aws.ts';
import {policyDocument, putRole} from './kit.ts';
import type {Check, Lab} from './lab.ts';

const ROLE = 'site-deploy';
const ISSUER = 'token.actions.githubusercontent.com';
const ACTION = 'sts:AssumeRoleWithWebIdentity';
const AUDIENCE = 'sts.amazonaws.com';
const MAIN = 'repo:shop/site:ref:refs/heads/main';

function providerArn(accountId: string): string {
  return `arn:aws:iam::${accountId}:oidc-provider/${ISSUER}`;
}

/** The simulator takes no trust policy, so this makes it one it can read. */
function asIdentityPolicy(trust: string, federated: string): string {
  const {Statement}: {Statement: unknown} = JSON.parse(trust);
  const statements: unknown[] = [Statement].flat();
  return JSON.stringify({
    Version: '2012-10-17',
    Statement: statements.flatMap(statement => {
      if (typeof statement !== 'object' || statement === null) return [];
      const {Principal, ...rest}: {Principal?: unknown} = statement;
      return JSON.stringify(Principal)?.includes(federated)
        ? [{...rest, Resource: '*'}]
        : [];
    }),
  });
}

/** Whether the trust policy lets in a token that says this. */
async function trusts(
  {iam, accountId}: Aws,
  subject: string,
  audience: string,
): Promise<boolean> {
  const {Role} = await iam.send(new GetRoleCommand({RoleName: ROLE}));
  const trust = decodeURIComponent(Role?.AssumeRolePolicyDocument ?? '{}');
  const {EvaluationResults = []} = await iam.send(
    new SimulateCustomPolicyCommand({
      PolicyInputList: [asIdentityPolicy(trust, providerArn(accountId))],
      ActionNames: [ACTION],
      ContextEntries: Object.entries({sub: subject, aud: audience}).map(
        ([key, value]) => ({
          ContextKeyName: `${ISSUER}:${key}`,
          ContextKeyValues: [value],
          ContextKeyType: 'string',
        }),
      ),
    }),
  );
  return EvaluationResults[0]?.EvalDecision === 'allowed';
}

function expectTrust(
  name: string,
  expected: boolean,
  subject: string,
  audience = AUDIENCE,
): Check {
  return {
    name,
    passes: async aws => (await trusts(aws, subject, audience)) === expected,
  };
}

export const IAM_3: Lab = {
  id: 'iam-3',
  domain: 'secure',
  title: 'The deploy that any repository can run',
  brief: `The site of the shop is deployed by GitHub Actions. There are no access keys: GitHub signs a token for each run, and AWS changes it for temporary credentials of the **site-deploy** role. This is **OpenID Connect (OIDC)** federation.

A review found that the role accepts a run of **any** repository on GitHub.

1. Only the \`main\` branch of the \`shop/site\` repository can assume the role.
2. A pull request of the same repository cannot.
3. The audience must still be \`sts.amazonaws.com\`.

The token of that branch says \`${MAIN}\` in its subject, the \`sub\` key.

Press **t** to use the AWS CLI. Floci has no real token from GitHub here, so the checks give the trust policy of the role to the IAM policy simulator.`,
  startCommand:
    "aws iam get-role --role-name site-deploy --query 'Role.AssumeRolePolicyDocument'",
  hint: `The condition looks at the audience (\`aud\`), which is the same for every repository. The one that tells them apart is the subject:

\`"${ISSUER}:sub"\`

Keep both keys in the same \`StringEquals\`, and replace the policy:

\`aws iam update-assume-role-policy --role-name site-deploy --policy-document 'JSON'\``,
  lesson: `The provider in the trust policy is **all of GitHub**. Without a condition on the subject, whoever has a repository there could deploy your site.

With \`repo:shop/site:*\`, a pull request would also get in, with code that nobody reviewed.

On the exam, a workload outside AWS that has an identity provider points to federation with a role. Storing access keys in the other system loses, even with rotation.`,
  docUrl:
    'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-idp_oidc.html',
  checks: [
    expectTrust('The main branch deploys', true, MAIN),
    expectTrust(
      'Refuses another repository',
      false,
      'repo:stranger/site:ref:refs/heads/main',
    ),
    expectTrust('Refuses a pull request', false, 'repo:shop/site:pull_request'),
    expectTrust('Refuses another audience', false, MAIN, 'other.example'),
  ],
  async setup(aws) {
    const {iam, accountId} = aws;
    try {
      await iam.send(
        new CreateOpenIDConnectProviderCommand({
          Url: `https://${ISSUER}`,
          ClientIDList: [AUDIENCE],
        }),
      );
    } catch (error) {
      if (!(error instanceof EntityAlreadyExistsException)) throw error;
    }
    await putRole(aws, ROLE, {
      deploy: policyDocument({
        Effect: 'Allow',
        Action: 's3:PutObject',
        Resource: 'arn:aws:s3:::site/*',
      }),
    });
    await iam.send(
      new UpdateAssumeRolePolicyCommand({
        RoleName: ROLE,
        PolicyDocument: policyDocument({
          Effect: 'Allow',
          Principal: {Federated: providerArn(accountId)},
          Action: ACTION,
          // The defect: nothing about the subject.
          Condition: {StringEquals: {[`${ISSUER}:aud`]: AUDIENCE}},
        }),
      }),
    );
  },
};
