import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  AttachPolicyCommand,
  DetachPolicyCommand,
  ListOrganizationalUnitsForParentCommand,
  ListPoliciesCommand,
  ListRootsCommand,
} from '@aws-sdk/client-organizations';
import {createAws, type Aws} from '../floci/aws.ts';
import {ORG_1} from './org_1.ts';
import {failures} from './testing.ts';

const [PROTECTED, , , DEVELOPMENT] = ORG_1.checks.map(({name}) => name);

async function find({organizations}: Aws) {
  const {Policies = []} = await organizations.send(
    new ListPoliciesCommand({Filter: 'SERVICE_CONTROL_POLICY'}),
  );
  const {Roots = []} = await organizations.send(new ListRootsCommand({}));
  const root = Roots[0]?.Id;
  const {OrganizationalUnits = []} = await organizations.send(
    new ListOrganizationalUnitsForParentCommand({ParentId: root}),
  );
  const unit = (name: string) =>
    OrganizationalUnits.find(({Name}) => Name === name)?.Id;
  return {
    PolicyId: Policies.find(({AwsManaged}) => !AwsManaged)?.Id,
    root,
    production: unit('production'),
    development: unit('development'),
  };
}

test('passes on the right unit, fails on the root, and setup breaks it again', async () => {
  const aws = createAws('100000000041');
  const {organizations} = aws;
  await ORG_1.setup(aws);
  assert.deepEqual(await failures(ORG_1, aws), [PROTECTED, DEVELOPMENT]);

  const {PolicyId, root, production, development} = await find(aws);
  await organizations.send(new AttachPolicyCommand({PolicyId, TargetId: root}));
  await organizations.send(
    new DetachPolicyCommand({PolicyId, TargetId: development}),
  );
  assert.deepEqual(await failures(ORG_1, aws), [DEVELOPMENT]);

  await organizations.send(
    new AttachPolicyCommand({PolicyId, TargetId: production}),
  );
  await organizations.send(new DetachPolicyCommand({PolicyId, TargetId: root}));
  assert.deepEqual(await failures(ORG_1, aws), []);

  await ORG_1.setup(aws);
  assert.deepEqual(await failures(ORG_1, aws), [PROTECTED, DEVELOPMENT]);
});
