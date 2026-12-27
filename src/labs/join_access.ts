import {CreateVpcEndpointCommand} from '@aws-sdk/client-ec2';
import {
  AttachPolicyCommand,
  CreatePolicyCommand,
} from '@aws-sdk/client-organizations';
import {PutObjectCommand} from '@aws-sdk/client-s3';
import {UpdateAssumeRolePolicyCommand} from '@aws-sdk/client-iam';
import {createAws, type Aws, type RoleSession} from '../floci/aws.ts';
import {AUDIENCE, ISSUER, trustGitHub, trustsGitHub} from './github.ts';
import {
  expectAccess,
  expectPath,
  policyDocument,
  putFile,
  putRole,
  putSubnet,
  putVpc,
  readFile,
  removeVpc,
  type StoredFile,
} from './kit.ts';
import type {Check, Lab} from './lab.ts';
import {
  accountNamed,
  administratorOf,
  deleteFrom,
  putRoot,
  putUnit,
  removePolicies,
} from './organization.ts';

const VPC = 'reports';
const MEMBER = 'sales';
const WORKER = 'report-worker';
const READER = 'sales-reader';
const DEPLOY = 'report-deploy';
const MAIN = 'repo:shop/reports:ref:refs/heads/main';
const SALES: StoredFile = {
  Bucket: 'sales-history',
  Key: 'december.csv',
  Body: 'product,sold\nteapot,310\n',
};

async function workerAs(aws: Aws, role: string): Promise<RoleSession> {
  const worker = await aws.as(WORKER);
  const id = await accountNamed(aws, MEMBER);
  return worker.assume(`arn:aws:iam::${id}:role/${role}`);
}

function expectDeploy(
  name: string,
  expected: boolean,
  ...subjects: readonly string[]
): Check {
  return {
    name,
    async passes(aws) {
      for (const subject of subjects) {
        if ((await trustsGitHub(aws, DEPLOY, subject, AUDIENCE)) !== expected) {
          return false;
        }
      }
      return true;
    },
  };
}

