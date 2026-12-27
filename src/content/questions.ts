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
        text: 'Create an interface endpoint for Amazon S3 in each private subnet, and allow HTTPS in the security group of the endpoints',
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
        text: 'Create an IAM identity provider for the corporate directory in each account, and a set of roles for the employees in each one',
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
  {
    id: 'scp-limits-administrators',
    domain: 'secure',
    text: 'A company uses AWS Organizations with all features on. The security team must make sure that nobody in the production accounts can turn off AWS CloudTrail, including the administrators and the root user of each account.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Attach a service control policy that denies the CloudTrail actions to the OU of the production accounts',
        isCorrect: true,
        why: 'An SCP is a limit that no user or role of the member accounts can go over, and it also covers accounts added to the OU later.',
      },
      {
        text: 'Attach a permissions boundary that denies the CloudTrail actions to each IAM user',
        isCorrect: false,
        why: 'A boundary has to be set on each user and role, and it does not limit the root user.',
      },
      {
        text: 'Attach an IAM policy that denies the CloudTrail actions to the group of the administrators',
        isCorrect: false,
        why: 'An administrator can remove the policy, and it does not limit the root user.',
      },
      {
        text: 'Create an AWS Config rule that detects when CloudTrail is off',
        isCorrect: false,
        why: 'It tells you after it happened. The requirement is to prevent it.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html',
      quote:
        'SCPs offer central control over the maximum available permissions for the IAM users and IAM roles in your organization.',
    },
  },
  {
    id: 'scp-allow-gives-nothing',
    domain: 'secure',
    text: 'An SCP attached to a member account allows all actions of Amazon EC2 and Amazon S3. A new IAM user in that account has no policies. The user tries to list the buckets and gets **AccessDenied**.\n\nWhat should a solutions architect do?',
    options: [
      {
        text: 'Attach an identity-based policy that allows the action to the user',
        isCorrect: true,
        why: 'The SCP only says the maximum. Someone in the account still has to give the permission.',
      },
      {
        text: 'Add the user to the SCP as a principal',
        isCorrect: false,
        why: 'An SCP has no principal. It applies to every user and role of the accounts that it is attached to.',
      },
      {
        text: 'Attach the same SCP to the root of the organization',
        isCorrect: false,
        why: 'The ceiling would be the same, and the user would still have no permission.',
      },
      {
        text: 'Move the account to the management account of the organization',
        isCorrect: false,
        why: 'An account is not inside another one, and the missing permission would still be missing.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html',
      quote:
        'SCPs do not grant permissions to the IAM users and IAM roles in your organization.',
    },
  },
  {
    id: 'deny-regions-all-accounts',
    domain: 'secure',
    text: 'By law, a company with 30 AWS accounts can only create resources in two European Regions. Global services must keep working. The rule must also hold for accounts that are created later.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Attach an SCP to the root that denies requests to other Regions, with an exception for global services',
        isCorrect: true,
        why: 'The condition key aws:RequestedRegion says where the request goes, and a policy on the root reaches every account, now and later.',
      },
      {
        text: 'Create an IAM policy in each account that allows only the two Regions, and attach it to every user and role',
        isCorrect: false,
        why: 'This has to be repeated in every new account, and its administrators can change it.',
      },
      {
        text: 'Turn off the other Regions in the management account',
        isCorrect: false,
        why: 'What is done in one account does not change the others.',
      },
      {
        text: 'Use security groups that deny traffic to the other Regions',
        isCorrect: false,
        why: 'Security groups filter the traffic of network interfaces. They do not limit calls to the AWS APIs.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/controltower/latest/controlreference/primary-region-deny-policy.html',
      quote:
        'This control disallows access to unlisted operations in global and regional services outside of the specified Regions.',
    },
  },
  {
    id: 'new-accounts-with-rules',
    domain: 'secure',
    text: 'A growing company will create about ten AWS accounts each month. Each one must start with central logging, single sign-on and a standard set of preventive and detective rules. The team is small and has no experience with multi-account environments.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Set up a landing zone with AWS Control Tower, and create the accounts with Account Factory',
        isCorrect: true,
        why: 'It prepares the logging, the sign-in and the controls, and applies them to every new account.',
      },
      {
        text: 'Create the accounts with AWS Organizations, and write AWS CloudFormation templates for the rest',
        isCorrect: false,
        why: 'It can reach the same result, but the team would write and maintain all of it.',
      },
      {
        text: 'Create one account, and separate the teams with IAM policies and tags',
        isCorrect: false,
        why: 'It avoids the work, and also the separation between accounts that the company wants.',
      },
      {
        text: 'Create the accounts by hand from a checklist, and audit them with AWS Config',
        isCorrect: false,
        why: 'This takes work in every account, and rules that depend on people are forgotten.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/controltower/latest/userguide/what-is-control-tower.html',
      quote:
        'AWS Control Tower offers a straightforward way to set up and govern an AWS multi-account environment, following prescriptive best practices.',
    },
  },
  {
    id: 'share-subnets-between-accounts',
    domain: 'performing',
    text: 'A network team manages one VPC in its own account. Application teams, each with an account in the same organization, must launch instances in that VPC. The network team must keep the control of the subnets and route tables.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Share the subnets with the other accounts through AWS Resource Access Manager',
        isCorrect: true,
        why: 'The teams launch their resources in the shared subnets, and only the owner can change the network.',
      },
      {
        text: 'Create a VPC in each account, and peer all of them with the VPC of the network team',
        isCorrect: false,
        why: 'This makes many networks to manage, instead of one VPC for all.',
      },
      {
        text: 'Give each team an IAM user in the network account',
        isCorrect: false,
        why: 'The instances would belong to the network account, and not to the account of each team.',
      },
      {
        text: 'Attach an SCP that allows Amazon EC2 in the network account',
        isCorrect: false,
        why: 'An SCP gives no permission and shares no resource.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-sharing.html',
      quote:
        'After a subnet is shared, the participants can view, create, modify, and delete their application resources in the subnets shared with them.',
    },
  },
  {
    id: 'github-actions-no-keys',
    domain: 'secure',
    text: 'A company deploys its application to AWS from a pipeline in GitHub Actions. The pipeline uses the access keys of an IAM user, which are stored as a secret in GitHub. The security team wants to remove long-term credentials.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Create an IAM OIDC identity provider for GitHub, and a role whose trust policy accepts only the repository of the company',
        isCorrect: true,
        why: 'Each run changes a signed token for temporary credentials, and the condition on the repository keeps others out.',
      },
      {
        text: 'Create an IAM OIDC identity provider for GitHub, and a role that trusts every token of the provider, with no condition on the repository',
        isCorrect: false,
        why: 'It removes the keys, but any repository on GitHub could assume the role.',
      },
      {
        text: 'Rotate the access keys every day with an AWS Lambda function',
        isCorrect: false,
        why: 'They would still be long-term credentials that are stored outside AWS.',
      },
      {
        text: 'Store the access keys in AWS Secrets Manager and read them from the pipeline',
        isCorrect: false,
        why: 'The pipeline would need a credential to read the secret, so the problem only moves.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_oidc.html',
      quote:
        "Using an IdP helps you keep your AWS account secure because you don't have to embed and distribute long-term security credentials with your application.",
    },
  },
  {
    id: 'mobile-users-to-s3',
    domain: 'secure',
    text: 'A mobile application lets customers sign in with a social account. After that, each customer uploads photos directly from the phone to a private folder in Amazon S3.\n\nWhich solution gives the application access to AWS in the **MOST** secure way?',
    options: [
      {
        text: 'Use an Amazon Cognito identity pool to give temporary credentials with a role limited to the folder of each customer',
        isCorrect: true,
        why: 'The pool accepts the social sign-in and gives credentials that expire, limited by the policy of the role.',
      },
      {
        text: 'Put the access keys of an IAM user in the application, with a policy limited to the bucket and a new version of the application every month',
        isCorrect: false,
        why: 'Anyone can take the keys out of the application, and they are the same for every customer.',
      },
      {
        text: 'Create an IAM user for each customer after the sign-in',
        isCorrect: false,
        why: 'IAM users are not for customers, and an account has a limit of them.',
      },
      {
        text: 'Make the bucket public, and give each folder a name that is hard to guess',
        isCorrect: false,
        why: 'Whoever learns the name could read and write the photos.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-identity.html',
      quote:
        'An Amazon Cognito identity pool is a directory of federated identities that you can exchange for AWS credentials.',
    },
  },
  {
    id: 'on-premises-server-certificate',
    domain: 'secure',
    text: 'A company runs a batch job on servers in its data center. The job writes to Amazon S3 with access keys that are saved in a file. The company has its own certificate authority, and each server already has an X.509 certificate. The access keys must go away.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Use IAM Roles Anywhere, with the certificate authority of the company as the trust anchor',
        isCorrect: true,
        why: 'The servers prove who they are with the certificate and receive temporary credentials of a role.',
      },
      {
        text: 'Attach an instance profile to the servers',
        isCorrect: false,
        why: 'An instance profile is for Amazon EC2 instances. A server in a data center has none.',
      },
      {
        text: 'Create an Amazon Cognito user pool with a user for each server, and sign in at the start of each job',
        isCorrect: false,
        why: 'A user pool is the sign-in for the customers of an application.',
      },
      {
        text: 'Encrypt the file of access keys with AWS KMS',
        isCorrect: false,
        why: 'The servers would need a credential to call AWS KMS, and the long-term keys would remain.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/rolesanywhere/latest/userguide/introduction.html',
      quote:
        'You can use AWS Identity and Access Management Roles Anywhere to obtain temporary security credentials in IAM for workloads such as servers, containers, and applications that run outside of AWS.',
    },
  },
  {
    id: 'root-user-protection',
    domain: 'secure',
    text: 'A startup creates its first AWS account. So far, everyone uses the root user, and its access keys are in a script.\n\nWhich combination of steps should a solutions architect take first? (Select **TWO**.)',
    options: [
      {
        text: 'Turn on multi-factor authentication for the root user, and keep it only for the tasks that need it',
        isCorrect: true,
        why: 'The root user cannot be limited by IAM policies, so its sign-in has to be protected and rare.',
      },
      {
        text: 'Delete the access keys of the root user, and give people and scripts roles with the permissions they need',
        isCorrect: true,
        why: 'Keys of the root user give full access to whoever finds them. Roles give temporary and limited access.',
      },
      {
        text: 'Attach a policy to the root user that denies the deletion of resources',
        isCorrect: false,
        why: 'An IAM policy cannot be attached to the root user.',
      },
      {
        text: 'Rotate the access keys of the root user every 90 days',
        isCorrect: false,
        why: 'The keys would still give full access. The advice is to have none.',
      },
      {
        text: 'Keep the password of the root user in AWS Secrets Manager, and share it with the administrators who need full access',
        isCorrect: false,
        why: 'The administrators should have their own access, and not share the root user.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html',
      quote:
        'We strongly recommend that you do not create access keys for your root user because the root user has full access to all AWS services and resources in the account, including billing information.',
    },
  },
  {
    id: 'directory-saml-access',
    domain: 'secure',
    text: 'A company has one AWS account. Its 2,000 employees are in a corporate directory with an identity provider that supports SAML 2.0. Some of them need the AWS Management Console with the password that they already have.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Create an IAM SAML identity provider, and roles that the employees assume after they sign in to the directory',
        isCorrect: true,
        why: 'The directory proves who the person is, and AWS gives a temporary session of a role.',
      },
      {
        text: 'Create an IAM user for each employee with the same password as in the directory, and a group for each department of the company',
        isCorrect: false,
        why: 'The two passwords would become different, and someone who leaves would keep the access to AWS.',
      },
      {
        text: 'Create an Amazon Cognito user pool, and import the employees',
        isCorrect: false,
        why: 'It would be a second directory, and a user pool does not give access to the console.',
      },
      {
        text: 'Create an IAM group with the name of each group of the directory',
        isCorrect: false,
        why: 'A group only holds IAM users, and does not connect to a directory.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_saml.html',
      quote:
        'This feature enables federated single sign-on (SSO), so users can log into the AWS Management Console or call AWS API operations without you having to create an IAM user for everyone in your organization.',
    },
  },
  {
    id: 's3-unknown-access-pattern',
    domain: 'cost',
    text: 'A company stores millions of large media files in Amazon S3. Some of them are read every day and others are not opened for months, and this changes with no pattern. Every file must open immediately.\n\nWhich storage class reduces the cost with the **LEAST** operational overhead?',
    options: [
      {
        text: 'S3 Intelligent-Tiering is the ideal storage class when you want to optimize storage costs for data that has unknown or changing access patterns.',
        isCorrect: true,
        why: 'It moves each object between access tiers by its use, with no retrieval fees and no rules to write.',
      },
      {
        text: 'S3 Standard-IA',
        isCorrect: false,
        why: 'The files that are read every day would pay a retrieval fee each time.',
      },
      {
        text: 'S3 Glacier Flexible Retrieval',
        isCorrect: false,
        why: 'The files would take minutes or hours to open.',
      },
      {
        text: 'S3 Standard, with a lifecycle rule that moves files to S3 Standard-IA after 30 days and to S3 Glacier Instant Retrieval after 90 days',
        isCorrect: false,
        why: 'A lifecycle rule looks at the age and not at the use, so popular old files would pay retrieval fees.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html',
      quote:
        'S3 Intelligent-Tiering is the ideal storage class when you want to optimize storage costs for data that has unknown or changing access patterns.',
    },
  },
  {
    id: 's3-expire-old-versions',
    domain: 'cost',
    text: 'A bucket has versioning on. An application overwrites the same objects every hour. A lifecycle rule expires the current versions after 30 days, and the cost of the bucket keeps growing. The company only needs the versions of the last 7 days.\n\nWhat should a solutions architect do?',
    options: [
      {
        text: 'Add a rule that permanently deletes noncurrent versions 7 days after they become noncurrent',
        isCorrect: true,
        why: 'Each overwrite leaves an old version that is charged. This action removes them.',
      },
      {
        text: 'Suspend versioning on the bucket, and keep the rule that expires the current versions after 30 days',
        isCorrect: false,
        why: 'It stops new versions, but the old ones stay and are still charged. The protection of the last 7 days would also be lost.',
      },
      {
        text: 'Change the rule to expire the current versions after 7 days',
        isCorrect: false,
        why: 'With versioning on, this only adds a delete marker. The old versions remain.',
      },
      {
        text: 'Move the bucket to S3 One Zone-IA',
        isCorrect: false,
        why: 'It lowers the price per GB, and every old version would still be kept.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/intro-lifecycle-rules.html',
      quote:
        'Use this action to direct Amazon S3 to permanently delete noncurrent versions of objects.',
    },
  },
  {
    id: 's3-archive-in-minutes',
    domain: 'cost',
    text: 'A company must keep the recordings of its calls for 7 years. They are almost never needed. When a judge asks for one, the company must have it within 15 minutes.\n\nWhich solution meets the requirements at the **LOWEST** cost?',
    options: [
      {
        text: 'S3 Glacier Flexible Retrieval, with expedited retrievals and provisioned capacity',
        isCorrect: true,
        why: 'Expedited retrievals usually finish in 1 to 5 minutes, and provisioned capacity makes sure that they are accepted.',
      },
      {
        text: 'S3 Glacier Deep Archive, with standard retrievals',
        isCorrect: false,
        why: 'It costs less to keep, but a standard retrieval takes up to 12 hours.',
      },
      {
        text: 'S3 Standard-IA',
        isCorrect: false,
        why: 'It opens at once, but costs more to keep for 7 years than an archive class.',
      },
      {
        text: 'S3 Glacier Flexible Retrieval, with bulk retrievals started as soon as the judge asks',
        isCorrect: false,
        why: 'Bulk retrievals are the cheapest, and take hours.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/restoring-objects-retrieval-options.html',
      quote:
        'Provisioned Capacity helps ensure that Expedited retrieval capacity is available when you need it.',
    },
  },
  {
    id: 's3-upload-large-files',
    domain: 'performing',
    text: 'Offices on several continents upload files of 10 GB to one Amazon S3 bucket in the us-east-1 Region. The uploads are slow, and a failure starts the file again.\n\nWhich combination of actions solves the problems? (Select **TWO**.)',
    options: [
      {
        text: 'Turn on S3 Transfer Acceleration for the bucket',
        isCorrect: true,
        why: 'The files enter the AWS network at an edge location near each office.',
      },
      {
        text: 'Use multipart upload',
        isCorrect: true,
        why: 'The parts go in parallel, and only a part that fails is sent again.',
      },
      {
        text: 'Move the bucket to S3 One Zone-IA',
        isCorrect: false,
        why: 'The class changes the price and the number of zones, and not the speed of an upload.',
      },
      {
        text: 'Create a read replica of the bucket in each Region',
        isCorrect: false,
        why: 'Amazon S3 has no read replicas. Replication copies objects after they are uploaded.',
      },
      {
        text: 'Turn on versioning for the bucket',
        isCorrect: false,
        why: 'Versioning keeps old versions. It does not change how an upload works.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/transfer-acceleration.html',
      quote:
        'Amazon S3 Transfer Acceleration is a bucket-level feature that enables fast, easy, and secure transfers of files over long distances between your client and an S3 general purpose bucket.',
    },
  },
  {
    id: 's3-high-request-rate',
    domain: 'performing',
    text: 'An analytics application reads small objects from one prefix of an Amazon S3 bucket. It needs about 40,000 GET requests per second, and part of the requests is throttled.\n\nWhich change solves the problem?',
    options: [
      {
        text: 'Spread the objects over several prefixes, and read them in parallel',
        isCorrect: true,
        why: 'The request rate is for each prefix, so several prefixes together give the application what it needs.',
      },
      {
        text: 'Move the objects to S3 Intelligent-Tiering, in the Frequent Access tier',
        isCorrect: false,
        why: 'The class changes the cost. The request rate for each prefix stays the same.',
      },
      {
        text: 'Turn on S3 Transfer Acceleration',
        isCorrect: false,
        why: 'It helps with long distances, and not with the number of requests to a prefix.',
      },
      {
        text: 'Turn on Requester Pays',
        isCorrect: false,
        why: 'It changes who pays for the requests, and not how many are accepted.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html',
      quote:
        'Amazon S3 supports at least 3,500 PUT/COPY/POST/DELETE or 11,000 GET/HEAD requests per second per partitioned prefix and automatically scales to higher request rates as your traffic grows.',
    },
  },
  {
    id: 'shared-files-linux-servers',
    domain: 'resilient',
    text: 'An application on Linux runs in an Auto Scaling group across three Availability Zones. All the instances must read and write the same files, through a file system. The amount of data changes a lot.\n\nWhich storage solution meets the requirements?',
    options: [
      {
        text: 'An Amazon EFS file system, with a mount target in each Availability Zone',
        isCorrect: true,
        why: 'Instances in all the zones mount the same file system over NFS, and it grows and shrinks by itself.',
      },
      {
        text: 'An Amazon EBS io2 volume with Multi-Attach',
        isCorrect: false,
        why: 'The instances must be in the zone of the volume, and a common file system would be corrupted by many writers.',
      },
      {
        text: 'An Amazon EBS gp3 volume on each instance, with a script that copies the files',
        isCorrect: false,
        why: 'The copies would be different between two runs, and each volume has a fixed size.',
      },
      {
        text: 'The instance store of each instance',
        isCorrect: false,
        why: 'It belongs to one instance, and the data is lost when the instance stops.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html',
      quote:
        'Amazon Elastic File System (Amazon EFS) provides serverless, fully elastic file storage',
    },
  },
  {
    id: 'iops-lowest-cost',
    domain: 'cost',
    text: 'A database on an Amazon EC2 instance uses a gp2 volume of 3 TiB. The company made it this large only to reach 9,000 IOPS, and the data takes 400 GiB.\n\nWhich change keeps the performance at the **LOWEST** cost?',
    options: [
      {
        text: 'Use a gp3 volume of 400 GiB with 9,000 provisioned IOPS',
        isCorrect: true,
        why: 'With gp3 the IOPS do not depend on the size, so the company pays for the space that it uses.',
      },
      {
        text: 'Use an io2 volume of 400 GiB with 9,000 provisioned IOPS',
        isCorrect: false,
        why: 'It reaches the number, at a higher price per GB and per IOPS than gp3.',
      },
      {
        text: 'Use a gp2 volume of 400 GiB',
        isCorrect: false,
        why: 'Its baseline would be 1,200 IOPS, because gp2 gives 3 IOPS per GiB.',
      },
      {
        text: 'Use an st1 volume of 400 GiB',
        isCorrect: false,
        why: 'It is a hard disk for large sequential reads, with a few hundred IOPS.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/ebs/latest/userguide/general-purpose.html',
      quote:
        'You can scale volume performance independently of volume size, so you can provision the performance you need without adding storage capacity.',
    },
  },
  {
    id: 'windows-file-share',
    domain: 'resilient',
    text: 'A company moves a Windows application to AWS. Its servers use a shared folder over SMB, with permissions from Microsoft Active Directory. The storage must survive the loss of an Availability Zone, and the application cannot change.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Amazon FSx for Windows File Server, in a Multi-AZ deployment',
        isCorrect: true,
        why: 'It is a native Windows file system over SMB, joins Active Directory, and keeps a standby in another zone.',
      },
      {
        text: 'Amazon EFS, with a mount target in each Availability Zone',
        isCorrect: false,
        why: 'EFS works over NFS, for Linux. It has no SMB and no Windows permissions.',
      },
      {
        text: 'Amazon S3, with an interface endpoint',
        isCorrect: false,
        why: 'The application expects a shared folder, and S3 is an API for objects.',
      },
      {
        text: 'Amazon FSx for Lustre',
        isCorrect: false,
        why: 'It is for Linux and high performance computing, and does not offer SMB.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/fsx/latest/WindowsGuide/what-is.html',
      quote:
        'Amazon FSx for Windows File Server provides fully managed Microsoft Windows file servers, backed by a fully native Windows file system.',
    },
  },
  {
    id: 'hpc-scratch-storage',
    domain: 'performing',
    text: 'A research team runs a simulation for a few hours each week on hundreds of Linux instances. The input is in Amazon S3. All the instances read it at the same time, with hundreds of GB per second and latency below a millisecond. The results go back to Amazon S3.\n\nWhich storage solution meets the requirements?',
    options: [
      {
        text: 'An Amazon FSx for Lustre file system linked to the S3 bucket',
        isCorrect: true,
        why: 'It shows the objects as files, is made for this throughput, and writes the results back to the bucket.',
      },
      {
        text: 'An Amazon EFS file system, with the files copied from S3 before each run',
        isCorrect: false,
        why: 'It is a general file system. It does not reach this throughput, and the copy is extra work.',
      },
      {
        text: 'An Amazon EBS st1 volume on each instance',
        isCorrect: false,
        why: 'Each instance would need its own copy of the input.',
      },
      {
        text: 'AWS Storage Gateway in front of the bucket',
        isCorrect: false,
        why: 'It serves applications in a data center, and would limit the throughput.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/fsx/latest/LustreGuide/what-is.html',
      quote:
        'FSx for Lustre makes it easy and cost-effective to launch and run the popular, high-performance Lustre file system.',
    },
  },
  {
    id: 'on-premises-nfs-to-s3',
    domain: 'cost',
    text: 'Applications in a data center write files to an NFS share, and the disks are almost full. The company wants to keep the files in Amazon S3. The applications cannot change, and need fast access to the files used recently.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Install an Amazon S3 File Gateway in the data center',
        isCorrect: true,
        why: 'The applications see an NFS share, the files become objects in S3, and a local cache keeps the recent ones.',
      },
      {
        text: 'Schedule AWS DataSync to copy the share to Amazon S3 each night',
        isCorrect: false,
        why: 'It copies the files, but the applications would still depend on the full disks.',
      },
      {
        text: 'Mount an Amazon EFS file system over the internet',
        isCorrect: false,
        why: 'The files would not be in S3, there would be no local cache, and EFS is mounted over a private connection.',
      },
      {
        text: 'Order an AWS Snowball Edge device',
        isCorrect: false,
        why: 'It moves a large amount of data one time. It is not a share that is used every day.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/filegateway/latest/files3/what-is-file-s3.html',
      quote:
        'By using this combination, you can store and retrieve objects in Amazon S3 using industry-standard file protocols such as Network File System (NFS) and Server Message Block (SMB).',
    },
  },
  {
    id: 'reads-slow-database',
    domain: 'performing',
    text: 'A company runs an online store with an Amazon RDS for MySQL database. Business reports run many heavy queries during the day and make the store slow. The reports can use data that is a few minutes old.\n\nWhich solution improves the performance of the store with the **LEAST** change?',
    options: [
      {
        text: 'Create a read replica, and point the reports to it',
        isCorrect: true,
        why: 'The heavy queries leave the primary, and a small delay is accepted.',
      },
      {
        text: 'Convert the database to a Multi-AZ DB instance deployment, and point the reports to the standby',
        isCorrect: false,
        why: 'The standby of this deployment has no address for reads. It only takes over after a failure.',
      },
      {
        text: 'Move the database to Amazon DynamoDB',
        isCorrect: false,
        why: 'This would change the data model and the code of the store and of the reports.',
      },
      {
        text: 'Turn on automated backups, and run the reports on the last backup',
        isCorrect: false,
        why: 'Someone would have to restore the backup to a new instance before each report.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html',
      quote:
        'You can reduce the load on your primary DB instance by routing queries from your applications to the read replica.',
    },
  },
  {
    id: 'database-zone-failure',
    domain: 'resilient',
    text: 'An application uses one Amazon RDS for PostgreSQL DB instance. The database must keep working when an Availability Zone fails, with no data loss and no change to the application.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Modify the DB instance to a Multi-AZ deployment',
        isCorrect: true,
        why: 'The standby in another zone receives every write at the same time, and takes over at the same address.',
      },
      {
        text: 'Create a read replica in another Availability Zone, and promote it after a failure',
        isCorrect: false,
        why: 'The copy is asynchronous, so the last writes could be lost, and the application would need the new address.',
      },
      {
        text: 'Take a snapshot every five minutes, and restore it in another Availability Zone',
        isCorrect: false,
        why: 'Up to five minutes of data would be lost, and a restore takes time.',
      },
      {
        text: 'Put the DB instance in an Auto Scaling group across two Availability Zones',
        isCorrect: false,
        why: 'Amazon RDS instances cannot be in an EC2 Auto Scaling group.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZSingleStandby.html',
      quote:
        'In a Multi-AZ DB instance deployment, Amazon RDS automatically provisions and maintains a synchronous standby replica in a different Availability Zone.',
    },
  },
  {
    id: 'lambda-many-connections',
    domain: 'performing',
    text: 'An AWS Lambda function writes to an Amazon RDS for MySQL database. In peaks, hundreds of copies of the function open connections at the same time, and the database fails with "too many connections". Its CPU is low.\n\nWhich solution solves the problem with the **LEAST** change to the code?',
    options: [
      {
        text: 'Create an Amazon RDS Proxy, and connect the function to it',
        isCorrect: true,
        why: 'The proxy keeps a pool of connections and shares them between the copies of the function.',
      },
      {
        text: 'Add read replicas to the database',
        isCorrect: false,
        why: 'The function writes, and a replica only answers reads.',
      },
      {
        text: 'Increase the memory of the function',
        isCorrect: false,
        why: 'Each copy would still open its own connection.',
      },
      {
        text: 'Move the function to the same private subnet as the database',
        isCorrect: false,
        why: 'The network path is not the problem. The number of connections would be the same.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html',
      quote:
        'By using Amazon RDS Proxy, you can allow your applications to pool and share database connections to improve their ability to scale.',
    },
  },
  {
    id: 'aurora-other-region',
    domain: 'resilient',
    text: 'A company runs a critical application on Amazon Aurora in one Region. After the loss of that Region, the database must work in another one within minutes, with a data loss of about one second. Users in the second Region also need fast reads.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Use Aurora Global Database, with a secondary cluster in the other Region',
        isCorrect: true,
        why: 'The storage replicates with a typical delay below one second, the secondary cluster serves local reads, and it can take over.',
      },
      {
        text: 'Add Aurora Replicas in other Availability Zones',
        isCorrect: false,
        why: 'They protect from the loss of a zone, and are all in the same Region.',
      },
      {
        text: 'Copy snapshots to the other Region each hour, and restore a cluster from the last one',
        isCorrect: false,
        why: 'Up to one hour of data could be lost, and the restore would take longer than some minutes.',
      },
      {
        text: 'Export the database to Amazon S3, with cross-Region replication',
        isCorrect: false,
        why: 'The export would be old, and it has to be loaded into a new database.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database.html',
      quote:
        'An Aurora global database consists of one primary AWS Region where your data is written, and up to 10 read-only secondary AWS Regions.',
    },
  },
  {
    id: 'database-idle-at-night',
    domain: 'cost',
    text: 'A company has a MySQL database for an internal application. The use is high for some hours that nobody can predict, and almost zero at night and on weekends. The company wants to pay for what it uses, and to stop choosing instance sizes.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Amazon Aurora Serverless v2 with MySQL compatibility',
        isCorrect: true,
        why: 'The capacity follows the load by itself, and the company pays for the capacity in use.',
      },
      {
        text: 'Amazon RDS for MySQL on a large Reserved Instance',
        isCorrect: false,
        why: 'It pays for the full capacity all the time, for one or three years.',
      },
      {
        text: 'Amazon RDS for MySQL with a read replica for the peaks',
        isCorrect: false,
        why: 'The company would still choose the sizes, and pay for the replica at night.',
      },
      {
        text: 'Amazon DynamoDB with on-demand capacity',
        isCorrect: false,
        why: 'It follows the load, but it is not a relational database, so the application would be rewritten.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2.html',
      quote:
        'Aurora serverless is an on-demand, autoscaling configuration for Amazon Aurora.',
    },
  },
  {
    id: 'scan-by-other-attribute',
    domain: 'performing',
    text: 'An Amazon DynamoDB table has `order_id` as its partition key and holds millions of items. A new screen shows all the orders with a given `status`. The application uses a Scan with a filter. It is slow and uses most of the read capacity.\n\nWhich solution improves the performance the **MOST**?',
    options: [
      {
        text: 'Create a global secondary index with `status` as part of its key, and query it',
        isCorrect: true,
        why: 'The Query reads only the items with that value, instead of the whole table.',
      },
      {
        text: 'Increase the read capacity units of the table',
        isCorrect: false,
        why: 'The Scan would still read every item, and cost more.',
      },
      {
        text: 'Create a local secondary index with `status` as the partition key',
        isCorrect: false,
        why: 'A local secondary index keeps the partition key of the table, and cannot be added to a table that exists.',
      },
      {
        text: 'Put a DynamoDB Accelerator cluster in front of the table, and keep the Scan with the filter',
        isCorrect: false,
        why: 'A cache helps when the same read repeats. Each new Scan would still read the whole table.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html',
      quote:
        'To speed up queries on non-key attributes, you can create a global secondary index.',
    },
  },
  {
    id: 'session-store-any-server',
    domain: 'resilient',
    text: 'A web application runs on Amazon EC2 instances behind an Application Load Balancer. Each instance keeps the sessions of its users in memory. When Auto Scaling removes an instance, those users have to sign in again.\n\nWhich solution solves the problem with the lowest latency?',
    options: [
      {
        text: 'Keep the sessions in Amazon ElastiCache, with a replica in another Availability Zone',
        isCorrect: true,
        why: 'Any instance can read the session, in less than a millisecond, and losing an instance loses nothing.',
      },
      {
        text: 'Turn on sticky sessions in the load balancer',
        isCorrect: false,
        why: 'The user stays on one instance, and still loses the session when it goes away.',
      },
      {
        text: 'Keep the sessions on an Amazon EBS volume of each instance',
        isCorrect: false,
        why: 'The volume belongs to one instance, so the others would not see the session.',
      },
      {
        text: 'Increase the minimum size of the Auto Scaling group, so that instances are removed less often',
        isCorrect: false,
        why: 'Fewer instances would be removed, but each one would still hold sessions that can be lost.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/elasticache-use-cases.html',
      quote:
        'The primary purpose of an in-memory key-value store is to provide ultrafast (submillisecond latency) and inexpensive access to copies of data.',
    },
  },
  {
    id: 'dynamodb-microseconds',
    domain: 'performing',
    text: 'A trading application reads the same items of an Amazon DynamoDB table thousands of times per second. The reads take a few milliseconds and must take microseconds. The code should change as little as possible.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Add a DynamoDB Accelerator (DAX) cluster, and use its client',
        isCorrect: true,
        why: 'DAX is a cache with the same API as DynamoDB, and answers repeated reads in microseconds.',
      },
      {
        text: 'Add an Amazon ElastiCache cluster, and write the code that fills it',
        isCorrect: false,
        why: 'It can be as fast, but the application would have to manage the cache.',
      },
      {
        text: 'Turn on DynamoDB global tables',
        isCorrect: false,
        why: 'They bring the data to other Regions. A read still takes milliseconds.',
      },
      {
        text: 'Change the table to on-demand capacity',
        isCorrect: false,
        why: 'It changes how the capacity is charged and grows, and not the latency of a read.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.html',
      quote:
        'As an in-memory cache, DAX reduces the response times of eventually consistent read workloads by an order of magnitude from single-digit milliseconds to microseconds.',
    },
  },
  {
    id: 'dynamodb-steady-capacity',
    domain: 'cost',
    text: 'An application has used an Amazon DynamoDB table in on-demand mode for a year. The traffic is now steady, with small and slow changes during the day. The company wants to reduce the cost, with no risk of throttling when the traffic changes.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Change the table to provisioned mode, with auto scaling',
        isCorrect: true,
        why: 'For steady use, provisioned capacity costs less, and auto scaling follows the slow changes.',
      },
      {
        text: 'Keep on-demand mode, and add a DAX cluster',
        isCorrect: false,
        why: 'DAX is charged by the hour for each node. It would add a cost.',
      },
      {
        text: 'Change the table to provisioned mode, with the capacity of the average hour',
        isCorrect: false,
        why: 'Above the average, the requests would be throttled.',
      },
      {
        text: 'Move the table to the DynamoDB Standard-IA table class',
        isCorrect: false,
        why: 'It lowers the storage and raises the price of the requests, which fits tables that are rarely read.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/capacity-mode.html',
      quote:
        'You can choose to use provisioned capacity if you have steady workloads with predictable growth, and if you can reliably forecast capacity requirements for your application.',
    },
  },
  {
    id: 'players-ranking',
    domain: 'performing',
    text: 'A game shows a ranking of the best players that changes several times per second. The ranking is now calculated by a query with ORDER BY on an Amazon RDS database, which is overloaded.\n\nWhich solution meets the requirements with the **LEAST** effort in code?',
    options: [
      {
        text: 'Keep the ranking in a sorted set of Amazon ElastiCache for Valkey or Redis OSS',
        isCorrect: true,
        why: 'A sorted set keeps the order at each write, so reading the top players is immediate.',
      },
      {
        text: 'Keep the scores in Amazon ElastiCache for Memcached, and sort them in the application',
        isCorrect: false,
        why: 'Memcached has no sorted structure. The application would sort the players by itself.',
      },
      {
        text: 'Add read replicas to the database',
        isCorrect: false,
        why: 'The heavy query would run in more places, and would still be slow.',
      },
      {
        text: 'Write the scores to Amazon S3, and query them with Amazon Athena',
        isCorrect: false,
        why: 'Athena is for analysis. It takes seconds and charges by the data read.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/elasticache-use-cases.html',
      quote:
        'With Valkey or Redis OSS sorted sets you can move the computational complexity of leaderboards from your application to your cluster.',
    },
  },
  {
    id: 'dr-lowest-cost-hours',
    domain: 'cost',
    text: 'A company needs a disaster recovery plan in a second Region for an internal application. It may be down for up to 24 hours and may lose up to 12 hours of data. The infrastructure is written in AWS CloudFormation templates.\n\nWhich strategy meets the requirements at the **LOWEST** cost?',
    options: [
      {
        text: 'Copy backups to the second Region every few hours, and create the infrastructure from the templates after a disaster',
        isCorrect: true,
        why: 'Backup and restore takes hours, which is accepted here, and between disasters only the storage is paid.',
      },
      {
        text: 'Keep the database replicated in the second Region all the time, with the servers created and turned off until there is a disaster',
        isCorrect: false,
        why: 'Pilot light also meets the objectives, but pays for a database that runs all the time.',
      },
      {
        text: 'Keep a small copy of the whole application running in the second Region',
        isCorrect: false,
        why: 'Warm standby recovers in minutes, which nobody asked for, and pays for servers all the time.',
      },
      {
        text: 'Serve users from both Regions at the same time',
        isCorrect: false,
        why: 'Active/active is the most expensive strategy, for a recovery time near zero.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html',
      quote:
        'Backup and restore is a suitable approach for mitigating against data loss or corruption.',
    },
  },
  {
    id: 'backup-many-services',
    domain: 'resilient',
    text: 'A company uses Amazon EBS, Amazon RDS, Amazon DynamoDB and Amazon EFS. Each team has its own backup scripts, and some of them stopped working. The company wants one schedule, one retention period, and copies in a second Region.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Create a backup plan in AWS Backup that selects the resources by tag and copies the backups to the second Region',
        isCorrect: true,
        why: 'One plan covers all four services, with schedule, retention and copy, and no script.',
      },
      {
        text: 'Write an AWS Lambda function that creates the snapshots of each service on a schedule and copies them to the second Region',
        isCorrect: false,
        why: 'The company would write and maintain one more script.',
      },
      {
        text: 'Turn on the automated backups of each service',
        isCorrect: false,
        why: 'Each service has its own rules, and there would be no single place for schedule and retention.',
      },
      {
        text: 'Copy all the data to an Amazon S3 bucket with AWS DataSync every night',
        isCorrect: false,
        why: 'DataSync moves files and objects. It does not back up databases or volumes.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html',
      quote:
        'With AWS Backup, you can automate and consolidate backup tasks that were previously performed service-by-service, without creating custom scripts and manual processes.',
    },
  },
  {
    id: 'dr-minutes-small-copy',
    domain: 'resilient',
    text: 'A company sells tickets online from one Region. If the Region fails, the application must accept requests from another Region within a few minutes, at first with less capacity. Paying for the full capacity twice is not acceptable.\n\nWhich strategy meets the requirements?',
    options: [
      {
        text: 'Warm standby, with a small copy of the application running in the second Region, which grows after the failover',
        isCorrect: true,
        why: 'It is fully functional, so it can take requests at once, and costs less than a full copy.',
      },
      {
        text: 'Pilot light, with the data replicated to the second Region and the application servers turned off until the failover',
        isCorrect: false,
        why: 'Nothing can serve a request until the servers are started and configured.',
      },
      {
        text: 'Backup and restore, with copies of the backups in the second Region',
        isCorrect: false,
        why: 'To create the infrastructure and restore the data takes hours.',
      },
      {
        text: 'Multi-site active/active, with the full capacity in both Regions',
        isCorrect: false,
        why: 'It meets the time, but the company refuses to pay for the full capacity twice.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html',
      quote:
        'The warm standby approach involves ensuring that there is a scaled down, but fully functional, copy of your production environment in another Region.',
    },
  },
  {
    id: 'records-nobody-deletes',
    domain: 'secure',
    text: 'A financial company must keep transaction records in Amazon S3 for 7 years. By law, nobody can change or delete them in that time, including the root user of the account.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Use S3 Object Lock in compliance mode, with a retention period of 7 years',
        isCorrect: true,
        why: 'No user can delete a locked version or make the period shorter, not even the root user.',
      },
      {
        text: 'Use S3 Object Lock in governance mode, with a retention period of 7 years',
        isCorrect: false,
        why: 'Users with a special permission can remove the lock in this mode.',
      },
      {
        text: 'Turn on versioning and MFA delete',
        isCorrect: false,
        why: 'The root user with the MFA device can still delete a version for good.',
      },
      {
        text: 'Use a bucket policy that denies s3:DeleteObject to everyone',
        isCorrect: false,
        why: 'Whoever can change the policy can remove the rule.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html',
      quote:
        "In compliance mode, a protected object version can't be overwritten or deleted by any user, including the root user in your AWS account.",
    },
  },
  {
    id: 'replicate-objects-region',
    domain: 'resilient',
    text: 'A company has a bucket with 5 million objects in one Region. All of them, and every new one, must also exist in a bucket in another Region.\n\nWhich combination of actions meets the requirements? (Select **TWO**.)',
    options: [
      {
        text: 'Turn on versioning in both buckets, and create a Cross-Region Replication rule',
        isCorrect: true,
        why: 'Live replication copies what is written after the rule exists, and needs versioning on both sides.',
      },
      {
        text: 'Run an S3 Batch Replication job for the objects that already exist',
        isCorrect: true,
        why: 'The rule does not go back in time. The job copies what was there before it.',
      },
      {
        text: 'Turn on S3 Transfer Acceleration in the first bucket',
        isCorrect: false,
        why: 'It makes uploads from far away faster, and copies nothing.',
      },
      {
        text: 'Move the objects to S3 Standard-IA',
        isCorrect: false,
        why: 'The class changes the price. The objects stay in the same Region.',
      },
      {
        text: 'Create an S3 lifecycle rule that moves the objects to the second bucket',
        isCorrect: false,
        why: 'A lifecycle rule changes the class or deletes. It does not move objects to another bucket.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html',
      quote:
        'To replicate existing objects from the source bucket to one or more destination buckets on demand, use S3 Batch Replication.',
    },
  },
  {
    id: 'orders-lost-in-peaks',
    domain: 'resilient',
    text: 'A web application sends each order directly to a group of processing servers over HTTP. In sales, the servers cannot keep up and some orders are lost. An order may be processed some minutes later, and none can be lost.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Send the orders to an Amazon SQS queue, and let the servers take them and delete each one after processing',
        isCorrect: true,
        why: 'The queue keeps the orders until a server has finished them, whatever the speed of the servers.',
      },
      {
        text: 'Send the orders to an Amazon SNS topic with the processing servers as HTTP subscribers, and turn on delivery retries',
        isCorrect: false,
        why: 'A topic pushes at once. Servers that are overloaded would still refuse the orders.',
      },
      {
        text: 'Put an Application Load Balancer in front of the processing servers',
        isCorrect: false,
        why: 'It spreads the requests, and keeps none of them when all the servers are busy.',
      },
      {
        text: 'Use larger instances for the processing servers',
        isCorrect: false,
        why: 'It moves the limit, and a larger peak would lose orders again.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html',
      quote:
        'This invisibility is controlled by the visibility timeout, which ensures that other consumers cannot process the same message while you are working on it.',
    },
  },
  {
    id: 'one-event-many-systems',
    domain: 'resilient',
    text: 'When an order is paid, four systems must know. Each one works at its own speed, and may be down for some minutes without losing orders. One of them only wants orders above 1,000 dollars. The checkout must send one message only.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Publish to an Amazon SNS topic with one Amazon SQS queue for each system, and a filter policy on one subscription',
        isCorrect: true,
        why: 'Each system has its own copy that waits for it, and the filter leaves out what the fourth does not want.',
      },
      {
        text: 'Send to one Amazon SQS queue that the four systems read',
        isCorrect: false,
        why: 'A message is deleted by the first system that finishes it, so the others would not see it.',
      },
      {
        text: 'Publish to an Amazon SNS topic with the four systems as HTTP subscribers',
        isCorrect: false,
        why: 'A system that is down for longer than the retries would lose the message.',
      },
      {
        text: 'Send to four Amazon SQS queues from the checkout, with a condition in its code for the orders above 1,000 dollars',
        isCorrect: false,
        why: 'The checkout would send four messages, and would change with each new system.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html',
      quote:
        'To receive only a subset of the messages, a subscriber must assign a filter policy to the topic subscription.',
    },
  },
  {
    id: 'payments-in-order',
    domain: 'resilient',
    text: 'A bank application puts deposits and withdrawals in a queue. The operations of one account must be processed in the order in which they arrive, and none can be processed twice. Different accounts can be processed at the same time.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'An Amazon SQS FIFO queue, with the account number as the message group ID',
        isCorrect: true,
        why: 'The order is kept inside each group, and different groups are processed in parallel.',
      },
      {
        text: 'An Amazon SQS FIFO queue, with the same message group ID for all the messages',
        isCorrect: false,
        why: 'The order would be right, but only one operation at a time would be processed in the whole bank.',
      },
      {
        text: 'An Amazon SQS standard queue, with a longer visibility timeout',
        isCorrect: false,
        why: 'A standard queue may deliver out of order and more than once.',
      },
      {
        text: 'An Amazon SNS standard topic, with one subscription for each account',
        isCorrect: false,
        why: 'It does not keep the order, and the subscriptions would change with each account.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-fifo-queues.html',
      quote:
        'Additionally, FIFO queues support message groups that allow multiple ordered message groups within a single queue.',
    },
  },
  {
    id: 'approval-takes-days',
    domain: 'resilient',
    text: 'A company automates its refunds. The process checks the order, asks a manager for approval, which can take days, returns the money, and sends an email. If one step fails it must be tried again, and the team must see where each refund is.\n\nWhich solution meets the requirements with the **LEAST** development effort?',
    options: [
      {
        text: 'An AWS Step Functions standard workflow that calls each step and waits for the approval',
        isCorrect: true,
        why: 'It keeps the state, retries, waits for up to one year, and shows each execution.',
      },
      {
        text: 'One AWS Lambda function that runs all the steps and waits for the manager',
        isCorrect: false,
        why: 'A function runs for minutes, and not for days.',
      },
      {
        text: 'An Amazon SQS queue between each step, with an application that tracks the state of each refund',
        isCorrect: false,
        why: 'It works, but the team would write the state, the retries and the screen.',
      },
      {
        text: 'An Amazon EventBridge rule that starts all the steps at the same time',
        isCorrect: false,
        why: 'The steps depend on each other, and a rule does not keep their state.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html',
      quote:
        'With AWS Step Functions, you can create workflows, also called State machines , to build distributed applications, automate processes, orchestrate microservices, and create data and machine learning pipelines.',
    },
  },
  {
    id: 'broker-with-amqp',
    domain: 'resilient',
    text: 'A company moves an application to AWS. Its parts exchange messages through RabbitMQ, over AMQP. The company wants a managed service and has no time to change the code.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Amazon MQ for RabbitMQ',
        isCorrect: true,
        why: 'It is a managed broker with the same protocol, so the application only changes the address.',
      },
      {
        text: 'Amazon SQS',
        isCorrect: false,
        why: 'It has its own API. The code that sends and receives messages would be rewritten.',
      },
      {
        text: 'Amazon SNS',
        isCorrect: false,
        why: 'It has its own API too, and pushes messages instead of keeping them in queues.',
      },
      {
        text: 'RabbitMQ on Amazon EC2 instances in an Auto Scaling group',
        isCorrect: false,
        why: 'The code would not change, but the company would manage the servers and the broker.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/amazon-mq/latest/developer-guide/welcome.html',
      quote:
        'You can create a new Amazon MQ broker using industry standard messaging protocols, or migrate existing message brokers to Amazon MQ without rewriting messaging code.',
    },
  },
  {
    id: 'containers-without-servers',
    domain: 'performing',
    text: 'A company has a web application in Docker containers. It must run on AWS all the time and grow with the traffic. The team does not want to manage servers, and does not use Kubernetes.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Amazon ECS with the AWS Fargate launch type, behind an Application Load Balancer, with service auto scaling',
        isCorrect: true,
        why: 'Fargate runs the containers with no instances to patch or scale.',
      },
      {
        text: 'Amazon ECS with the Amazon EC2 launch type, in an Auto Scaling group behind an Application Load Balancer',
        isCorrect: false,
        why: 'The team would still manage the instances of the cluster.',
      },
      {
        text: 'Amazon EKS with self-managed nodes',
        isCorrect: false,
        why: 'It adds Kubernetes, which the team does not use, and servers to manage.',
      },
      {
        text: 'Docker installed on Amazon EC2 instances with a user data script',
        isCorrect: false,
        why: 'The team would manage the servers, and also how the containers are placed and replaced.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html',
      quote:
        'AWS Fargate is a technology that you can use with Amazon ECS to run containers without having to manage servers or clusters of Amazon EC2 instances.',
    },
  },
  {
    id: 'function-overloads-database',
    domain: 'resilient',
    text: 'An AWS Lambda function reads an Amazon SQS queue and writes to a database that accepts few connections. When many messages arrive, hundreds of copies of the function run, and the database fails. The messages can wait.\n\nWhich change solves the problem with the **LEAST** effort?',
    options: [
      {
        text: 'Set a reserved concurrency for the function that the database can bear',
        isCorrect: true,
        why: 'It is a maximum of copies at the same time. The other messages wait in the queue.',
      },
      {
        text: 'Set a provisioned concurrency for the function, so that its copies are ready',
        isCorrect: false,
        why: 'It keeps copies ready to start. It does not limit how many run.',
      },
      {
        text: 'Increase the timeout of the function',
        isCorrect: false,
        why: 'The same number of copies would run, for longer.',
      },
      {
        text: 'Replace the queue with an Amazon SNS topic',
        isCorrect: false,
        why: 'A topic pushes everything at once, and nothing would wait.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html',
      quote:
        'Reserved concurrency – This sets both the maximum and minimum number of concurrent instances allocated to your Event Function.',
    },
  },
  {
    id: 'job-of-two-hours',
    domain: 'cost',
    text: 'Every night, a company runs hundreds of independent jobs in containers. Each one takes about two hours, and can start again if it is interrupted. The company does not want to manage the scheduling or the servers.\n\nWhich solution meets the requirements at the **LOWEST** cost?',
    options: [
      {
        text: 'AWS Batch, with a compute environment of Spot Instances',
        isCorrect: true,
        why: 'It queues the jobs, starts the instances that they need, and uses spare capacity at a lower price.',
      },
      {
        text: 'One AWS Lambda function for each job',
        isCorrect: false,
        why: 'A job of two hours is longer than a function can run.',
      },
      {
        text: 'An Auto Scaling group of On-Demand Instances that runs all day',
        isCorrect: false,
        why: 'The company would pay for the day, at the full price, and write the scheduling.',
      },
      {
        text: 'Amazon ECS services on AWS Fargate, always on',
        isCorrect: false,
        why: 'A service keeps containers running. The jobs only exist at night.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/batch/latest/userguide/what-is-batch.html',
      quote:
        'AWS Batch helps you to run batch computing workloads on the AWS Cloud.',
    },
  },
  {
    id: 'kubernetes-to-aws',
    domain: 'performing',
    text: 'A company runs its applications on Kubernetes in a data center, with many configuration files and tools of the Kubernetes community. It wants to move to AWS, keep those files and tools, and stop managing the control plane.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Amazon EKS',
        isCorrect: true,
        why: 'It is Kubernetes with a managed control plane, so the same files and tools work.',
      },
      {
        text: 'Amazon ECS on AWS Fargate',
        isCorrect: false,
        why: 'ECS is not Kubernetes. The configuration would be written again.',
      },
      {
        text: 'Kubernetes installed on Amazon EC2 instances',
        isCorrect: false,
        why: 'The files would work, but the company would still manage the control plane.',
      },
      {
        text: 'AWS Lambda with container images',
        isCorrect: false,
        why: 'The applications would have to become functions that start from events.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/eks/latest/userguide/what-is-eks.html',
      quote:
        'Amazon Elastic Kubernetes Service (EKS) provides a fully managed Kubernetes service that eliminates the complexity of operating Kubernetes clusters.',
    },
  },
  {
    id: 'function-slow-first-call',
    domain: 'performing',
    text: 'An API runs on AWS Lambda behind Amazon API Gateway. Most calls answer in 50 milliseconds, but the first ones after a quiet period take several seconds, while the function loads its libraries. The peak is at 9:00 on working days, and every call must be fast.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Use provisioned concurrency, scheduled to grow before 9:00',
        isCorrect: true,
        why: 'The copies are initialized before the calls arrive, so there is no cold start.',
      },
      {
        text: 'Use reserved concurrency',
        isCorrect: false,
        why: 'It keeps room for the function, but does not initialize the copies.',
      },
      {
        text: 'Increase the timeout of the function',
        isCorrect: false,
        why: 'The first call would be as slow as before.',
      },
      {
        text: 'Put an Amazon SQS queue between the API and the function',
        isCorrect: false,
        why: 'The caller of an API waits for the answer, and a queue would make it wait more.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html',
      quote:
        'Provisioned concurrency is useful for reducing cold start latencies for functions and designed to make functions available with double-digit millisecond response times.',
    },
  },
  {
    id: 'scale-with-average-cpu',
    domain: 'performing',
    text: 'A web application runs on Amazon EC2 instances in an Auto Scaling group. The traffic changes during the day with no fixed time. The company wants the average CPU to stay near 50%, with the simplest configuration.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'A target tracking scaling policy on the average CPU, with a target of 50%',
        isCorrect: true,
        why: 'The group creates the alarms and adds or removes instances to stay near the value.',
      },
      {
        text: 'A scheduled action that adds instances at noon',
        isCorrect: false,
        why: 'The traffic has no fixed time.',
      },
      {
        text: 'A step scaling policy, with one Amazon CloudWatch alarm for each level of CPU',
        isCorrect: false,
        why: 'It can work, but the company would design and maintain each alarm and step.',
      },
      {
        text: 'A larger instance type, with a fixed number of instances',
        isCorrect: false,
        why: 'It would be too much at some hours and too little at others.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html',
      quote:
        'A target tracking scaling policy automatically scales the capacity of your Auto Scaling group based on a target metric value.',
    },
  },
  {
    id: 'cheapest-interruptible-job',
    domain: 'cost',
    text: 'A company processes satellite images on Amazon EC2 instances. Each image takes some minutes and is processed again if something fails. The work has no deadline.\n\nWhich purchase option has the **LOWEST** cost?',
    options: [
      {
        text: 'Spot Instances',
        isCorrect: true,
        why: 'The work accepts interruptions, so it can use spare capacity at a large discount.',
      },
      {
        text: 'On-Demand Instances',
        isCorrect: false,
        why: 'They are never taken back, and cost more. The work does not need that.',
      },
      {
        text: 'Standard Reserved Instances for three years',
        isCorrect: false,
        why: 'They pay for a steady use, and this work comes and goes.',
      },
      {
        text: 'Dedicated Hosts',
        isCorrect: false,
        why: 'They are for licenses and compliance, at the highest price.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-spot-instances.html',
      quote:
        'Spot Instances are a cost-effective choice if you can be flexible about when your applications run and if your applications can be interrupted.',
    },
  },
  {
    id: 'scale-by-queue-size',
    domain: 'performing',
    text: 'Amazon EC2 instances in an Auto Scaling group convert videos that wait in an Amazon SQS queue. The group scales by CPU. The CPU is always high, even with few videos, and at other times thousands of videos wait for hours.\n\nWhat should a solutions architect do?',
    options: [
      {
        text: 'Scale by the number of messages in the queue for each instance',
        isCorrect: true,
        why: 'This number says how much work each instance has waiting, which is what the company wants to keep low.',
      },
      {
        text: 'Scale by the network traffic of the instances',
        isCorrect: false,
        why: 'It does not say how many videos are waiting.',
      },
      {
        text: 'Scale by CPU, and increase the visibility timeout of the queue',
        isCorrect: false,
        why: 'It avoids that a video is converted twice. The videos would wait as long as before.',
      },
      {
        text: 'Scale by CPU, with a lower target',
        isCorrect: false,
        why: 'The CPU does not follow the size of the queue, so the group would grow for the wrong reason.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-using-sqs-queue.html',
      quote:
        'You can scale your Auto Scaling group in response to changes in system load in an Amazon Simple Queue Service (Amazon SQS) queue.',
    },
  },
  {
    id: 'steady-and-changing-compute',
    domain: 'cost',
    text: 'A company has a steady use of compute for the next three years. Today it runs on Amazon EC2. In the next months, part of it will change instance family, and part will move to AWS Fargate and AWS Lambda.\n\nWhich option gives a discount during all the changes?',
    options: [
      {
        text: 'A Compute Savings Plan',
        isCorrect: true,
        why: 'The commitment is in dollars per hour, and applies to any family and Region, and to Fargate and Lambda.',
      },
      {
        text: 'An EC2 Instance Savings Plan',
        isCorrect: false,
        why: 'The discount is larger, but only for one family in one Region, and not for Fargate or Lambda.',
      },
      {
        text: 'Standard Reserved Instances',
        isCorrect: false,
        why: 'They are tied to an instance family, and do not cover Fargate or Lambda.',
      },
      {
        text: 'Spot Instances for all the workloads',
        isCorrect: false,
        why: 'They can be interrupted at any moment, and nothing says that these workloads accept it.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/savingsplans/latest/userguide/plan-types.html',
      quote: 'They also apply to your Fargate and Lambda usage.',
    },
  },
  {
    id: 'peak-known-hour',
    domain: 'performing',
    text: 'The employees of a company open an internal application at 8:00 on working days. It runs in an Auto Scaling group with target tracking by CPU. From 8:00 to 8:20 it is slow, while new instances start.\n\nWhich solution solves the problem at the **LOWEST** cost?',
    options: [
      {
        text: 'Add a scheduled action that increases the capacity before 8:00 on working days',
        isCorrect: true,
        why: 'The hour is known, so the instances are ready when the employees arrive.',
      },
      {
        text: 'Increase the minimum capacity of the group to the size of the peak, at all hours',
        isCorrect: false,
        why: 'It solves the problem, and pays for the peak all day and on weekends.',
      },
      {
        text: 'Lower the CPU target',
        isCorrect: false,
        why: 'The instances would still start only after the load arrives.',
      },
      {
        text: 'Shorten the health check grace period',
        isCorrect: false,
        why: 'The instances could be replaced before they finish starting, and would not start faster.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-scheduled-scaling.html',
      quote:
        'With scheduled scaling, you can set up automatic scaling for your application based on predictable load changes.',
    },
  },
  {
    id: 'route-by-url-path',
    domain: 'performing',
    text: 'A company divides its site into services. Requests to `/orders` must go to one group of containers, and requests to `/catalog` to another. Both use the same domain over HTTPS.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'An Application Load Balancer, with a rule by path for each target group',
        isCorrect: true,
        why: 'It reads the HTTP request, and sends each path to its group with one load balancer.',
      },
      {
        text: 'A Network Load Balancer, with a listener for each service',
        isCorrect: false,
        why: 'It works at the connection level, and does not see the path.',
      },
      {
        text: 'Amazon Route 53, with a record for each path',
        isCorrect: false,
        why: 'DNS only knows the name, and never the path.',
      },
      {
        text: 'An Amazon EC2 instance with a proxy that reads the path and calls each service',
        isCorrect: false,
        why: 'It works, but the company would manage the server and its failures.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html',
      quote:
        'An Application Load Balancer functions at the application layer, the seventh layer of the Open Systems Interconnection (OSI) model.',
    },
  },
  {
    id: 'send-users-to-reserve-site',
    domain: 'resilient',
    text: 'An application runs behind an Application Load Balancer in one Region. When it is down, users must see a static page hosted in Amazon S3, with no manual work.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Use Amazon Route 53 failover records, with a health check on the primary, and the static site as the secondary',
        isCorrect: true,
        why: 'Route 53 answers with the secondary while the primary is not healthy.',
      },
      {
        text: 'Use Amazon Route 53 weighted records, with 50% for each one',
        isCorrect: false,
        why: 'Half of the users would see the static page when everything is fine.',
      },
      {
        text: 'Use Amazon Route 53 latency records for the load balancer and for the static site, with a TTL of 60 seconds',
        isCorrect: false,
        why: 'The answer depends on the network, and the static page could be the fastest.',
      },
      {
        text: 'Use a simple record, and change it when the application is down',
        isCorrect: false,
        why: 'Someone would have to notice and change the record.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html',
      quote:
        'Failover routing policy – Use when you want to configure active-passive failover.',
    },
  },
  {
    id: 'fixed-address-tcp-millions',
    domain: 'performing',
    text: 'A payment service receives millions of TCP connections with very low latency. The banks that call it only allow fixed IP addresses in their firewalls.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'A Network Load Balancer with an Elastic IP address in each Availability Zone',
        isCorrect: true,
        why: 'It works with TCP, takes millions of requests per second, and its addresses do not change.',
      },
      {
        text: 'An Application Load Balancer',
        isCorrect: false,
        why: 'It works with HTTP, and its IP addresses change.',
      },
      {
        text: 'A Gateway Load Balancer',
        isCorrect: false,
        why: 'It sends traffic through firewalls and other appliances. It does not publish an application.',
      },
      {
        text: 'Amazon Route 53 multivalue answers with the addresses of the instances',
        isCorrect: false,
        why: 'The addresses would change each time that an instance is replaced.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/network/introduction.html',
      quote:
        'Each load balancer node in the Availability Zone uses this network interface to get a static IP address.',
    },
  },
  {
    id: 'nearest-region-latency',
    domain: 'performing',
    text: 'A company runs the same application in three Regions, each one behind its own Application Load Balancer. Each user should reach the Region that answers fastest.\n\nWhich Amazon Route 53 configuration meets the requirement?',
    options: [
      {
        text: 'Latency records, one for each Region',
        isCorrect: true,
        why: 'Route 53 answers with the Region that has the lowest latency for the user.',
      },
      {
        text: 'Geolocation records, one for each continent',
        isCorrect: false,
        why: 'They decide by where the user is, and the closest place on the map is not always the fastest.',
      },
      {
        text: 'Weighted records with the same weight',
        isCorrect: false,
        why: 'Each user would go to any Region, by chance.',
      },
      {
        text: 'A failover record for each Region',
        isCorrect: false,
        why: 'Failover has one primary, and the others only answer when it is down.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html',
      quote:
        'Latency routing policy – Use when you have resources in multiple AWS Regions and you want to route traffic to the Region that provides the best latency.',
    },
  },
  {
    id: 'domain-root-to-load-balancer',
    domain: 'cost',
    text: 'A company has the hosted zone `example.com` in Amazon Route 53. Users who type `example.com`, with no `www`, must reach an Application Load Balancer.\n\nWhich record should a solutions architect create?',
    options: [
      {
        text: 'An alias A record for `example.com` that points to the load balancer',
        isCorrect: true,
        why: 'An alias works at the root of the domain, and follows the addresses of the load balancer when they change.',
      },
      {
        text: 'A CNAME record for `example.com` that points to the name of the load balancer',
        isCorrect: false,
        why: 'DNS does not allow a CNAME at the root of a domain.',
      },
      {
        text: 'An A record for `example.com` with the current IP addresses of the load balancer',
        isCorrect: false,
        why: 'These addresses change, and the record would stop working.',
      },
      {
        text: 'An MX record for `example.com` that points to the load balancer',
        isCorrect: false,
        why: 'MX is for mail servers.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-choosing-alias-non-alias.html',
      quote:
        'Unlike a CNAME record, you can create an alias record at the top node of a DNS namespace, also known as the zone apex .',
    },
  },
  {
    id: 'static-site-worldwide',
    domain: 'performing',
    text: 'A company hosts a site of static files in an Amazon S3 bucket in one Region. Users on other continents say that it is slow. The bucket must not be public.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Use Amazon CloudFront with the bucket as the origin and an origin access control, and allow only the distribution in the bucket policy',
        isCorrect: true,
        why: 'The files are kept close to the users, and nobody reaches the bucket directly.',
      },
      {
        text: 'Copy the bucket to several Regions with Cross-Region Replication, and use Amazon Route 53 latency routing to send each user to the closest bucket',
        isCorrect: false,
        why: 'It makes more buckets to manage and to keep the same, and they would have to be public for the users.',
      },
      {
        text: 'Use AWS Global Accelerator in front of the bucket',
        isCorrect: false,
        why: 'Its endpoints are load balancers, instances and IP addresses, and not buckets. It keeps no copies.',
      },
      {
        text: 'Turn on S3 Transfer Acceleration',
        isCorrect: false,
        why: 'It is made for long transfers with a bucket, mainly uploads, and keeps no copies for the users.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html',
      quote:
        'CloudFront provides two ways to send authenticated requests to an Amazon S3 origin: origin access control (OAC) and origin access identity (OAI).',
    },
  },
  {
    id: 'udp-game-two-addresses',
    domain: 'performing',
    text: 'An online game uses UDP, with servers behind Network Load Balancers in two Regions. Players on other continents have a high and unstable latency. The game must use fixed IP addresses, and change Region in seconds when one fails.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'AWS Global Accelerator, with the load balancers of both Regions as endpoints',
        isCorrect: true,
        why: 'It gives static addresses, takes UDP at the edge, and stops using a Region that is not healthy.',
      },
      {
        text: 'Amazon CloudFront, with the load balancers as origins',
        isCorrect: false,
        why: 'CloudFront serves HTTP and HTTPS, and not a game over UDP.',
      },
      {
        text: 'Amazon Route 53 latency routing to the load balancers, with health checks',
        isCorrect: false,
        why: 'The players would still cross the internet, and would keep the old address until the TTL ends.',
      },
      {
        text: 'A larger Network Load Balancer in each Region',
        isCorrect: false,
        why: 'The problem is the path between the players and the Region.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html',
      quote:
        'By default, Global Accelerator provides you with static IP addresses that you associate with your accelerator.',
    },
  },
  {
    id: 'videos-for-subscribers',
    domain: 'secure',
    text: 'A company delivers video lessons through Amazon CloudFront. Each lesson is made of hundreds of small files. Only users with a paid subscription can watch, and the addresses of the files must not change.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Use CloudFront signed cookies',
        isCorrect: true,
        why: 'One cookie gives access to many files, and their addresses stay the same.',
      },
      {
        text: 'Use a CloudFront signed URL for each file',
        isCorrect: false,
        why: 'It would sign hundreds of addresses for each lesson, and change all of them.',
      },
      {
        text: 'Use CloudFront geographic restrictions',
        isCorrect: false,
        why: 'They decide by country, and not by who paid.',
      },
      {
        text: 'Use a public bucket with names that are hard to guess',
        isCorrect: false,
        why: 'Whoever gets an address could watch and share it.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-choosing-signed-urls-cookies.html',
      quote:
        "You want to provide access to multiple restricted files, for example, all of the files for a video in HLS format or all of the files in the subscribers' area of website.",
    },
  },
  {
    id: 'cheaper-downloads-from-s3',
    domain: 'cost',
    text: 'A company serves the same large files from Amazon S3 to users around the world. Most of its bill is data transfer from Amazon S3 to the internet. The files change once a month.\n\nWhich solution reduces the cost the **MOST**?',
    options: [
      {
        text: 'Serve the files through Amazon CloudFront, with a long time in the cache',
        isCorrect: true,
        why: 'Most downloads are answered at the edge, and the transfer from Amazon S3 to CloudFront is free.',
      },
      {
        text: 'Move the files to S3 Standard-IA',
        isCorrect: false,
        why: 'The storage would cost less, but each download would add a retrieval fee.',
      },
      {
        text: 'Copy the files to a bucket in each Region, with Cross-Region Replication',
        isCorrect: false,
        why: 'It adds storage and replication, and the transfer to the internet is still paid.',
      },
      {
        text: 'Create a gateway endpoint for Amazon S3',
        isCorrect: false,
        why: 'It is for resources in a VPC, and not for users on the internet.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html',
      quote:
        'If the content is already in the edge location with the lowest latency, CloudFront delivers it immediately.',
    },
  },
  {
    id: 'change-header-at-edge',
    domain: 'performing',
    text: 'A site uses Amazon CloudFront and receives millions of requests per second. Each request must have one header added, by a few lines of JavaScript that use no network. The latency must almost not change, at the lowest cost.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'CloudFront Functions',
        isCorrect: true,
        why: 'They are made for light and short code at the edge, with a very large number of requests.',
      },
      {
        text: 'Lambda@Edge',
        isCorrect: false,
        why: 'It can do it, but costs more and is made for longer work or several network calls.',
      },
      {
        text: 'AWS Lambda behind Amazon API Gateway in one Region',
        isCorrect: false,
        why: 'Every request would travel to the Region.',
      },
      {
        text: 'A proxy on Amazon EC2 instances in each Region',
        isCorrect: false,
        why: 'The company would manage servers, and each request would take a longer path.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/edge-functions-choosing.html',
      quote:
        'CloudFront Functions is ideal for lightweight, short-running functions for the following use cases:',
    },
  },
  {
    id: 'block-one-address',
    domain: 'secure',
    text: 'Servers in a public subnet receive attacks from one range of IP addresses, on several TCP ports. The company wants to block this range for the whole subnet, and keep everything else as it is.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Add a deny rule for the range to the network ACL of the subnet, with a lower number than the allow rules',
        isCorrect: true,
        why: 'A network ACL can deny, and the rule with the lowest number that matches is applied.',
      },
      {
        text: 'Add a deny rule for the range to the security group of the servers',
        isCorrect: false,
        why: 'A security group only has allow rules.',
      },
      {
        text: 'Add a deny rule for the range to the network ACL of the subnet, with a higher number than the allow rules',
        isCorrect: false,
        why: 'An allow rule with a lower number would match first.',
      },
      {
        text: 'Remove the route to the internet gateway from the route table',
        isCorrect: false,
        why: 'It blocks the range and everybody else.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html',
      quote: 'Each rule can either allow or deny traffic.',
    },
  },
  {
    id: 'sql-injection-on-site',
    domain: 'secure',
    text: 'A web application behind an Application Load Balancer is attacked with SQL injection and cross-site scripting. The company must block these requests before they reach the servers, without changing the application.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Associate an AWS WAF web ACL with the load balancer, with the AWS managed rules for these attacks',
        isCorrect: true,
        why: 'WAF looks at the content of each HTTP request, and AWS maintains the rules.',
      },
      {
        text: 'Subscribe to AWS Shield Advanced only',
        isCorrect: false,
        why: 'Its focus is floods of traffic. The filter for the content of a request is AWS WAF.',
      },
      {
        text: 'Create a network ACL that denies the addresses of the attackers, and update it from the logs of the load balancer',
        isCorrect: false,
        why: 'The addresses change, and a network ACL does not see the content of a request.',
      },
      {
        text: 'Turn on Amazon GuardDuty',
        isCorrect: false,
        why: 'It detects threats from logs. It does not stop a request on its way.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/waf/latest/developerguide/waf-chapter.html',
      quote:
        'AWS WAF is a web application firewall that lets you monitor the HTTP(S) requests that are forwarded to your protected web application resources.',
    },
  },
  {
    id: 'admin-access-no-open-port',
    domain: 'secure',
    text: 'Administrators need a shell on Amazon EC2 instances in private subnets. The security team does not accept open inbound ports, SSH keys or bastion hosts, and wants to control the access with IAM.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Use AWS Systems Manager Session Manager',
        isCorrect: true,
        why: 'The agent on the instance opens the connection from inside, and IAM policies say who can start a session.',
      },
      {
        text: 'Create a bastion host in a public subnet, with its port 22 open only to the office',
        isCorrect: false,
        why: 'It has an open port, keys, and one more server to manage.',
      },
      {
        text: 'Give each instance a public IP address and a security group for the office',
        isCorrect: false,
        why: 'The instances would be exposed, with port 22 open.',
      },
      {
        text: 'Connect with a VPN, and use SSH with keys',
        isCorrect: false,
        why: 'The network would be private, and the keys and port 22 would remain.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager.html',
      quote:
        'Session Manager provides secure node management without the need to open inbound ports, maintain bastion hosts, or manage SSH keys.',
    },
  },
  {
    id: 'too-many-requests-one-client',
    domain: 'secure',
    text: 'A public API behind an Application Load Balancer becomes slow when a few clients send thousands of requests per minute. The addresses of these clients change every day.\n\nWhich solution limits them with the **LEAST** operational overhead?',
    options: [
      {
        text: 'An AWS WAF web ACL with a rate-based rule by IP address',
        isCorrect: true,
        why: 'It counts the requests of each address, and blocks it while it is over the limit.',
      },
      {
        text: 'A network ACL that denies the addresses, updated each day',
        isCorrect: false,
        why: 'Someone would have to find and change the addresses every day.',
      },
      {
        text: 'A security group that accepts fewer connections',
        isCorrect: false,
        why: 'A security group has no limit by number of requests.',
      },
      {
        text: 'An Auto Scaling group with a higher maximum',
        isCorrect: false,
        why: 'The company would pay to serve the abuse.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-rate-based.html',
      quote:
        'A rate-based rule counts incoming requests and rate limits requests when they are coming at too fast a rate.',
    },
  },
  {
    id: 'database-only-from-web-tier',
    domain: 'secure',
    text: 'Web servers in an Auto Scaling group connect to an Amazon RDS for MySQL database. Only these servers may reach the database. Their addresses change when the group grows.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'In the security group of the database, allow port 3306 from the security group of the web servers',
        isCorrect: true,
        why: 'The rule follows the group, so new servers are accepted and nothing else is.',
      },
      {
        text: 'In the security group of the database, allow port 3306 from the address of each server',
        isCorrect: false,
        why: 'The rules would be wrong each time that the group changes.',
      },
      {
        text: 'In the security group of the database, allow port 3306 from the whole VPC',
        isCorrect: false,
        why: 'It works, and also lets in everything else in the VPC.',
      },
      {
        text: 'In the security group of the web servers, allow inbound port 3306 from the database',
        isCorrect: false,
        why: 'The connection starts at the web servers, so the rule must be on the side of the database.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html',
      quote:
        'When you specify a security group as the source or destination for a rule, the rule affects all instances that are associated with the security groups.',
    },
  },
  {
    id: 'find-personal-data-in-s3',
    domain: 'secure',
    text: 'A company has hundreds of Amazon S3 buckets, filled by many teams. The company must find out which ones have personal data, such as credit card numbers, and keep checking.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Turn on Amazon Macie for the buckets',
        isCorrect: true,
        why: 'It reads the objects and finds sensitive data with machine learning and patterns.',
      },
      {
        text: 'Turn on Amazon GuardDuty',
        isCorrect: false,
        why: 'It looks for threats in the activity of the account, and not for personal data.',
      },
      {
        text: 'Turn on Amazon Inspector',
        isCorrect: false,
        why: 'It looks for vulnerabilities in instances, images and functions.',
      },
      {
        text: 'Write an AWS Lambda function that reads each object and looks for numbers',
        isCorrect: false,
        why: 'The company would write and maintain what Macie already does.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html',
      quote:
        'Amazon Macie is a data security service that discovers sensitive data by using machine learning and pattern matching, provides visibility into data security risks, and enables automated protection against those risks.',
    },
  },
  {
    id: 'strange-api-calls',
    domain: 'secure',
    text: 'A company fears that the access keys of an employee were stolen. It wants to be warned when there are API calls from strange places, or traffic to known malicious addresses, without installing agents.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Turn on Amazon GuardDuty, and send its findings to the team with Amazon EventBridge and Amazon SNS',
        isCorrect: true,
        why: 'It analyzes the logs of the account with threat lists and machine learning.',
      },
      {
        text: 'Turn on Amazon Macie, and send its findings to the team',
        isCorrect: false,
        why: 'It finds sensitive data in Amazon S3.',
      },
      {
        text: 'Turn on AWS Config, and create a rule for access keys',
        isCorrect: false,
        why: 'It says how the resources are configured, and not whether someone behaves in a strange way.',
      },
      {
        text: 'Turn on AWS CloudTrail, send its events to an Amazon S3 bucket, and have the team read them each week',
        isCorrect: false,
        why: 'It records the calls, but the team would have to find the strange ones, and late.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html',
      quote:
        'GuardDuty uses threat intelligence feeds, such as lists of malicious IP addresses and domains, file hashes, and machine learning (ML) models to identify suspicious and potentially malicious activity in your AWS environment.',
    },
  },
  {
    id: 'old-packages-on-servers',
    domain: 'secure',
    text: 'A company runs Amazon EC2 instances and container images in Amazon ECR. The security team must know all the time which ones have software with known vulnerabilities, also when a new vulnerability is published.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Turn on Amazon Inspector',
        isCorrect: true,
        why: 'It finds the instances and images, and scans them again when something changes or a new vulnerability appears.',
      },
      {
        text: 'Turn on Amazon GuardDuty',
        isCorrect: false,
        why: 'It detects suspicious activity, and not old packages.',
      },
      {
        text: 'Create an AWS Config rule for the instance type',
        isCorrect: false,
        why: 'It checks configuration. It does not know which packages have vulnerabilities.',
      },
      {
        text: 'Create new instances every month',
        isCorrect: false,
        why: 'Between two months nobody would know, and the images would keep the same packages.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/inspector/latest/user/what-is-inspector.html',
      quote:
        'Amazon Inspector is a vulnerability management service that automatically discovers workloads and continually scans them for software vulnerabilities and unintended network exposure.',
    },
  },
  {
    id: 'who-deleted-the-bucket',
    domain: 'secure',
    text: 'An Amazon S3 bucket was deleted last night. The company must find out which user did it, at what time, and from which IP address.\n\nWhich service has the answer?',
    options: [
      {
        text: 'AWS CloudTrail',
        isCorrect: true,
        why: 'It records each action with who did it, when, and from where.',
      },
      {
        text: 'AWS Config',
        isCorrect: false,
        why: 'It shows how the bucket was configured before, and is not the record of who called the API.',
      },
      {
        text: 'Amazon CloudWatch metrics',
        isCorrect: false,
        why: 'They show numbers over time, such as the size of the bucket.',
      },
      {
        text: 'VPC Flow Logs',
        isCorrect: false,
        why: 'They record connections of the network interfaces in a VPC, and not API calls.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html',
      quote:
        'You can identify who or what took which action, what resources were acted upon, when the event occurred, and other details to help you analyze and respond to activity in your AWS account.',
    },
  },
  {
    id: 'rule-for-public-buckets',
    domain: 'secure',
    text: 'The security team must see at any moment which Amazon S3 buckets do not have encryption with AWS KMS or are public, how each one was configured in the past, and be warned when one stops following the rules.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Turn on AWS Config, with managed rules for encryption and public access',
        isCorrect: true,
        why: 'It records the history of the configuration, and evaluates each bucket against the rules.',
      },
      {
        text: 'Turn on AWS CloudTrail, and search its events for changes in the buckets',
        isCorrect: false,
        why: 'It records calls. The team would have to work out the state of each bucket from them.',
      },
      {
        text: 'Turn on Amazon Inspector',
        isCorrect: false,
        why: 'It scans instances, images and functions, and not the configuration of buckets.',
      },
      {
        text: 'Run a script each night that lists the buckets',
        isCorrect: false,
        why: 'It gives one picture per day, with no history, and has to be maintained.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/config/latest/developerguide/evaluate-config.html',
      quote:
        'AWS Config provides customizable, predefined rules called managed rules to help you get started.',
    },
  },
  {
    id: 'audit-and-control-s3-key',
    domain: 'secure',
    text: 'A company keeps contracts in Amazon S3. The security team must choose who can use the encryption key, turn it off at any moment, and see each use of it in the logs.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Server-side encryption with a customer managed key in AWS KMS (SSE-KMS)',
        isCorrect: true,
        why: 'The team controls the key policy and the state of the key, and AWS CloudTrail records its use.',
      },
      {
        text: 'Server-side encryption with Amazon S3 managed keys (SSE-S3)',
        isCorrect: false,
        why: 'It encrypts, but the company does not control or audit the key.',
      },
      {
        text: 'Server-side encryption with keys that the customer provides (SSE-C)',
        isCorrect: false,
        why: 'The company would have to keep the keys and send one with each request.',
      },
      {
        text: 'Encryption in the application, with a key saved in the code',
        isCorrect: false,
        why: 'The key would be exposed, and no log would show its use.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingKMSEncryption.html',
      quote:
        'To download an object encrypted with an AWS KMS key, you need kms:Decrypt permissions for the key.',
    },
  },
  {
    id: 'database-password-rotation',
    domain: 'secure',
    text: 'An application has the password of its Amazon RDS database in a configuration file. The password must leave the file, and change every 30 days with no interruption.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Store the password in AWS Secrets Manager with automatic rotation, and read it when the application connects',
        isCorrect: true,
        why: 'The service changes the password in the secret and in the database.',
      },
      {
        text: 'Store the password in Parameter Store as a SecureString, read it from the application, and change it by hand every month',
        isCorrect: false,
        why: 'It leaves the file, but someone would have to change it every 30 days in two places.',
      },
      {
        text: 'Encrypt the configuration file with AWS KMS',
        isCorrect: false,
        why: 'The password would still be in the file, and would not change.',
      },
      {
        text: 'Store the file in a private Amazon S3 bucket',
        isCorrect: false,
        why: 'It changes where the password is, and does not rotate it.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html',
      quote:
        'With Secrets Manager, you can configure an automatic rotation schedule for your secrets.',
    },
  },
  {
    id: 'encrypt-existing-database',
    domain: 'secure',
    text: 'A company has an Amazon RDS for PostgreSQL DB instance that was created without encryption. A new policy says that all the data must be encrypted at rest.\n\nWhat should a solutions architect do?',
    options: [
      {
        text: 'Copy a snapshot of the DB instance with a KMS key, and restore a new DB instance from the copy',
        isCorrect: true,
        why: 'The encryption is chosen when the instance is created, so the data goes to a new and encrypted one.',
      },
      {
        text: 'Modify the DB instance, and turn on the encryption',
        isCorrect: false,
        why: 'The encryption of a DB instance that exists cannot be turned on by a change.',
      },
      {
        text: 'Turn on Multi-AZ, encrypt only the standby with a KMS key, and make a failover to it',
        isCorrect: false,
        why: 'The standby has the same encryption as the primary.',
      },
      {
        text: 'Require TLS for the connections to the database',
        isCorrect: false,
        why: 'It protects the data in transit, and not at rest.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Overview.Encryption.html',
      quote:
        'To use a different KMS key, or to encrypt an unencrypted DB instance, create a new DB instance with the KMS key that you want.',
    },
  },
  {
    id: 'certificate-renews-alone',
    domain: 'secure',
    text: 'A site behind an Application Load Balancer was down because its TLS certificate expired. The domain is in Amazon Route 53. The company wants that this never needs manual work again.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Request a public certificate in AWS Certificate Manager with DNS validation, and use it in the load balancer',
        isCorrect: true,
        why: 'ACM renews it by itself while the validation record exists and the certificate is in use.',
      },
      {
        text: 'Import a certificate of another company into AWS Certificate Manager',
        isCorrect: false,
        why: 'ACM does not renew certificates that were imported.',
      },
      {
        text: 'Request a public certificate in AWS Certificate Manager with email validation, and use it in the load balancer',
        isCorrect: false,
        why: 'Someone has to approve an email for each renewal.',
      },
      {
        text: 'Save the certificate in AWS Secrets Manager',
        isCorrect: false,
        why: 'It would be stored safely, and would expire on the same day.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/acm/latest/userguide/managed-renewal.html',
      quote:
        'This means that ACM will either renew your certificates automatically (if you are using DNS validation), or it will send you email notices when expiration is approaching.',
    },
  },
  {
    id: 'same-key-two-regions',
    domain: 'secure',
    text: 'An application encrypts data in one Region, and the data is copied to another. The application in the second Region must decrypt it, also when the first Region is not available, and without encrypting it again.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Use an AWS KMS multi-Region key, with a replica in the second Region',
        isCorrect: true,
        why: 'Both keys have the same material, so what one encrypts the other decrypts, with no call to the first Region.',
      },
      {
        text: 'Use a customer managed key, and call AWS KMS in the first Region',
        isCorrect: false,
        why: 'It would not work when the first Region is not available.',
      },
      {
        text: 'Create a different key with the same alias in the second Region',
        isCorrect: false,
        why: 'The alias is only a name. The key would have other material.',
      },
      {
        text: 'Turn on automatic rotation for the key',
        isCorrect: false,
        why: 'It changes the material over time, and does not take the key to another Region.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/kms/latest/developerguide/multi-region-keys-overview.html',
      quote:
        'Each set of related multi-Region keys has the same key material and key ID , so you can encrypt data in one AWS Region and decrypt it in a different AWS Region without re-encrypting or making a cross-Region call to AWS KMS.',
    },
  },
  {
    id: 'many-vpcs-and-office',
    domain: 'secure',
    text: 'A company has 40 VPCs in several accounts, and a data center. All of them must talk to each other over private addresses, and new VPCs are added every month.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Connect the VPCs and the data center to an AWS Transit Gateway',
        isCorrect: true,
        why: 'Each network has one connection to the center, and a new VPC is only one more attachment.',
      },
      {
        text: 'Create a VPC peering connection between each pair of VPCs',
        isCorrect: false,
        why: 'It would take 780 connections, and peering does not carry the traffic to the data center.',
      },
      {
        text: 'Create a VPN from the data center to each VPC',
        isCorrect: false,
        why: 'The VPCs would still not talk to each other, and there would be 40 VPNs to manage.',
      },
      {
        text: 'Create an AWS PrivateLink endpoint for each VPC',
        isCorrect: false,
        why: 'It offers one service, and does not connect whole networks.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/tgw/what-is-transit-gateway.html',
      quote:
        'AWS Transit Gateway is a network transit hub used to interconnect virtual private clouds (VPCs) and on-premises networks.',
    },
  },
  {
    id: 'office-connection-this-week',
    domain: 'secure',
    text: 'A company must connect its office to a VPC this week. The traffic must be encrypted. It is small, and may change in speed. The cost must be low.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'An AWS Site-to-Site VPN connection',
        isCorrect: true,
        why: 'It uses the internet that the office already has, is encrypted, and is ready in a short time.',
      },
      {
        text: 'An AWS Direct Connect connection',
        isCorrect: false,
        why: 'It takes weeks to install, costs more, and is not encrypted by default.',
      },
      {
        text: 'An AWS Transit Gateway alone',
        isCorrect: false,
        why: 'It connects networks in AWS. The office would still need a VPN or Direct Connect to reach it.',
      },
      {
        text: 'VPC peering with the office',
        isCorrect: false,
        why: 'Peering is only between VPCs.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/vpn/latest/s2svpn/VPC_VPN.html',
      quote:
        'VPN tunnel : An encrypted link where data can pass from the customer network to or from AWS.',
    },
  },
  {
    id: 'steady-private-bandwidth',
    domain: 'performing',
    text: 'A company copies 20 TB from its data center to AWS every day. Over the VPN, the speed changes a lot and the copy sometimes does not finish. The traffic should not use the public internet, and the solution is for the next years.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'An AWS Direct Connect connection',
        isCorrect: true,
        why: 'It is a private cable, with steady bandwidth and a lower price for each GB that leaves AWS.',
      },
      {
        text: 'A second Site-to-Site VPN connection',
        isCorrect: false,
        why: 'It would also use the internet, with the same changes in speed.',
      },
      {
        text: 'S3 Transfer Acceleration',
        isCorrect: false,
        why: 'It enters the AWS network at the edge, and still uses the public internet to get there.',
      },
      {
        text: 'A NAT gateway in the VPC',
        isCorrect: false,
        why: 'It lets private subnets start connections to the outside. It does not connect a data center.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/directconnect/latest/UserGuide/Welcome.html',
      quote:
        'With this connection, you can create virtual interfaces directly to public AWS services (for example, to Amazon S3) or to Amazon VPC, bypassing internet service providers in your network path.',
    },
  },
  {
    id: 'one-service-many-customers',
    domain: 'secure',
    text: 'A company offers an API to hundreds of customers who have their own VPCs in AWS. Many of them use the same address ranges. The traffic must stay private, and the customers must reach only the API.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Put the API behind a Network Load Balancer, and offer it as an endpoint service with AWS PrivateLink',
        isCorrect: true,
        why: 'Each customer creates an endpoint in their VPC, reaches only the service, and the ranges do not matter.',
      },
      {
        text: 'Create a VPC peering connection with each customer',
        isCorrect: false,
        why: 'Ranges that overlap cannot be peered, and the networks would be connected to each other.',
      },
      {
        text: 'Connect the VPC of each customer to one AWS Transit Gateway, and share the gateway with their accounts',
        isCorrect: false,
        why: 'Ranges that overlap would conflict, and each customer would be close to the network of the others.',
      },
      {
        text: 'Publish the API on the internet, with a security group for each customer',
        isCorrect: false,
        why: 'The traffic would not stay private.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/privatelink-share-your-services.html',
      quote:
        'You can host your own AWS PrivateLink powered service, known as an endpoint service , and share it with other AWS customers.',
    },
  },
  {
    id: 'two-vpcs-lowest-cost',
    domain: 'cost',
    text: 'A company has two VPCs in the same Region, with address ranges that do not overlap. An application in one must read a database in the other over private addresses. There are no plans for more VPCs.\n\nWhich solution meets the requirements at the **LOWEST** cost?',
    options: [
      {
        text: 'A VPC peering connection, with routes in both VPCs',
        isCorrect: true,
        why: 'There is no charge for the connection itself, and no gateway or appliance in the way.',
      },
      {
        text: 'An AWS Transit Gateway with two attachments',
        isCorrect: false,
        why: 'It works, and charges by the hour for each attachment and for each GB.',
      },
      {
        text: 'A Site-to-Site VPN between the VPCs',
        isCorrect: false,
        why: 'It adds an hourly charge and a limit of bandwidth.',
      },
      {
        text: 'A NAT gateway in each VPC, and a public address for the database',
        isCorrect: false,
        why: 'The database would be exposed, and the traffic would not use private addresses.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/peering/what-is-vpc-peering.html',
      quote:
        'A VPC peering connection is a networking connection between two VPCs that enables you to route traffic between them using private IPv4 addresses or IPv6 addresses.',
    },
  },
  {
    id: 'many-readers-same-stream',
    domain: 'performing',
    text: 'A site sends thousands of clicks per second. Three applications must read all the clicks, in the order of each user, within a second. An application that failed must be able to read the last two days again.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Amazon Kinesis Data Streams, with the user as the partition key and a longer retention period',
        isCorrect: true,
        why: 'Each application reads the stream on its own, in order inside each shard, and can go back in time.',
      },
      {
        text: 'An Amazon SQS standard queue that the three applications read, with a retention period of four days',
        isCorrect: false,
        why: 'A message is deleted after one application finishes it, and the order is not kept.',
      },
      {
        text: 'Amazon Data Firehose that delivers to Amazon S3',
        isCorrect: false,
        why: 'It collects the data for some time before the delivery, and is not read by applications in a second.',
      },
      {
        text: 'An Amazon SNS topic with the three applications as subscribers',
        isCorrect: false,
        why: 'Everyone gets the message, but nobody can go back and read two days again.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/streams/latest/dev/introduction.html',
      quote:
        'Records are available to consumers within a second of being written, so you can process them in real time.',
    },
  },
  {
    id: 'query-files-with-sql',
    domain: 'performing',
    text: 'A company keeps application logs as files in Amazon S3. Analysts run SQL queries on them a few times a month, and the questions change every time. The company does not want servers.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Query the files with Amazon Athena',
        isCorrect: true,
        why: 'It reads the files where they are, has no servers, and charges for each query.',
      },
      {
        text: 'Load the files into a provisioned Amazon Redshift cluster',
        isCorrect: false,
        why: 'The company would load the data and pay for a cluster that is almost always idle.',
      },
      {
        text: 'Load the files into an Amazon RDS database',
        isCorrect: false,
        why: 'It needs a load process and an instance that is always on.',
      },
      {
        text: 'Create an Amazon EMR cluster with Spark',
        isCorrect: false,
        why: 'It can query the files, and the company would manage a cluster.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/athena/latest/ug/what-is.html',
      quote:
        'Athena SQL and Apache Spark on Amazon Athena are serverless, so there is no infrastructure to set up or manage, and you pay only for the queries you run.',
    },
  },
  {
    id: 'stream-to-s3-no-code',
    domain: 'performing',
    text: 'Thousands of devices send small JSON records. The company wants them in Amazon S3 within some minutes, in larger files, with a small change in each record. Nobody else reads the records.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Amazon Data Firehose, with an AWS Lambda function for the change and Amazon S3 as the destination',
        isCorrect: true,
        why: 'It scales by itself, joins the records in files, and delivers them.',
      },
      {
        text: 'Amazon Kinesis Data Streams, with an application on Amazon EC2 that writes to Amazon S3',
        isCorrect: false,
        why: 'The company would write and run the application that Firehose replaces.',
      },
      {
        text: 'Each device writes its records directly to Amazon S3',
        isCorrect: false,
        why: 'It would make millions of tiny files, with a cost for each request.',
      },
      {
        text: 'An Amazon MSK cluster, with a consumer that writes to Amazon S3',
        isCorrect: false,
        why: 'It is more to manage, and nobody asked for Kafka.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/firehose/latest/dev/what-is-this-service.html',
      quote:
        "With Amazon Data Firehose, you don't need to write applications or manage resources.",
    },
  },
  {
    id: 'cheaper-athena-queries',
    domain: 'cost',
    text: 'A company queries years of CSV files in Amazon S3 with Amazon Athena. Most queries ask for three columns of one day. The cost is high, because each query reads all the files.\n\nWhich combination of actions reduces the cost the **MOST**? (Select **TWO**.)',
    options: [
      {
        text: 'Convert the files to Apache Parquet with AWS Glue',
        isCorrect: true,
        why: 'The format is columnar, so a query reads only the three columns, and they are compressed.',
      },
      {
        text: 'Partition the data by day',
        isCorrect: true,
        why: 'A query for one day reads only the files of that day.',
      },
      {
        text: 'Move the files to S3 Glacier Flexible Retrieval',
        isCorrect: false,
        why: 'Athena could not read them without a restore.',
      },
      {
        text: 'Split the CSV files into much smaller files',
        isCorrect: false,
        why: 'The same data would be read, with more requests.',
      },
      {
        text: 'Turn on S3 Transfer Acceleration',
        isCorrect: false,
        why: 'It makes long uploads faster, and does not change what a query reads.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/athena/latest/ug/partitions.html',
      quote:
        'By partitioning your data, you can restrict the amount of data scanned by each query, thus improving performance and reducing cost.',
    },
  },
  {
    id: 'columns-hidden-by-team',
    domain: 'secure',
    text: 'A company has a data lake in Amazon S3, cataloged in AWS Glue and queried with Amazon Athena. The marketing team may query the table of customers, but must not see the columns with the document number and the salary.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Give the team permission in AWS Lake Formation for the table without these columns',
        isCorrect: true,
        why: 'It controls the access by column and row, in one place, for Athena and other services.',
      },
      {
        text: 'Write a bucket policy that denies the columns',
        isCorrect: false,
        why: 'A bucket policy controls objects. It does not see the columns inside a file.',
      },
      {
        text: 'Create a copy of the files without the two columns, and give the team access to this copy',
        isCorrect: false,
        why: 'There would be two sets of data to maintain, and to keep the same.',
      },
      {
        text: 'Encrypt the two columns with a key that the team does not have',
        isCorrect: false,
        why: 'The company would have to change the files and every query.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/lake-formation/latest/dg/what-is-lake-formation.html',
      quote:
        'Lake Formation permissions are enforced using granular controls at the column, row, and cell-levels across AWS analytics and machine learning services, including Amazon Athena, AWS Quick, Amazon Redshift Spectrum, Amazon EMR, and AWS Glue.',
    },
  },
  {
    id: 'warn-before-overspend',
    domain: 'cost',
    text: 'A company has a limit of 5,000 dollars a month in its AWS account. The finance team must get an email when the month is **expected** to pass the limit, before it happens.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Create a cost budget in AWS Budgets, with an alert on the forecasted cost',
        isCorrect: true,
        why: 'It compares the forecast of the month with the limit, and sends the email.',
      },
      {
        text: 'Create a cost budget in AWS Budgets, with an alert on 100% of the actual cost',
        isCorrect: false,
        why: 'The email would arrive when the money is already spent.',
      },
      {
        text: 'Look at AWS Cost Explorer every Friday',
        isCorrect: false,
        why: 'It shows the forecast, but someone has to look at it.',
      },
      {
        text: 'Send the Cost and Usage Report to an Amazon S3 bucket, and calculate the forecast with a function',
        isCorrect: false,
        why: 'The company would build what AWS Budgets already does.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html',
      quote:
        'You can choose to be alerted for both actual (after accruing) and forecasted (before accruing) spends.',
    },
  },
  {
    id: 'cost-by-project',
    domain: 'cost',
    text: 'Several projects share one AWS account. All the resources already have a tag called `project`. The finance team opens AWS Cost Explorer, and cannot group the cost by this tag.\n\nWhat should a solutions architect do?',
    options: [
      {
        text: 'Activate `project` as a cost allocation tag in the billing console',
        isCorrect: true,
        why: 'A tag that you create only appears in the cost tools after it is activated.',
      },
      {
        text: 'Create the tags again with another name',
        isCorrect: false,
        why: 'A new tag would also have to be activated.',
      },
      {
        text: 'Create an AWS Config rule that requires the tag',
        isCorrect: false,
        why: 'It finds resources with no tag, and these already have it.',
      },
      {
        text: 'Create a resource group for each project in AWS Resource Groups',
        isCorrect: false,
        why: 'It joins resources in the console, and does not change the cost tools.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html',
      quote:
        'You must activate both types of tags separately before they can appear in Cost Explorer or on a cost allocation report.',
    },
  },
  {
    id: 'servers-too-large',
    domain: 'cost',
    text: 'A company has hundreds of Amazon EC2 instances. It believes that many are larger than they need to be, and wants a recommendation for each one, based on its real use.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'Use AWS Compute Optimizer',
        isCorrect: true,
        why: 'It analyzes the configuration and the use of each instance, and recommends the size.',
      },
      {
        text: 'Use AWS Budgets with a limit for each instance',
        isCorrect: false,
        why: 'It warns about cost, and does not say which size is right.',
      },
      {
        text: 'Use Amazon CloudWatch, and look at the graphs of each instance',
        isCorrect: false,
        why: 'The data is there, but the team would analyze hundreds of instances.',
      },
      {
        text: 'Buy a Compute Savings Plan for all the instances',
        isCorrect: false,
        why: 'The company would pay less for each hour, and still for the wrong size.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/compute-optimizer/latest/ug/what-is-compute-optimizer.html',
      quote:
        'With AWS Compute Optimizer, you can analyze the configuration and utilization metrics of your AWS resources to get rightsizing recommendations and find idle resources.',
    },
  },
  {
    id: 'one-bill-many-accounts',
    domain: 'cost',
    text: 'A company has 15 separate AWS accounts, each one with its own bill. Some have Reserved Instances that are not fully used. The company wants one bill, and to use the discounts in all the accounts.\n\nWhich solution meets the requirements at the **LOWEST** cost?',
    options: [
      {
        text: 'Join the accounts in an organization in AWS Organizations, with consolidated billing',
        isCorrect: true,
        why: 'There is one payment, the use of all the accounts is added for volume prices, and the discounts are shared, at no charge.',
      },
      {
        text: 'Move all the resources to one account, and close the other accounts at the end of the month',
        isCorrect: false,
        why: 'It would give one bill, with a large migration, and without the separation between accounts.',
      },
      {
        text: 'Create an AWS Budgets report for each account',
        isCorrect: false,
        why: 'It informs, and does not join bills or share discounts.',
      },
      {
        text: 'Share the Reserved Instances with IAM roles',
        isCorrect: false,
        why: 'A role gives access to resources. It does not share a discount.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/consolidated-billing.html',
      quote:
        'This shares the volume pricing discounts, Reserved Instance discounts, and Savings Plans.',
    },
  },
  {
    id: 'most-detailed-report',
    domain: 'cost',
    text: 'The finance team of a company wants the cost of each resource, hour by hour, and wants to query it with SQL together with its own data.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Deliver AWS Cost and Usage Reports to Amazon S3, and query them with Amazon Athena',
        isCorrect: true,
        why: 'They have the most detailed data, and Athena reads them with SQL.',
      },
      {
        text: 'Export the graphs of AWS Cost Explorer each day, and load them into a database for the queries',
        isCorrect: false,
        why: 'They are made to explore, and do not have every line.',
      },
      {
        text: 'Use the alerts of AWS Budgets',
        isCorrect: false,
        why: 'They say that a limit was passed, and not what each resource cost.',
      },
      {
        text: 'Use AWS Pricing Calculator',
        isCorrect: false,
        why: 'It estimates the cost of something that does not exist yet.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/cur/latest/userguide/what-is-cur.html',
      quote:
        'AWS Cost and Usage Reports (AWS CUR) contains the most comprehensive set of cost and usage data available.',
    },
  },
  {
    id: 'oracle-to-aurora-no-stop',
    domain: 'performing',
    text: 'A company moves an Oracle database of 2 TB from its data center to Amazon Aurora PostgreSQL. The application can stop for only a few minutes.\n\nWhich combination of steps meets the requirements? (Select **TWO**.)',
    options: [
      {
        text: 'Convert the schema with DMS Schema Conversion',
        isCorrect: true,
        why: 'Oracle and PostgreSQL are different engines, so the tables and the code must be converted first.',
      },
      {
        text: 'Run an AWS DMS task with a full load and change data capture',
        isCorrect: true,
        why: 'It copies the data and keeps applying the changes until the switch.',
      },
      {
        text: 'Run an AWS DMS task with a full load only',
        isCorrect: false,
        why: 'What changes during the copy would be lost, unless the application stopped.',
      },
      {
        text: 'Restore an Oracle backup into Aurora PostgreSQL',
        isCorrect: false,
        why: 'One engine cannot restore the backup of the other.',
      },
      {
        text: 'Copy the files of the database with AWS DataSync',
        isCorrect: false,
        why: 'The files of Oracle do not open in PostgreSQL.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Tasks.Creating.html',
      quote:
        'This process is the Migrate existing data and replicate ongoing changes option in the console and is called full-load-and-cdc in the API.',
    },
  },
  {
    id: 'files-over-the-network',
    domain: 'performing',
    text: 'A company has 30 TB of files in an NFS share in its data center, and a connection of 1 Gbps to AWS. The files must go to Amazon EFS, with their permissions, and be verified. After that, what is new must be copied every night until the switch.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'AWS DataSync, with an agent in the data center and a scheduled task',
        isCorrect: true,
        why: 'It copies in parallel, verifies, keeps the permissions, and sends only what changed.',
      },
      {
        text: 'A script with rsync on an Amazon EC2 instance that mounts both file systems',
        isCorrect: false,
        why: 'The company would write and watch the script.',
      },
      {
        text: 'AWS Database Migration Service',
        isCorrect: false,
        why: 'It moves databases, and not files.',
      },
      {
        text: 'AWS Transfer Family',
        isCorrect: false,
        why: 'It receives files that others send by SFTP or FTPS. It does not copy a share by itself.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/datasync/latest/userguide/what-is-datasync.html',
      quote:
        'Migrate data – Transfer active datasets rapidly over the network into AWS storage services.',
    },
  },
  {
    id: 'servers-as-they-are',
    domain: 'resilient',
    text: 'A company must leave its data center in three months. It has 80 physical and virtual servers with old applications, which cannot be changed in this time. Each one can stop only for some minutes.\n\nWhich solution meets the requirements?',
    options: [
      {
        text: 'Use AWS Application Migration Service (MGN) to copy the servers all the time, and switch to Amazon EC2 instances',
        isCorrect: true,
        why: 'It copies the disks while the servers work, and converts them to run on AWS.',
      },
      {
        text: 'Rewrite the applications as AWS Lambda functions',
        isCorrect: false,
        why: 'It is a large change, and does not fit in three months.',
      },
      {
        text: 'Create new Amazon EC2 instances from Amazon Machine Images of AWS, install each application by hand, and copy the data',
        isCorrect: false,
        why: 'It takes a lot of work for 80 servers, with a longer stop.',
      },
      {
        text: 'Use AWS DataSync to copy the disks of the servers',
        isCorrect: false,
        why: 'It copies files. It does not make an instance that starts.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/mgn/latest/ug/what-is-application-migration-service.html',
      quote:
        'MGN performs continuous block-level replication of your source servers and converts them for launch on AWS, allowing you to migrate large numbers of servers without compatibility issues or performance disruption.',
    },
  },
  {
    id: 'partners-send-by-sftp',
    domain: 'cost',
    text: 'Hundreds of partners send files every day by SFTP to a server of the company. The company wants the files in Amazon S3 and no server to manage. The partners cannot change their programs.\n\nWhich solution meets the requirements with the **LEAST** operational overhead?',
    options: [
      {
        text: 'AWS Transfer Family with an SFTP endpoint, and the bucket as the storage',
        isCorrect: true,
        why: 'The partners keep using SFTP, and the files become objects.',
      },
      {
        text: 'An SFTP server on an Amazon EC2 instance, with a script that copies the files to Amazon S3',
        isCorrect: false,
        why: 'The company would still manage a server and a script.',
      },
      {
        text: 'Presigned URLs of Amazon S3 for each partner',
        isCorrect: false,
        why: 'The partners would have to change to HTTPS.',
      },
      {
        text: 'AWS DataSync with an agent at each partner',
        isCorrect: false,
        why: 'It would install and manage something in hundreds of companies.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/transfer/latest/userguide/what-is-aws-transfer-family.html',
      quote:
        'AWS Transfer Family offers fully managed support for the transfer of files over SFTP, AS2, FTPS, FTP, and web browser-based transfers directly into and out of AWS storage services.',
    },
  },
  {
    id: 'days-to-move-the-data',
    domain: 'cost',
    text: 'A company must copy 10 TB of files from its data center to Amazon S3 in one week. Its internet connection is 1 Gbps, and can be used almost completely at night and on the weekend.\n\nWhich solution meets the requirements at the **LOWEST** cost?',
    options: [
      {
        text: 'Copy the files over the internet connection with AWS DataSync, at the hours that are free',
        isCorrect: true,
        why: 'At 1 Gbps, 10 TB takes about one day, so the connection that exists is enough.',
      },
      {
        text: 'Order an AWS Direct Connect connection',
        isCorrect: false,
        why: 'It takes weeks to be ready, and adds a monthly cost.',
      },
      {
        text: 'Order a storage device, and send it by truck',
        isCorrect: false,
        why: 'The time to receive and return it would be longer than the copy over the network.',
      },
      {
        text: 'Create an Amazon EC2 instance for each folder, and copy the files by hand over the internet connection',
        isCorrect: false,
        why: 'It adds servers and work, and uses the same connection.',
      },
    ],
    source: {
      url: 'https://docs.aws.amazon.com/datasync/latest/userguide/what-is-datasync.html',
      quote:
        'DataSync automates both the management of data-transfer processes and the infrastructure required for high performance and secure data transfers.',
    },
  },
];
