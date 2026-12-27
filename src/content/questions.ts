import type {Question} from './content.ts';

/** A new question is one more item here. */
export const QUESTIONS: readonly Question[] = [
  {
    id: 's3-object-arn',
    domain: 'secure',
    text: 'A company stores invoices in the **invoices** bucket in Amazon S3. An AWS Lambda function must read the invoices and must have no other access. The IAM policy of its execution role allows `s3:GetObject` on `arn:aws:s3:::invoices`, and every read fails with **AccessDenied**.\n\nWhich change meets the requirements?',
    options: [
      {
        text: 'Set Resource to `arn:aws:s3:::invoices/*`',
        isCorrect: true,
        why: 's3:GetObject works on objects, and this ARN names all the objects in the bucket.',
      },
      {
        text: 'Add `s3:ListBucket` on `arn:aws:s3:::invoices`',
        isCorrect: false,
        why: 'This allows listing the keys. Reading an object still needs s3:GetObject on the object.',
      },
      {
        text: 'Attach the AmazonS3FullAccess managed policy to the role',
        isCorrect: false,
        why: 'The reads would work, but so would writes, deletes and access to every other bucket.',
      },
      {
        text: 'Turn off S3 Block Public Access for the bucket',
        isCorrect: false,
        why: 'It only holds back public access. The missing permission of the role stays missing.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/security_iam_service-with-iam.html',
      quote:
        'S3 policy actions for object operations require the Resource element in policies to be the S3 object ARN',
    },
  },
  {
    id: 's3-private-lowest-cost',
    domain: 'cost',
    text: 'A company processes video on Amazon EC2 instances in private subnets. The instances read several terabytes each day from an Amazon S3 bucket in the same AWS Region, through a NAT gateway. The instances must stay private.\n\nWhich solution reduces the cost of this traffic the **MOST**?',
    options: [
      {
        text: 'Create a gateway endpoint for Amazon S3 and associate it with the route tables of the private subnets',
        isCorrect: true,
        why: 'The traffic to S3 leaves the NAT gateway, and a gateway endpoint has no charge.',
      },
      {
        text: 'Create an interface endpoint for Amazon S3 in each private subnet',
        isCorrect: false,
        why: 'It also avoids the NAT gateway, but it is billed. From inside the VPC the gateway endpoint does the same for free.',
      },
      {
        text: 'Create a NAT gateway in each Availability Zone',
        isCorrect: false,
        why: 'This can avoid charges between Availability Zones. Each gigabyte would still be charged by a NAT gateway.',
      },
      {
        text: 'Move the instances to public subnets and use an internet gateway',
        isCorrect: false,
        why: 'This avoids the NAT gateway, but the instances would no longer be private.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html',
      quote: 'There is no additional charge for using gateway endpoints.',
    },
  },
  {
    id: 'sqs-without-internet',
    domain: 'secure',
    text: 'An application runs on Amazon EC2 instances in a VPC that has no internet gateway and no NAT gateway. Security rules do not allow adding them. The application must send messages to an Amazon SQS queue, with no change to its code.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Create an interface endpoint for Amazon SQS with private DNS enabled',
        isCorrect: true,
        why: 'It puts private addresses for SQS in the VPC. With private DNS, the usual name of SQS leads to them, so the code stays the same.',
      },
      {
        text: 'Create a gateway endpoint for Amazon SQS and add it to the route tables',
        isCorrect: false,
        why: 'Gateway endpoints exist only for Amazon S3 and DynamoDB.',
      },
      {
        text: 'Create a VPC peering connection to Amazon SQS',
        isCorrect: false,
        why: 'Peering connects two VPCs. Amazon SQS is not a VPC that you can peer with.',
      },
      {
        text: 'Attach an IAM role that allows `sqs:SendMessage` to the instances',
        isCorrect: false,
        why: 'The permission is needed, but it does not create a network path to SQS.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-internetwork-traffic-privacy.html',
      quote:
        'To connect your VPC to Amazon SQS, you must first define an interface VPC endpoint, which lets you connect your VPC to other AWS services.',
    },
  },
  {
    id: 's3-from-on-premises',
    domain: 'performing',
    text: 'A company connects its data center to a VPC with AWS Direct Connect. The VPC has a gateway endpoint for Amazon S3 that its Amazon EC2 instances use. Servers in the data center must now reach Amazon S3 through the VPC, over private IP addresses.\n\nWhat should a solutions architect do?',
    options: [
      {
        text: 'Create an interface endpoint for Amazon S3 in the VPC',
        isCorrect: true,
        why: 'It has private addresses in the VPC, which the data center reaches over Direct Connect. It can work beside the gateway endpoint.',
      },
      {
        text: 'Add a route in the data center to the gateway endpoint',
        isCorrect: false,
        why: 'A gateway endpoint only serves the VPC it is in. A connection from outside cannot use it.',
      },
      {
        text: 'Add the prefix list of Amazon S3 to the network ACLs of the VPC',
        isCorrect: false,
        why: 'A network ACL cannot reference a prefix list, and allowing traffic does not create a path.',
      },
      {
        text: 'Create a NAT gateway in a private subnet and route the data center to it',
        isCorrect: false,
        why: 'A NAT gateway is for connections that start in its VPC. It does not give Amazon S3 a private address.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html',
      quote:
        'However, gateway endpoints do not allow access from on-premises networks, from peered VPCs in other AWS Regions, or through a transit gateway.',
    },
  },
  {
    id: 's3-endpoint-new-subnets',
    domain: 'cost',
    text: 'A VPC has a gateway endpoint for Amazon S3. A team adds two private subnets with a new route table, whose default route goes to a NAT gateway. The instances there read from Amazon S3 in the same Region and call the API of a partner on the internet. The charges of the NAT gateway for processed data rise sharply.\n\nWhich solution lowers them and keeps the application working?',
    options: [
      {
        text: 'Associate the new route table with the gateway endpoint',
        isCorrect: true,
        why: 'The traffic to S3 then uses the endpoint, since its route is more specific. The partner stays reachable through the NAT gateway.',
      },
      {
        text: 'Remove the default route from the new route table',
        isCorrect: false,
        why: 'The S3 traffic would not start using the endpoint, and the partner would be unreachable.',
      },
      {
        text: 'Add a bucket policy that only allows requests from the endpoint',
        isCorrect: false,
        why: 'It would deny the requests that come through the NAT gateway. A policy does not change the route.',
      },
      {
        text: 'Create a second gateway endpoint for each Availability Zone',
        isCorrect: false,
        why: 'A gateway endpoint does not belong to an Availability Zone. What counts is the route tables it is associated with.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html',
      quote:
        "Instances in subnets that aren't associated with these route tables use the public service endpoint, not the gateway endpoint.",
    },
  },
  {
    id: 'partner-reads-bucket',
    domain: 'secure',
    text: 'A company hires a software vendor to analyze log files in an Amazon S3 bucket. The vendor runs its service in its own AWS account and serves many other customers from it. The company must not share long-term credentials, and no other customer of the vendor may reach the logs through the vendor.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Create an IAM role that trusts the account of the vendor and requires an external ID',
        isCorrect: true,
        why: 'The vendor gets temporary credentials, and the external ID ties each request to the customer it is made for.',
      },
      {
        text: 'Create an IAM role that trusts the account of the vendor, and keep its ARN secret',
        isCorrect: false,
        why: 'An ARN can be learned or guessed. Another customer could give it to the vendor and get your logs.',
      },
      {
        text: 'Create an IAM user for the vendor and rotate its access keys each month',
        isCorrect: false,
        why: 'Access keys are long-term credentials, even when they are rotated.',
      },
      {
        text: 'Create an IAM role that any AWS account can assume and requires an external ID',
        isCorrect: false,
        why: 'An external ID is not a secret. Without the account of the vendor in the trust policy, whoever learns the ID gets in.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html',
      quote:
        'The primary function of the external ID is to address and prevent The confused deputy problem.',
    },
  },
  {
    id: 'cross-account-both-sides',
    domain: 'secure',
    text: 'A company has a development account and a production account. A role in the production account has a trust policy that names the development account as principal. A developer in the development account tries to assume the role and gets **AccessDenied**. No service control policy denies the action.\n\nWhat should a solutions architect do?',
    options: [
      {
        text: 'In the development account, allow the developer to call `sts:AssumeRole` on the ARN of the role',
        isCorrect: true,
        why: 'Trusting the account is the yes of one side. The account of the developer must also allow the call.',
      },
      {
        text: 'In the production account, add `sts:AssumeRole` to the permissions policy of the role',
        isCorrect: false,
        why: 'That policy says what the role can do after someone assumes it. It does not decide who can.',
      },
      {
        text: 'In the production account, create an IAM user for the developer',
        isCorrect: false,
        why: 'It avoids the role and adds long-term credentials to manage, instead of repairing the access.',
      },
      {
        text: 'Create a VPC peering connection between the two accounts',
        isCorrect: false,
        why: 'Peering connects networks. Assuming a role is a request to AWS STS, and what is missing is a permission.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html',
      quote:
        'The request is allowed only if both evaluations return a decision of Allow.',
    },
  },
  {
    id: 'copy-between-accounts',
    domain: 'secure',
    text: 'An application in account A runs with an IAM role. It must copy objects from a bucket in account A to a bucket in account B, with one request for each object. The application must keep its current permissions while it writes to account B.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Add a bucket policy in account B that allows the role to write, and allow the same action in the policy of the role',
        isCorrect: true,
        why: 'With a resource-based policy the application keeps working as its own role, so one request can read from A and write to B.',
      },
      {
        text: 'Create a role in account B that can write to its bucket, and have the application assume it before each copy',
        isCorrect: false,
        why: 'The application would give up its own permissions while it uses that role, and lose the access to the bucket in account A.',
      },
      {
        text: 'Add a bucket policy in account B that allows the role to write, and change nothing in account A',
        isCorrect: false,
        why: 'Between accounts, the policy of the role must also allow the write.',
      },
      {
        text: 'Allow the write in the policy of the role, and change nothing in account B',
        isCorrect: false,
        why: 'Account A cannot give itself access to a bucket of account B.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies-cross-account-resource-access.html',
      quote:
        'the principal still works in the trusted account and does not have to give up their permissions to receive the role permissions.',
    },
  },
  {
    id: 'employees-many-accounts',
    domain: 'secure',
    text: 'A company has 40 AWS accounts in AWS Organizations. Its employees already sign in to an external identity provider. They need access to several of the accounts, with different permissions in each one, and the company wants to manage this access in one place.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Connect the identity provider to AWS IAM Identity Center and assign permission sets to groups in each account',
        isCorrect: true,
        why: 'People, accounts and permissions meet in one place, with temporary credentials and the sign-in that the employees already have.',
      },
      {
        text: 'Create an IAM user for each employee in each account',
        isCorrect: false,
        why: 'This makes up to 40 users for each person, each with long-term credentials.',
      },
      {
        text: 'Create an IAM identity provider and a set of roles in each account',
        isCorrect: false,
        why: 'It works, but the same configuration has to be kept in 40 accounts.',
      },
      {
        text: 'Create an Amazon Cognito user pool and add the employees to it',
        isCorrect: false,
        why: 'A user pool is the sign-in of the customers of an application. It does not manage access to AWS accounts.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html',
      quote:
        'For centralized access management, we recommend that you use AWS IAM Identity Center (IAM Identity Center) to manage access to your accounts and permissions within those accounts.',
    },
  },
  {
    id: 'replace-vendor-access-keys',
    domain: 'secure',
    text: 'A security review finds that a monitoring vendor signs in to the AWS account of a company with the access keys of an IAM user. The vendor monitors many companies from its own AWS account. The company must remove the long-term credentials and keep the monitoring.\n\nWhich combination of steps meets the requirements? (Select **TWO**.)',
    options: [
      {
        text: 'Create an IAM role with the permissions that the vendor needs, and a trust policy with the account of the vendor and an external ID',
        isCorrect: true,
        why: 'The vendor assumes the role from its own account and receives temporary credentials.',
      },
      {
        text: 'Give the ARN of the role to the vendor, and delete the IAM user when the vendor uses the role',
        isCorrect: true,
        why: 'The vendor needs the ARN to assume the role. The long-term credentials only go away with the access keys.',
      },
      {
        text: 'Store the access keys in AWS Secrets Manager and share the secret with the vendor',
        isCorrect: false,
        why: 'The keys would be better kept, but they would still be long-term credentials in use by the vendor.',
      },
      {
        text: 'Require multi-factor authentication (MFA) for the IAM user',
        isCorrect: false,
        why: 'It protects the user, but the access keys remain, and an automated service cannot type a code.',
      },
      {
        text: 'Add the IAM user to a group with the ReadOnlyAccess managed policy',
        isCorrect: false,
        why: 'This changes what the user can do. The long-term credentials stay the same.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html',
      quote: 'Instead, use an IAM role and its temporary security credentials.',
    },
  },
];
