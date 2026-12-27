import {DeleteObjectCommand, PutObjectCommand} from '@aws-sdk/client-s3';
import {
  AlreadyInOrganizationException,
  AttachPolicyCommand,
  CreateAccountCommand,
  CreateOrganizationalUnitCommand,
  CreateOrganizationCommand,
  CreatePolicyCommand,
  DeletePolicyCommand,
  DetachPolicyCommand,
  EnablePolicyTypeCommand,
  ListAccountsCommand,
  ListOrganizationalUnitsForParentCommand,
  ListParentsCommand,
  ListPoliciesCommand,
  ListRootsCommand,
  ListTargetsForPolicyCommand,
  MoveAccountCommand,
  PolicyTypeAlreadyEnabledException,
} from '@aws-sdk/client-organizations';
import {createAws, type Aws, type RoleSession} from '../floci/aws.ts';
import {expectAccess, policyDocument, putFile, type StoredFile} from './kit.ts';
import type {Lab} from './lab.ts';

const AUDIT: StoredFile = {
  Bucket: 'audit-logs',
  Key: 'december.log',
  Body: 'someone signed in\n',
};
const DRAFT: StoredFile = {Bucket: 'drafts', Key: 'page.html', Body: 'hi\n'};
const SCP = 'protect-audit-logs';
const Filter = 'SERVICE_CONTROL_POLICY';

async function accountNamed(
  {organizations}: Aws,
  name: string,
): Promise<string | undefined> {
  const {Accounts = []} = await organizations.send(new ListAccountsCommand({}));
  return Accounts.find(({Name}) => Name === name)?.Id;
}

/** The administrator of a member account. */
async function administratorOf(aws: Aws, name: string): Promise<RoleSession> {
  const id = await accountNamed(aws, name);
  return aws.assume(`arn:aws:iam::${id}:role/OrganizationAccountAccessRole`);
}

/** The key does not exist: S3 checks the permission before the object. */
async function deleteFrom(aws: Aws, account: string, Bucket: string) {
  const {s3} = await administratorOf(aws, account);
  return s3.send(new DeleteObjectCommand({Bucket, Key: 'missing'}));
}

async function putRoot({organizations}: Aws): Promise<string> {
  try {
    await organizations.send(
      new CreateOrganizationCommand({FeatureSet: 'ALL'}),
    );
  } catch (error) {
    if (!(error instanceof AlreadyInOrganizationException)) throw error;
  }
  const {Roots = []} = await organizations.send(new ListRootsCommand({}));
  const RootId = Roots[0]?.Id;
  if (!RootId) throw new Error('The organization has no root');
  try {
    await organizations.send(
      new EnablePolicyTypeCommand({RootId, PolicyType: Filter}),
    );
  } catch (error) {
    if (!(error instanceof PolicyTypeAlreadyEnabledException)) throw error;
  }
  return RootId;
}

/** An organizational unit with one account, both with this name. */
async function putUnit(
  aws: Aws,
  ParentId: string,
  Name: string,
): Promise<string> {
  const {organizations} = aws;
  const {OrganizationalUnits = []} = await organizations.send(
    new ListOrganizationalUnitsForParentCommand({ParentId}),
  );
  const unitId =
    OrganizationalUnits.find(unit => unit.Name === Name)?.Id ??
    (
      await organizations.send(
        new CreateOrganizationalUnitCommand({ParentId, Name}),
      )
    ).OrganizationalUnit?.Id;
  const AccountId =
    (await accountNamed(aws, Name)) ??
    (
      await organizations.send(
        new CreateAccountCommand({
          AccountName: Name,
          Email: `${Name}@shop.example`,
        }),
      )
    ).CreateAccountStatus?.AccountId;
  if (!unitId || !AccountId) throw new Error(`No account for ${Name}`);
  const {Parents = []} = await organizations.send(
    new ListParentsCommand({ChildId: AccountId}),
  );
  if (Parents[0]?.Id !== unitId) {
    await organizations.send(
      new MoveAccountCommand({
        AccountId,
        SourceParentId: Parents[0]?.Id,
        DestinationParentId: unitId,
      }),
    );
  }
  return unitId;
}

