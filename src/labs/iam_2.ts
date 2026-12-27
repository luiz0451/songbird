import {PutObjectCommand} from '@aws-sdk/client-s3';
import {createAws, type Aws, type RoleSession} from '../floci/aws.ts';
import {
  expectAccess,
  policyDocument,
  putFile,
  putRole,
  readFile,
  removeRole,
  type StoredFile,
} from './kit.ts';
import type {Lab} from './lab.ts';
import {putStack} from './stack.ts';

const ROLE = 'partner-reports';
const SALES: StoredFile = {
  Bucket: 'sales',
  Key: 'december.csv',
  Body: 'product,sold\nteapot,310\n',
};

/** Accounts that are not of the shop. Each one has a role that calls it. */
const PARTNER = '055500001111';
const STRANGER = '055500002222';
const CALLER = 'report-collector';
const EXTERNAL_ID = 'customer-7431';

const TEMPLATE = `Resources:
  Sales:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: sales

  Partner:
    Type: AWS::IAM::Role
    Properties:
      RoleName: partner-reports
      # The trust policy: who can assume the role.
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal:
              AWS: !Sub arn:aws:iam::\${AWS::AccountId}:root
            Action: sts:AssumeRole
      # The permissions policy: what the role can do.
      Policies:
        - PolicyName: read-sales
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - Effect: Allow
                Action: s3:GetObject
                Resource: !Sub \${Sales.Arn}/*
`;

async function enterShop(
  {accountId}: Aws,
  from: string,
  externalId?: string,
): Promise<RoleSession> {
  const caller = await createAws(from).as(CALLER);
  return caller.assume(`arn:aws:iam::${accountId}:role/${ROLE}`, externalId);
}

export const IAM_2: Lab = {
  id: 'iam-2',
  domain: 'secure',
  title: 'The partner that cannot get in',
  brief: `The shop hired a partner to analyze its sales. The partner works from its own AWS account, and does the same for many other companies.

The **partner-reports** role gives read access to the **sales** bucket. The partner tries to assume it and gets **AccessDenied**.

| From the partner | |
|---|---|
| Account | \`${PARTNER}\` |
| External ID | \`${EXTERNAL_ID}\` |

1. The partner must read the sales by assuming the role.
2. The role must refuse the partner when the External ID is missing or is the one of another company.
3. No other account may assume the role.

Press **t** to use the AWS CLI, or **e** to edit the CloudFormation template.`,
  startCommand:
    "aws iam get-role --role-name partner-reports --query 'Role.AssumeRolePolicyDocument'",
  hint: `A role has two policies. The permissions policy says what it can do, and is right. The **trust policy** says who can assume it. Which account does it name?

The partner sends its External ID with the request, and a condition compares it:

\`"Condition": {"StringEquals": {"sts:ExternalId": "ID"}}\`

Replace the whole trust policy:

\`aws iam update-assume-role-policy --role-name partner-reports --policy-document 'JSON'\``,
  lesson: `The trust policy named the account of the shop itself. Naming the partner lets it in, and is only half of the repair.

The partner has one account for all its customers. Another customer could give it the ARN of **your** role, and the partner would read your sales for them. This is the **confused deputy** problem. The External ID stops it: the partner sends the ID of the customer it is working for, and yours does not match theirs.

Access between accounts needs a yes from both sides. The partner also has a policy of its own that allows \`sts:AssumeRole\` on your role.

On the exam, "third party" and "access to our account" point to a role with an External ID. An IAM user with access keys loses.`,
  docUrl:
    'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html',
  template: TEMPLATE,
  checks: [
    expectAccess('The partner reads the sales', 'allowed', async aws =>
      readFile((await enterShop(aws, PARTNER, EXTERNAL_ID)).s3, SALES),
    ),
    expectAccess('Refuses the partner with no External ID', 'denied', aws =>
      enterShop(aws, PARTNER),
    ),
    expectAccess('Refuses the ID of another company', 'denied', aws =>
      enterShop(aws, PARTNER, 'customer-1111'),
    ),
    expectAccess('Refuses any other account', 'denied', aws =>
      enterShop(aws, STRANGER, EXTERNAL_ID),
    ),
    // Writes the same content, so a wrong policy does no harm to the scenario.
    expectAccess('The partner cannot write', 'denied', async aws =>
      (await enterShop(aws, PARTNER, EXTERNAL_ID)).s3.send(
        new PutObjectCommand(SALES),
      ),
    ),
  ],
  async setup(aws) {
    await removeRole(aws, ROLE);
    await putStack(aws, TEMPLATE);
    await putFile(aws, SALES);
    for (const accountId of [PARTNER, STRANGER]) {
      await putRole(createAws(accountId), CALLER, {
        'enter-customers': policyDocument({
          Effect: 'Allow',
          Action: 'sts:AssumeRole',
          Resource: `arn:aws:iam::*:role/${ROLE}`,
        }),
      });
    }
  },
};