export const JOIN_ACCESS: Lab = {
  id: 'join-access',
  domain: 'secure',
  title: 'The report that crosses three walls',
  brief: `This lab joins the topics of **Access and accounts**. You are in the management account of the shop. A report runs here, in a private subnet, and reads the sales, which are in the **sales** member account.

\`\`\`text
report-worker  -->  sales-reader role  -->  sales-history bucket
(private subnet)    (sales account)         (sales account)
\`\`\`

The trust policy of **sales-reader** already names this account. The report still fails, and a review found two more problems.

1. **report-worker** must read \`sales-history\` by assuming **sales-reader**, and must be able to assume no other role of that account.
2. The SCP **protect-sales** must stop everyone in the sales account from **deleting** sales, and nothing else.
3. The private subnet has no way out. It must reach Amazon S3 with **no charge** for the path. The endpoint for AWS STS is already there.
4. GitHub Actions deploys the report with the **report-deploy** role. Only the \`main\` branch of \`shop/reports\` may use it. Its subject is \`${MAIN}\`.

Press **t** to use the AWS CLI. The path and the token are calculated from your configuration. The rest are real requests.`,
  startCommand: `aws iam get-role-policy --role-name ${WORKER} --policy-name read-sales --query PolicyDocument`,
  hint: `Follow the request, one wall at a time.

**The role.** The worker may read the bucket, but not assume the role that has access to it:

\`aws organizations list-accounts --query 'Accounts[].[Name,Id]'\`

\`aws iam put-role-policy --role-name ${WORKER} --policy-name enter-sales --policy-document 'JSON'\` with \`sts:AssumeRole\` on \`arn:aws:iam::ID:role/${READER}\`

**The ceiling.** Which actions does the SCP deny?

\`aws organizations list-policies --filter SERVICE_CONTROL_POLICY\`

\`aws organizations describe-policy --policy-id ID --query Policy.Content --output text\`

\`aws organizations update-policy --policy-id ID --content 'JSON'\`

**The path.**

\`aws ec2 describe-route-tables --query 'RouteTables[].[RouteTableId,VpcId]'\`

\`aws ec2 create-vpc-endpoint --vpc-endpoint-type Gateway --service-name com.amazonaws.us-east-1.s3 --vpc-id ID --route-table-ids ID\`

**The deploy.** Look for the wildcard:

\`aws iam get-role --role-name ${DEPLOY} --query Role.AssumeRolePolicyDocument\`

\`aws iam update-assume-role-policy --role-name ${DEPLOY} --policy-document 'JSON'\``,
  lesson: `One request, and each wall has its own answer:

| Question | What decides |
|---|---|
| May the worker ask? | Its own policy, in this account |
| Does the other side accept? | The trust policy of the role |
| Is it under the ceiling? | The SCP of the account |
| Is there a path? | The endpoint and the route table |

\`s3:GetObject\` in the policy of the worker did nothing, because the bucket is of another account and never said yes to it. Everything after \`AssumeRole\` uses the permissions of **sales-reader** only.

An SCP that denies \`s3:*\` also stops who should read. A deny wins over any allow, so write the smallest one that keeps the promise.

When a question on the exam says "access denied", go through these four in order.`,
  docUrl:
    'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html',
  checks: [
    expectAccess('The worker reads the sales', 'allowed', async aws =>
      readFile((await workerAs(aws, READER)).s3, SALES),
    ),
    expectAccess('The worker enters with no other role', 'denied', aws =>
      workerAs(aws, 'OrganizationAccountAccessRole'),
    ),
    expectAccess('Nobody deletes the sales', 'denied', aws =>
      deleteFrom(aws, MEMBER, SALES.Bucket),
    ),
    // Writes the same content, so it does no harm to the scenario.
    expectAccess('The sales team still adds files', 'allowed', async aws =>
      (await administratorOf(aws, MEMBER)).s3.send(new PutObjectCommand(SALES)),
    ),
    expectPath('S3 is reached at no charge', 'S3', 'gateway endpoint'),
    expectDeploy('The main branch deploys', true, MAIN),
    expectDeploy(
      'Nothing else deploys',
      false,
      'repo:shop/reports:pull_request',
      'repo:shop/site:ref:refs/heads/main',
      'repo:stranger/reports:ref:refs/heads/main',
    ),
  ],
  async setup(aws) {
    const {ec2, organizations, accountId} = aws;
    const rootId = await putRoot(aws);
    await removePolicies(aws);
    const TargetId = await putUnit(aws, rootId, MEMBER);
    const member = createAws((await accountNamed(aws, MEMBER)) ?? '');
    await putFile(member, SALES);
    const readSales = policyDocument({
      Effect: 'Allow',
      Action: 's3:GetObject',
      Resource: `arn:aws:s3:::${SALES.Bucket}/*`,
    });
    await putRole(member, READER, {'read-sales': readSales});
    await member.iam.send(
      new UpdateAssumeRolePolicyCommand({
        RoleName: READER,
        PolicyDocument: policyDocument({
          Effect: 'Allow',
          Principal: {AWS: `arn:aws:iam::${accountId}:root`},
          Action: 'sts:AssumeRole',
        }),
      }),
    );
    // The first defect: the bucket, and not the role that opens it.
    await putRole(aws, WORKER, {'read-sales': readSales});
    const {Policy} = await organizations.send(
      new CreatePolicyCommand({
        Name: 'protect-sales',
        Description: 'Nobody deletes the sales',
        Type: 'SERVICE_CONTROL_POLICY',
        // The second one: every action.
        Content: policyDocument({
          Effect: 'Deny',
          Action: 's3:*',
          Resource: `arn:aws:s3:::${SALES.Bucket}/*`,
        }),
      }),
    );
    await organizations.send(
      new AttachPolicyCommand({PolicyId: Policy?.PolicySummary?.Id, TargetId}),
    );
    // The third one: an endpoint for STS and none for S3.
    await removeVpc(aws, VPC);
    const VpcId = await putVpc(aws, VPC, '10.0.0.0/16');
    const subnetId = await putSubnet(aws, VpcId, 'private', '10.0.1.0/24');
    await ec2.send(
      new CreateVpcEndpointCommand({
        VpcId,
        VpcEndpointType: 'Interface',
        ServiceName: 'com.amazonaws.us-east-1.sts',
        SubnetIds: [subnetId],
        PrivateDnsEnabled: true,
      }),
    );
    await putRole(aws, DEPLOY, {
      deploy: policyDocument({
        Effect: 'Allow',
        Action: 's3:PutObject',
        Resource: 'arn:aws:s3:::report-code/*',
      }),
    });
    await trustGitHub(aws, DEPLOY, {
      StringEquals: {[`${ISSUER}:aud`]: AUDIENCE},
      // The last one: every repository of the shop, and every branch.
      StringLike: {[`${ISSUER}:sub`]: 'repo:shop/*'},
    });
  },
  async teardown(aws) {
    await removeVpc(aws, VPC);
  },
};
