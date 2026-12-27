/** Roles that a run of GitHub Actions can assume. */
import {
  CreateOpenIDConnectProviderCommand,
  EntityAlreadyExistsException,
  GetRoleCommand,
  UpdateAssumeRolePolicyCommand,
} from '@aws-sdk/client-iam';
import type {Aws} from '../floci/aws.ts';
import {policyAllows, policyDocument, type Statement} from './kit.ts';

export const ISSUER = 'token.actions.githubusercontent.com';
export const AUDIENCE = 'sts.amazonaws.com';
const ACTION = 'sts:AssumeRoleWithWebIdentity';

function providerArn(accountId: string): string {
  return `arn:aws:iam::${accountId}:oidc-provider/${ISSUER}`;
}

/** Whether the trust policy lets in a token that says this. */
export async function trustsGitHub(
  aws: Aws,
  RoleName: string,
  subject: string,
  audience: string,
): Promise<boolean> {
  const {Role} = await aws.iam.send(new GetRoleCommand({RoleName}));
  const trust = decodeURIComponent(Role?.AssumeRolePolicyDocument ?? '{}');
  return policyAllows(aws, trust, providerArn(aws.accountId), ACTION, {
    [`${ISSUER}:sub`]: subject,
    [`${ISSUER}:aud`]: audience,
  });
}

/** Lets GitHub in to a role that exists, under this condition. */
export async function trustGitHub(
  {iam, accountId}: Aws,
  RoleName: string,
  Condition: NonNullable<Statement['Condition']>,
): Promise<void> {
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
  await iam.send(
    new UpdateAssumeRolePolicyCommand({
      RoleName,
      PolicyDocument: policyDocument({
        Effect: 'Allow',
        Principal: {Federated: providerArn(accountId)},
        Action: ACTION,
        Condition,
      }),
    }),
  );
}
