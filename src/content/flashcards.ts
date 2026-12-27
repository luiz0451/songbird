import type {Flashcard} from './content.ts';

/** A new card is one more item here. */
export const FLASHCARDS: readonly Flashcard[] = [
  {
    id: 'sqs-max-receive-count',
    domain: 'resilient',
    front: 'In Amazon SQS, what does **maxReceiveCount** decide?',
    back: 'How many times a message can be received from the source queue before it goes to the dead-letter queue.',
    source: {
      url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html',
      quote:
        'The maxReceiveCount is the number of times a consumer can receive a message from a source queue before it is moved to a dead-letter queue.',
    },
  },
  {
    id: 'gateway-endpoint-services',
    domain: 'secure',
    front: 'Which AWS services have a **gateway endpoint**?',
    back: 'Amazon S3 and Amazon DynamoDB. The other services with a VPC endpoint use an interface endpoint.',
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html',
      quote:
        'Gateway VPC endpoints provide reliable connectivity to Amazon S3 and DynamoDB without requiring an internet gateway or a NAT device for your VPC.',
    },
  },
  {
    id: 'nat-gateway-charges',
    domain: 'cost',
    front: 'What does a **NAT gateway** charge for?',
    back: 'Each hour it is available, and each gigabyte it processes.',
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html',
      quote:
        'When you provision a NAT gateway, you are charged for each hour that your NAT gateway is available and each gigabyte of data that it processes.',
    },
  },
  {
    id: 'gateway-endpoint-on-premises',
    domain: 'performing',
    front:
      'Can a data center on Direct Connect use the **gateway endpoint** for S3 in your VPC?',
    back: 'No. It needs an interface endpoint, which has private addresses in the VPC.',
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-s3.html',
      quote:
        'However, gateway endpoints do not allow access from on-premises networks, from peered VPCs in other AWS Regions, or through a transit gateway.',
    },
  },
  {
    id: 'gateway-endpoint-route-tables',
    domain: 'cost',
    front:
      'The VPC has a gateway endpoint for S3, but one subnet still uses the NAT gateway for it. What do you look at first?',
    back: 'Whether the **route table** of that subnet is associated with the endpoint.',
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html',
      quote:
        "Instances in subnets that aren't associated with these route tables use the public service endpoint, not the gateway endpoint.",
    },
  },
  {
    id: 'external-id-purpose',
    domain: 'secure',
    front: 'When does a role need an **external ID**?',
    back: 'When a third party assumes it from an account that it also uses for other customers. It prevents the confused deputy problem.',
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html',
      quote:
        'The primary function of the external ID is to address and prevent The confused deputy problem.',
    },
  },
  {
    id: 'external-id-not-secret',
    domain: 'secure',
    front: 'Is an **external ID** a password?',
    back: 'No. Anyone who can view the role can see it. The trust policy must still name the account of the third party.',
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html',
      quote: 'AWS does not treat the external ID as a secret.',
    },
  },
  {
    id: 'cross-account-two-policies',
    domain: 'secure',
    front:
      'A role in account A calls a resource in account B. Which **two policies** must allow it?',
    back: 'The identity-based policy of the role in A, and the resource-based policy in B. For a role in B, that second one is its trust policy.',
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html',
      quote:
        'The request is allowed only if both evaluations return a decision of Allow.',
    },
  },
  {
    id: 'assumed-role-permissions',
    domain: 'secure',
    front:
      'What happens to your permissions while you use an **assumed role**?',
    back: 'You give them up, and have only those of the role. With a resource-based policy you keep your own.',
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies-cross-account-resource-access.html',
      quote:
        'they give up their original permissions and take on the permissions assigned to the role they’ve assumed.',
    },
  },
  {
    id: 'scp-gives-no-permission',
    domain: 'secure',
    front:
      'An **SCP** allows `s3:*`. Can the users of the account now use Amazon S3?',
    back: 'Only if a policy in the account also allows it. An SCP is a limit and gives nothing.',
    source: {
      url: 'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html',
      quote:
        'SCPs do not grant permissions to the IAM users and IAM roles in your organization.',
    },
  },
  {
    id: 'scp-management-account',
    domain: 'secure',
    front: 'Which account of the organization is **not** limited by an SCP?',
    back: 'The management account. That is one reason to run no workload there.',
    source: {
      url: 'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html',
      quote: "SCPs don't affect users or roles in the management account.",
    },
  },
  {
    id: 'boundary-or-scp',
    domain: 'secure',
    front:
      'What does a **permissions boundary** limit, and what does an SCP limit?',
    back: 'A boundary limits one user or role. An SCP limits every user and role of the accounts it is attached to.',
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html',
      quote:
        'A permissions boundary is an advanced feature for using a managed policy to set the maximum permissions that an identity-based policy can grant to an IAM entity.',
    },
  },
  {
    id: 'control-tower-use',
    domain: 'secure',
    front:
      'Many new accounts must start with logging, single sign-on and guardrails. Which **service**?',
    back: 'AWS Control Tower. It sets up AWS Organizations, IAM Identity Center and the controls together.',
    source: {
      url: 'https://docs.aws.amazon.com/controltower/latest/userguide/what-is-control-tower.html',
      quote:
        'AWS Control Tower offers a straightforward way to set up and govern an AWS multi-account environment, following prescriptive best practices.',
    },
  },
  {
    id: 'cognito-user-or-identity-pool',
    domain: 'secure',
    front:
      'In Amazon Cognito, what is the difference between a **user pool** and an **identity pool**?',
    back: 'A user pool signs people in to an application. An identity pool gives them temporary AWS credentials.',
    source: {
      url: 'https://docs.aws.amazon.com/cognito/latest/developerguide/what-is-amazon-cognito.html',
      quote:
        'User pools are a user directory with both self-service and administrator-driven user creation, management, and authentication.',
    },
  },
  {
    id: 'sts-temporary',
    domain: 'secure',
    front: 'What makes the credentials of **AWS STS** safer than access keys?',
    back: 'They expire. After that AWS does not accept them, and there is nothing to rotate or delete.',
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp.html',
      quote:
        'After the credentials expire, AWS no longer recognizes them or allows any kind of access from API requests made with them.',
    },
  },
  {
    id: 'root-user-tasks',
    domain: 'secure',
    front: 'Should the **root user** have access keys?',
    back: 'No. Delete them, turn on MFA, and use the root user only for what nothing else can do.',
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html',
      quote:
        'We strongly recommend that you do not create access keys for your root user because the root user has full access to all AWS services and resources in the account, including billing information.',
    },
  },
  {
    id: 'oidc-subject-condition',
    domain: 'secure',
    front:
      'A role trusts the OIDC provider of GitHub. What must the **trust policy** also check?',
    back: 'The subject of the token (`sub`), so that only your organization, repository or branch gets in.',
    source: {
      url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_oidc.html',
      quote:
        "Using an IdP helps you keep your AWS account secure because you don't have to embed and distribute long-term security credentials with your application.",
    },
  },
  {
    id: 's3-intelligent-tiering',
    domain: 'cost',
    front:
      'Objects have an **unknown or changing** access pattern and must open at once. Which S3 storage class?',
    back: 'S3 Intelligent-Tiering. It moves each object by its use, for a small monitoring fee and no retrieval fee.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html',
      quote:
        'S3 Intelligent-Tiering is the ideal storage class when you want to optimize storage costs for data that has unknown or changing access patterns.',
    },
  },
  {
    id: 's3-ia-minimum',
    domain: 'cost',
    front:
      'You delete an object of S3 Standard-IA after 10 days. Do you pay for only 10?',
    back: 'No. The class has a minimum storage duration of 30 days, and you pay for the days that are missing.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html',
      quote:
        'If you transition objects out of these storage classes before the minimum duration, you are charged for the remainder of that duration.',
    },
  },
  {
    id: 's3-glacier-times',
    domain: 'cost',
    front:
      'How long does a **standard retrieval** take in Glacier Flexible Retrieval, and in Deep Archive?',
    back: '3 to 5 hours, and up to 12 hours.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/restoring-objects-retrieval-options.html',
      quote:
        'Standard retrievals typically finish within 12 hours for the S3 Glacier Deep Archive storage class or S3 Intelligent-Tiering Deep Archive Access tier.',
    },
  },
  {
    id: 's3-prefix-requests',
    domain: 'performing',
    front: 'How many requests per second does **one prefix** of S3 support?',
    back: 'At least 3,500 writes and 11,000 reads. Older material says 5,500 reads. More prefixes give more requests.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html',
      quote:
        'Amazon S3 supports at least 3,500 PUT/COPY/POST/DELETE or 11,000 GET/HEAD requests per second per partitioned prefix and automatically scales to higher request rates as your traffic grows.',
    },
  },
  {
    id: 'ebs-one-zone',
    domain: 'resilient',
    front:
      'An EC2 instance in zone a needs the data of an **EBS volume** in zone b. What do you do?',
    back: 'Make a snapshot, and create a new volume from it in zone a. A volume only attaches inside its zone.',
    source: {
      url: 'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-creating-volume.html',
      quote:
        'Volumes must be attached to instances in the same Availability Zone.',
    },
  },
  {
    id: 'gp3-iops',
    domain: 'cost',
    front: 'What is the baseline of a **gp3** volume, of any size?',
    back: '3,000 IOPS and 125 MiB per second. More of each is bought apart from the size.',
    source: {
      url: 'https://docs.aws.amazon.com/ebs/latest/userguide/general-purpose.html',
      quote:
        'gp3 volumes deliver a consistent baseline IOPS performance of 3,000 IOPS, which is included with the price of storage.',
    },
  },
  {
    id: 'fsx-family',
    domain: 'performing',
    front:
      'Windows with SMB, or high performance computing linked to S3. Which **Amazon FSx** for each?',
    back: 'FSx for Windows File Server, and FSx for Lustre.',
    source: {
      url: 'https://docs.aws.amazon.com/fsx/latest/LustreGuide/what-is.html',
      quote:
        'FSx for Lustre makes it easy and cost-effective to launch and run the popular, high-performance Lustre file system.',
    },
  },
  {
    id: 'storage-gateway-types',
    domain: 'cost',
    front: 'What are the types of **AWS Storage Gateway**?',
    back: 'File Gateway (NFS and SMB), Volume Gateway (iSCSI disks) and Tape Gateway (a virtual tape library).',
    source: {
      url: 'https://docs.aws.amazon.com/storagegateway/latest/vgw/WhatIsStorageGateway.html',
      quote:
        'AWS Storage Gateway offers file-based (S3 File Gateway and FSx File Gateway), volume-based (Volume Gateway), and tape-based (Tape Gateway) storage solutions.',
    },
  },
  {
    id: 'multi-az-standby-reads',
    domain: 'resilient',
    front:
      'Can the **standby** of a Multi-AZ DB instance deployment answer reads?',
    back: 'No. It only waits to take over. For reads, use a read replica or a Multi-AZ DB cluster.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZSingleStandby.html',
      quote: "You can't use a standby replica to serve read traffic.",
    },
  },
  {
    id: 'replica-asynchronous',
    domain: 'performing',
    front: 'Is the copy to a **read replica** synchronous?',
    back: 'No, it is asynchronous. The replica can be a little behind the primary.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html',
      quote:
        'When you make updates to the primary DB instance, Amazon RDS copies them asynchronously to the read replica.',
    },
  },
  {
    id: 'rds-proxy-use',
    domain: 'performing',
    front:
      'Many Lambda functions exhaust the **connections** of a relational database. What goes between them?',
    back: 'Amazon RDS Proxy, which keeps a pool of connections and shares it.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html',
      quote:
        'By using Amazon RDS Proxy, you can allow your applications to pool and share database connections to improve their ability to scale.',
    },
  },
  {
    id: 'aurora-storage-copies',
    domain: 'resilient',
    front: 'How does **Amazon Aurora** keep the data safe when a zone fails?',
    back: 'The storage is copied across three Availability Zones, apart from the instances.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Overview.StorageReliability.html',
      quote:
        'A cluster volume consists of copies of the data across three Availability Zones in a single AWS Region.',
    },
  },
  {
    id: 'gsi-or-lsi',
    domain: 'performing',
    front:
      'Which DynamoDB index can have **another partition key** and be added to a table that exists?',
    back: 'The global secondary index. A local one keeps the partition key and is created with the table.',
    source: {
      url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/SecondaryIndexes.html',
      quote:
        'An index with a partition key and a sort key that can be different from those on the base table.',
    },
  },
  {
    id: 'dax-use',
    domain: 'performing',
    front: 'What does **DynamoDB Accelerator (DAX)** solve?',
    back: 'Repeated reads that must take microseconds. It is a cache with the API of DynamoDB.',
    source: {
      url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.html',
      quote:
        'As an in-memory cache, DAX reduces the response times of eventually consistent read workloads by an order of magnitude from single-digit milliseconds to microseconds.',
    },
  },
  {
    id: 'dynamodb-on-demand',
    domain: 'cost',
    front: 'When is the **on-demand** mode of DynamoDB the right choice?',
    back: 'When the traffic is new, unpredictable or has long idle times. You pay for each request.',
    source: {
      url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/capacity-mode.html',
      quote:
        'DynamoDB on-demand offers pay-per-request pricing for read and write requests so that you only pay for what you use.',
    },
  },
  {
    id: 'global-tables-use',
    domain: 'resilient',
    front:
      'An application must **write** to the same DynamoDB table in two Regions. What do you use?',
    back: 'Global tables. Every replica accepts reads and writes.',
    source: {
      url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html',
      quote:
        'Amazon DynamoDB global tables is a fully managed, multi-Region, and multi-active database feature that provides easy to use data replication and fast local read and write performance for globally scaled applications.',
    },
  },
];