/** Only the ones that AWS keeps are left. The organization is of the lab. */
async function removePolicies({organizations}: Aws): Promise<void> {
  const {Policies = []} = await organizations.send(
    new ListPoliciesCommand({Filter}),
  );
  for (const {Id: PolicyId, AwsManaged} of Policies) {
    if (AwsManaged) continue;
    const {Targets = []} = await organizations.send(
      new ListTargetsForPolicyCommand({PolicyId}),
    );
    for (const {TargetId} of Targets) {
      await organizations.send(new DetachPolicyCommand({PolicyId, TargetId}));
    }
    await organizations.send(new DeletePolicyCommand({PolicyId}));
  }
}

export const ORG_1: Lab = {
  id: 'org-1',
  domain: 'secure',
  title: 'The guardrail on the wrong account',
  brief: `The shop has an organization with two member accounts, each in an organizational unit (OU) of the same name: **production** and **development**. You are in the management account.

The audit logs of production must survive even a mistake of its administrator. Someone wrote the service control policy (SCP) **protect-audit-logs** for that, and the logs can still be deleted. Developers now complain that they cannot clean their own test logs.

1. Nobody in **production** can delete from the \`audit-logs\` bucket, not even an administrator.
2. Production can still write logs, and delete from other buckets.
3. **Development** can delete its own logs.

Press **t** to use the AWS CLI.`,
  startCommand:
    "aws organizations list-policies --filter SERVICE_CONTROL_POLICY --query 'Policies[].[Id,Name]'",
  hint: `The text of the policy is right. Where is it attached?

\`aws organizations list-targets-for-policy --policy-id ID\`

An SCP works on the root, on an OU with all its accounts, or on one account:

\`aws organizations list-roots\`

\`aws organizations list-organizational-units-for-parent --parent-id ROOT\`

\`aws organizations attach-policy --policy-id ID --target-id OU\`

\`aws organizations detach-policy --policy-id ID --target-id OU\``,
  lesson: `The SCP was attached to the wrong OU. It is a **ceiling**: it gives no permission, and nothing in the account can go over it. The administrator of production has every permission in IAM, and is still refused.

Attached to the root, it would also hold back development. The place where you attach a policy is part of the decision.

The management account is never limited by an SCP. That is one more reason to run nothing there.`,
  docUrl:
    'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html',
  checks: [
    expectAccess('Production cannot delete audit logs', 'denied', aws =>
      deleteFrom(aws, 'production', AUDIT.Bucket),
    ),
    // Writes the same content, so it does no harm to the scenario.
    expectAccess('Production writes audit logs', 'allowed', async aws =>
      (await administratorOf(aws, 'production')).s3.send(
        new PutObjectCommand(AUDIT),
      ),
    ),
    expectAccess('Production deletes from other buckets', 'allowed', aws =>
      deleteFrom(aws, 'production', DRAFT.Bucket),
    ),
    expectAccess('Development deletes its own logs', 'allowed', aws =>
      deleteFrom(aws, 'development', AUDIT.Bucket),
    ),
  ],
  async setup(aws) {
    const {organizations} = aws;
    const rootId = await putRoot(aws);
    await removePolicies(aws);
    await putUnit(aws, rootId, 'production');
    const TargetId = await putUnit(aws, rootId, 'development');
    for (const name of ['production', 'development']) {
      const member = createAws((await accountNamed(aws, name)) ?? '');
      await putFile(member, AUDIT);
      await putFile(member, DRAFT);
    }
    const {Policy} = await organizations.send(
      new CreatePolicyCommand({
        Name: SCP,
        Description: 'Nobody deletes the audit logs',
        Type: Filter,
        Content: policyDocument({
          Effect: 'Deny',
          Action: ['s3:DeleteObject', 's3:DeleteObjectVersion'],
          Resource: `arn:aws:s3:::${AUDIT.Bucket}/*`,
        }),
      }),
    );
    // The defect: development, and not production.
    await organizations.send(
      new AttachPolicyCommand({
        PolicyId: Policy?.PolicySummary?.Id,
        TargetId,
      }),
    );
  },
};
