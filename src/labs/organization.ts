/** The organization of a lab, whose account is the management account. */
import {
  AlreadyInOrganizationException,
  CreateAccountCommand,
  CreateOrganizationalUnitCommand,
  CreateOrganizationCommand,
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
import {
  DeleteObjectCommand,
  type DeleteObjectCommandOutput,
} from '@aws-sdk/client-s3';
import type {Aws, RoleSession} from '../floci/aws.ts';

const Filter = 'SERVICE_CONTROL_POLICY';

export async function accountNamed(
  {organizations}: Aws,
  name: string,
): Promise<string | undefined> {
  const {Accounts = []} = await organizations.send(new ListAccountsCommand({}));
  return Accounts.find(({Name}) => Name === name)?.Id;
}

/** The administrator of a member account. */
export async function administratorOf(
  aws: Aws,
  name: string,
): Promise<RoleSession> {
  const id = await accountNamed(aws, name);
  return aws.assume(`arn:aws:iam::${id}:role/OrganizationAccountAccessRole`);
}

export async function putRoot({organizations}: Aws): Promise<string> {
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
export async function putUnit(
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
export async function removePolicies({organizations}: Aws): Promise<void> {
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

/** The key does not exist: S3 checks the permission before the object. */
export async function deleteFrom(
  aws: Aws,
  account: string,
  Bucket: string,
): Promise<DeleteObjectCommandOutput> {
  const {s3} = await administratorOf(aws, account);
  return s3.send(new DeleteObjectCommand({Bucket, Key: 'missing'}));
}
