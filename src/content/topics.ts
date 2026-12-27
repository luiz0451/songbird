import type {Topic} from './content.ts';

/** In the order to study them. A new topic is one more item here. */
export const TOPICS: readonly Topic[] = [
  {
    id: 'private-paths',
    tasks: ['1.2', '3.4', '4.4'],
    title: 'VPC endpoint or NAT gateway',
    note: `**The system**

An online shop. The customer only meets the web server. The heavy work happens in a private subnet, where nothing on the internet can start a connection.

\`\`\`
customer --> internet gateway --> web          public subnet
                                   |
                                   v
                              orders (SQS)
                                   |
                                   v
                                worker         private subnet
                                 | | |
            gateway endpoint <---+ | +---> NAT gateway
                  |                |            |
                  v                v            v
             photos (S3)      interface     internet gateway
                              endpoint          |
                                   |            v
                                   v         supplier
                              orders (SQS)
\`\`\`

S3 and SQS are not inside your VPC. A subnet needs a **path** to them, as it does to any address outside. The question of this topic is which path.

**Which path**

| | Gateway endpoint | Interface endpoint | NAT gateway |
|---|---|---|---|
| Reaches | S3 and DynamoDB | Most AWS services | Any address |
| Lives in | Route tables | Subnets, with private addresses | A public subnet |
| Cost | None | Per hour and per GB | Per hour and per GB |
| From on premises | No | Yes | Not its use |

**How to decide**

1. Is the destination outside AWS? NAT gateway.
2. Is it S3 or DynamoDB, from inside the VPC? Gateway endpoint.
3. Is it another AWS service, or does the request come from on premises? Interface endpoint.

One VPC can use the three at once, as the shop does.

**Clues in the exam**

- "Private subnet", "S3", "lowest cost": gateway endpoint.
- "Must not cross the public internet" with SQS, or most other services: interface endpoint.
- "Over Direct Connect" or "over VPN" to S3: interface endpoint, even if a gateway endpoint exists.
- "Download updates" or "third-party API": NAT gateway. No endpoint replaces it.

**Same decision, other systems**

- A data lake that reads terabytes from S3 in private subnets: the gateway endpoint takes the largest part of the NAT gateway bill.
- A Lambda function in a VPC that writes to DynamoDB: gateway endpoint.
- A bank with no way out to the internet: interface endpoints for each service it uses, and no NAT gateway.

**Where it goes wrong**

A gateway endpoint serves only the route tables you select. The others keep using the NAT gateway, and nothing warns you. That is the lab.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html',
        quote: 'There is no additional charge for using gateway endpoints.',
      },
      {
        url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html',
        quote:
          'If most traffic through your NAT gateway is to AWS services that support interface endpoints or gateway endpoints, consider creating an interface endpoint or gateway endpoint for these services.',
      },
    ],
    probe: ['s3-private-lowest-cost', 'sqs-without-internet'],
    lab: 'shop-2',
    practice: ['s3-from-on-premises', 's3-endpoint-new-subnets'],
    cards: [
      'gateway-endpoint-services',
      'nat-gateway-charges',
      'gateway-endpoint-on-premises',
      'gateway-endpoint-route-tables',
    ],
  },
  {
    id: 'cross-account-access',
    tasks: ['1.1'],
    title: 'Access from another account',
    note: `**The system**

The same online shop. Now a partner analyzes its sales. The partner works from its own AWS account, and has other customers there.

\`\`\`
partner account                 shop account

report collector                partner-reports (role)
  policy: may call   -------->    trust policy: who gets in
  sts:AssumeRole                  permissions policy: what it can do
      ^                                    |
      |                                    v
      +---- temporary credentials     sales (S3)
\`\`\`

An account is a wall. Nothing crosses it until **both sides** say yes: the account that asks, and the account that has the resource.

**The two policies of a role**

| | Trust policy | Permissions policy |
|---|---|---|
| Answers | Who can assume the role | What the role can do |
| Names | A principal | Actions and resources |
| Typical mistake | The wrong account, or no condition | More than what is needed |

**How to decide**

Start from who is asking.

| Who | Use |
|---|---|
| Your code on Amazon EC2 or AWS Lambda | A role on the instance or function |
| Someone in another account of yours | A role that trusts that account |
| A third party with other customers | The same, with an **external ID** |
| Employees, in many accounts | IAM Identity Center |
| The customers of your application | Amazon Cognito |

When the resource has a policy of its own, such as a bucket or a queue, you can also name the other account there. The caller then keeps its own permissions. With a role, it gives them up while it uses the role.

**Why an external ID**

The partner uses one account for all its customers. Someone else hires the same partner and gives it the ARN of **your** role. The partner has permission to assume it, and would read your sales for them. AWS calls this the **confused deputy** problem.

The partner creates one ID for each customer and sends it in every request. Your trust policy compares it. It is not a password: it only says for whom the partner is working.

**Clues in the exam**

- "Third party", "vendor", "auditor": a role with an external ID.
- "Without sharing long-term credentials": a role, not an IAM user.
- "Copy between accounts" with one identity: a bucket policy.
- "Corporate directory" and "many accounts": IAM Identity Center.

**Same decision, other systems**

- A pipeline in a tools account that deploys to production: a role in production that trusts the tools account.
- An audit account that reads the logs of all the others: a role in each account, or one bucket whose policy accepts the log service.
- A cost tool that you subscribe to: a role with an external ID and read access.

**Where it goes wrong**

The trust policy names the wrong account, or names the right one and has no condition. The first fails at once. The second works, and nothing warns you. That is the lab.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html',
        quote:
          'anyone who wants to assume the role must be a principal in the role and must include the correct external ID.',
      },
      {
        url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies-cross-account-resource-access.html',
        quote:
          'Use a role as a proxy when you want to access resources in another account that do not support resource-based policies.',
      },
    ],
    probe: ['partner-reads-bucket', 'cross-account-both-sides'],
    lab: 'iam-2',
    practice: [
      'copy-between-accounts',
      'employees-many-accounts',
      'replace-vendor-access-keys',
    ],
    cards: [
      'external-id-purpose',
      'external-id-not-secret',
      'cross-account-two-policies',
      'assumed-role-permissions',
    ],
  },
];
