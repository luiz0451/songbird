import assert from 'node:assert/strict';
import {after, test} from 'node:test';
import {
  CreateVpcEndpointCommand,
  DescribeRouteTablesCommand,
  DescribeSubnetsCommand,
} from '@aws-sdk/client-ec2';
import {PutRolePolicyCommand} from '@aws-sdk/client-iam';
import {
  ListPoliciesCommand,
  UpdatePolicyCommand,
} from '@aws-sdk/client-organizations';
import {createAws} from '../floci/aws.ts';
import {AUDIENCE, ISSUER, trustGitHub} from './github.ts';
import {JOIN_ACCESS} from './join_access.ts';
import {policyDocument} from './kit.ts';
import {accountNamed} from './organization.ts';
import {failures} from './testing.ts';

const AWS = createAws('100000000241');
const {iam, ec2, organizations} = AWS;
after(async () => JOIN_ACCESS.teardown?.(AWS));

const [READS, NO_OTHER, , ADDS, PATH, , NOTHING_ELSE] = JOIN_ACCESS.checks.map(
  ({name}) => name,
);

async function letWorkerAssume(Resource: string): Promise<void> {
  await iam.send(
    new PutRolePolicyCommand({
      RoleName: 'report-worker',
      PolicyName: 'enter-sales',
      PolicyDocument: policyDocument({
        Effect: 'Allow',
        Action: 'sts:AssumeRole',
        Resource,
      }),
    }),
  );
}

test('each wall is repaired alone, and setup breaks them again', async () => {
  await JOIN_ACCESS.setup(AWS);
  const broken = [READS, ADDS, PATH, NOTHING_ELSE];
  assert.deepEqual(await failures(JOIN_ACCESS, AWS), broken);

  const {Policies = []} = await organizations.send(
    new ListPoliciesCommand({Filter: 'SERVICE_CONTROL_POLICY'}),
  );
  await organizations.send(
    new UpdatePolicyCommand({
      PolicyId: Policies.find(({AwsManaged}) => !AwsManaged)?.Id,
      Content: policyDocument({
        Effect: 'Deny',
        Action: ['s3:DeleteObject', 's3:DeleteObjectVersion'],
        Resource: 'arn:aws:s3:::sales-history/*',
      }),
    }),
  );
  assert.deepEqual(await failures(JOIN_ACCESS, AWS), [
    READS,
    PATH,
    NOTHING_ELSE,
  ]);

  // Any role: the report works, and the worker is an administrator there.
  await letWorkerAssume('*');
  assert.deepEqual(await failures(JOIN_ACCESS, AWS), [
    NO_OTHER,
    PATH,
    NOTHING_ELSE,
  ]);
  const sales = await accountNamed(AWS, 'sales');
  await letWorkerAssume(`arn:aws:iam::${sales}:role/sales-reader`);
  assert.deepEqual(await failures(JOIN_ACCESS, AWS), [PATH, NOTHING_ELSE]);

  const {Subnets = []} = await ec2.send(
    new DescribeSubnetsCommand({
      Filters: [{Name: 'tag:Name', Values: ['private']}],
    }),
  );
  const VpcId = Subnets[0]?.VpcId ?? '';
  const {RouteTables = []} = await ec2.send(
    new DescribeRouteTablesCommand({
      Filters: [{Name: 'vpc-id', Values: [VpcId]}],
    }),
  );
  await ec2.send(
    new CreateVpcEndpointCommand({
      VpcId,
      VpcEndpointType: 'Gateway',
      ServiceName: 'com.amazonaws.us-east-1.s3',
      RouteTableIds: RouteTables.flatMap(
        ({RouteTableId}) => RouteTableId ?? [],
      ),
    }),
  );
  assert.deepEqual(await failures(JOIN_ACCESS, AWS), [NOTHING_ELSE]);

  await trustGitHub(AWS, 'report-deploy', {
    StringEquals: {
      [`${ISSUER}:aud`]: AUDIENCE,
      [`${ISSUER}:sub`]: 'repo:shop/reports:ref:refs/heads/main',
    },
  });
  assert.deepEqual(await failures(JOIN_ACCESS, AWS), []);

  await JOIN_ACCESS.setup(AWS);
  assert.deepEqual(await failures(JOIN_ACCESS, AWS), broken);
});
