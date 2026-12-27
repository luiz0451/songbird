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
  {
    id: 'rto-and-rpo',
    domain: 'resilient',
    front: 'What do **RTO** and **RPO** measure?',
    back: 'RTO is how long the system may be down. RPO is how much data may be lost, measured in time.',
    source: {
      url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html',
      quote:
        'Use AWS Resilience Hub to continuously validate and track the resilience of your AWS workloads, including whether you are likely to meet your RTO and RPO targets.',
    },
  },
  {
    id: 'pilot-light-or-warm-standby',
    domain: 'resilient',
    front: 'What separates **pilot light** from **warm standby**?',
    back: 'Warm standby can serve requests now, with less capacity. In pilot light the data is live, and the servers have to be started first.',
    source: {
      url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html',
      quote:
        'The warm standby approach involves ensuring that there is a scaled down, but fully functional, copy of your production environment in another Region.',
    },
  },
  {
    id: 'vault-lock-use',
    domain: 'secure',
    front:
      'Backups must resist even the **root user**. Which feature of AWS Backup?',
    back: 'AWS Backup Vault Lock, in compliance mode.',
    source: {
      url: 'https://docs.aws.amazon.com/aws-backup/latest/devguide/vault-lock.html',
      quote:
        'If any user (including the root user) attempts to delete a backup or change the lifecycle properties in a locked vault, AWS Backup will deny the operation.',
    },
  },
  {
    id: 'replication-existing-objects',
    domain: 'resilient',
    front:
      'A replication rule was created today. Are the **old objects** of the bucket copied?',
    back: 'No, only new and updated ones. For the old ones, run S3 Batch Replication.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html',
      quote:
        'Live replication – To automatically replicate new and updated objects as they are written to the source bucket, use live replication.',
    },
  },
  {
    id: 'sqs-visibility-timeout',
    domain: 'resilient',
    front:
      'A message is processed twice because the work takes long. What do you change in the **SQS queue**?',
    back: 'The visibility timeout. It must be longer than the work.',
    source: {
      url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html',
      quote:
        'This invisibility is controlled by the visibility timeout, which ensures that other consumers cannot process the same message while you are working on it.',
    },
  },
  {
    id: 'sqs-standard-or-fifo',
    domain: 'resilient',
    front: 'When does a queue have to be **FIFO**?',
    back: 'When the order matters or a duplicate is not accepted. In exchange, the throughput is limited.',
    source: {
      url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues-exactly-once-processing.html',
      quote:
        "Unlike standard queues, FIFO queues don't introduce duplicate messages.",
    },
  },
  {
    id: 'sns-filter-policy',
    domain: 'resilient',
    front:
      'A subscriber of an **SNS topic** wants only some of the messages. What do you add?',
    back: 'A filter policy, on its subscription. The publisher does not change.',
    source: {
      url: 'https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html',
      quote:
        "By default, an Amazon SNS topic subscriber receives every message that's published to the topic.",
    },
  },
  {
    id: 'dead-letter-queue-use',
    domain: 'resilient',
    front:
      'One message fails every time and keeps coming back. Where should it go?',
    back: 'To a dead-letter queue, after the number of tries that you choose. The others go on.',
    source: {
      url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html',
      quote:
        'Amazon SQS supports dead-letter queues (DLQs), which source queues can target for messages that are not processed successfully.',
    },
  },
  {
    id: 'lambda-memory-cpu',
    domain: 'performing',
    front:
      'A **Lambda function** is slow because of the CPU. What do you increase?',
    back: 'The memory. The CPU grows in proportion to it.',
    source: {
      url: 'https://docs.aws.amazon.com/lambda/latest/dg/configuration-memory.html',
      quote:
        'Lambda allocates CPU power in proportion to the amount of memory configured.',
    },
  },
  {
    id: 'lambda-max-time',
    domain: 'performing',
    front: 'For how long can a **Lambda function** run?',
    back: 'For up to 30 minutes, by the documentation of today. The exam may still use the old limit of 15. For hours, use containers or AWS Batch.',
    source: {
      url: 'https://docs.aws.amazon.com/lambda/latest/dg/configuration-timeout.html',
      quote:
        'For Timeout , set a value between 1 and 1,800 seconds (30 minutes).',
    },
  },
  {
    id: 'task-role-use',
    domain: 'secure',
    front:
      'The code in an **ECS container** must read a bucket. Which role gets the permission?',
    back: 'The task role. The task execution role is for ECS itself, to pull the image and write logs.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-iam-roles.html',
      quote:
        'The task role is required when your application accesses other AWS services, such as Amazon S3.',
    },
  },
  {
    id: 'fargate-or-ec2',
    domain: 'cost',
    front: 'In Amazon ECS, what changes between **Fargate** and **EC2**?',
    back: 'Who manages the servers. With Fargate, AWS does. With EC2 you do, and you choose the instance and its price model.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html',
      quote:
        'AWS Fargate is a technology that you can use with Amazon ECS to run containers without having to manage servers or clusters of Amazon EC2 instances.',
    },
  },
  {
    id: 'spot-notice',
    domain: 'cost',
    front: 'How long before the end does a **Spot Instance** get a warning?',
    back: 'Two minutes. The work must save its state or be able to start again.',
    source: {
      url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-instance-termination-notices.html',
      quote:
        'A Spot Instance interruption notice is a warning that is issued two minutes before Amazon EC2 stops or terminates your Spot Instance.',
    },
  },
  {
    id: 'compute-savings-plan-scope',
    domain: 'cost',
    front: 'Which **Savings Plan** also covers Fargate and Lambda?',
    back: 'The Compute Savings Plan. The EC2 Instance one covers only one instance family in one Region.',
    source: {
      url: 'https://docs.aws.amazon.com/savingsplans/latest/userguide/plan-types.html',
      quote:
        'Compute Savings Plans provide the most flexibility and prices that are up to 66% off of On-Demand rates.',
    },
  },
  {
    id: 'elb-health-check-group',
    domain: 'resilient',
    front:
      'A server is running, but the application on it does not answer. Why does the **Auto Scaling group** keep it?',
    back: 'By default the group only looks at the state of the instance. Turn on the health check of the load balancer.',
    source: {
      url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/health-checks-overview.html',
      quote:
        'If the instance is in any Amazon EC2 state other than running , or if its status for the status checks becomes impaired , Amazon EC2 Auto Scaling considers the instance to be unhealthy and replaces it.',
    },
  },
  {
    id: 'license-per-socket',
    domain: 'cost',
    front:
      'A software license is counted **by socket or core**. Which EC2 option?',
    back: 'A Dedicated Host, which shows the physical server.',
    source: {
      url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/dedicated-hosts-overview.html',
      quote:
        'Dedicated Hosts provide comprehensive Bring Your Own License (BYOL) support.',
    },
  },
  {
    id: 'alb-or-nlb',
    domain: 'performing',
    front:
      '**Application** or **Network** Load Balancer: which one for paths, and which for static IP addresses?',
    back: 'Application for paths, hosts and headers. Network for static addresses, TCP and UDP, and very low latency.',
    source: {
      url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/network/introduction.html',
      quote:
        'A Network Load Balancer functions at the fourth layer of the Open Systems Interconnection (OSI) model.',
    },
  },
  {
    id: 'alias-or-cname',
    domain: 'performing',
    front:
      'Which Route 53 record can point the **root of a domain** to a load balancer?',
    back: 'An alias record. A CNAME is not allowed there.',
    source: {
      url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-choosing-alias-non-alias.html',
      quote:
        'Unlike a CNAME record, you can create an alias record at the top node of a DNS namespace, also known as the zone apex .',
    },
  },
  {
    id: 'geolocation-or-latency',
    domain: 'performing',
    front: 'Content is limited **by country**. Latency or geolocation routing?',
    back: 'Geolocation. Latency looks for the fastest Region, wherever the user is.',
    source: {
      url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy-geo.html',
      quote:
        'You can also use geolocation routing to limit content to only the locations where you have distribution rights.',
    },
  },
  {
    id: 'gateway-load-balancer-use',
    domain: 'secure',
    front:
      'All the traffic must pass through **firewalls of another vendor**. Which load balancer?',
    back: 'The Gateway Load Balancer.',
    source: {
      url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/gateway/introduction.html',
      quote:
        'Gateway Load Balancers enable you to deploy, scale, and manage virtual appliances, such as firewalls, intrusion detection and prevention systems, and deep packet inspection systems.',
    },
  },
  {
    id: 'origin-access-control-use',
    domain: 'secure',
    front:
      'Users must reach the files of a bucket **only through CloudFront**. What do you use?',
    back: 'An origin access control (OAC), with a bucket policy that allows only the distribution.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html',
      quote: 'OAC helps you secure your origins, such as Amazon S3.',
    },
  },
  {
    id: 'signed-url-or-cookie',
    domain: 'secure',
    front: 'CloudFront **signed URL** or **signed cookies**?',
    back: 'A URL for one file. Cookies for many files, or when the addresses cannot change.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-choosing-signed-urls-cookies.html',
      quote:
        'You want to restrict access to individual files, for example, an installation download for your application.',
    },
  },
  {
    id: 'cloudfront-certificate-region',
    domain: 'secure',
    front: 'In which Region must the ACM **certificate for CloudFront** be?',
    back: 'In us-east-1 (N. Virginia), wherever the origin is.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cnames-and-https-requirements.html',
      quote:
        'To use an ACM certificate with a CloudFront distribution, make sure you request (or import) the certificate in the US East (N. Virginia) Region ( us-east-1 ).',
    },
  },
  {
    id: 'origin-failover-use',
    domain: 'resilient',
    front:
      'The origin of a **CloudFront distribution** fails. How does it change to another one by itself?',
    back: 'With an origin group, which has a primary and a secondary origin.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/high_availability_origin_failover.html',
      quote:
        'If the primary origin is unavailable, or returns specific HTTP response status codes that indicate a failure, CloudFront automatically switches to the secondary origin.',
    },
  },
  {
    id: 'stateful-or-stateless',
    domain: 'secure',
    front:
      'Which one needs a rule for the **answer**: the security group or the network ACL?',
    back: 'The network ACL, because it is stateless. The answer goes to a port from 1024 to 65535.',
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html',
      quote:
        'NACLs are stateless , which means that information about previously sent or received traffic is not saved.',
    },
  },
  {
    id: 'nacl-rule-order',
    domain: 'secure',
    front:
      'In a **network ACL**, rule 100 allows and rule 200 denies the same traffic. What happens?',
    back: 'It is allowed. The lowest number that matches is applied, and the others are not read.',
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nacl-rules.html',
      quote:
        "As soon as a rule matches traffic, it's applied regardless of any higher-numbered rule that might contradict it.",
    },
  },
  {
    id: 'shield-standard-or-advanced',
    domain: 'secure',
    front: 'What do you have to do to get **AWS Shield Standard**?',
    back: 'Nothing. It is on for every customer, with no charge. Shield Advanced is paid, and adds a response team and cost protection.',
    source: {
      url: 'https://docs.aws.amazon.com/waf/latest/developerguide/ddos-standard-summary.html',
      quote:
        'All AWS customers benefit from the automatic protection of Shield Standard, at no additional charge.',
    },
  },
  {
    id: 'network-firewall-use',
    domain: 'secure',
    front:
      'You must inspect **all the traffic of a VPC**, or allow only some domains. Which service?',
    back: 'AWS Network Firewall.',
    source: {
      url: 'https://docs.aws.amazon.com/network-firewall/latest/developerguide/what-is-aws-network-firewall.html',
      quote:
        'AWS Network Firewall is a stateful, managed, network firewall and intrusion detection and prevention service for your virtual private cloud (VPC).',
    },
  },
  {
    id: 'macie-or-inspector',
    domain: 'secure',
    front:
      '**Macie** or **Inspector**: which one looks at data, and which one at software?',
    back: 'Macie looks for sensitive data in Amazon S3. Inspector looks for vulnerabilities in instances, images and functions.',
    source: {
      url: 'https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html',
      quote:
        'Macie also automates discovery and reporting of sensitive data to provide you with a better understanding of the data that your organization stores in Amazon S3.',
    },
  },
  {
    id: 'cloudtrail-or-config',
    domain: 'secure',
    front: '**CloudTrail** or **Config**: who did it, or how it was?',
    back: 'CloudTrail says who called what, and when. Config says how the resource is and was configured.',
    source: {
      url: 'https://docs.aws.amazon.com/config/latest/developerguide/WhatIsConfig.html',
      quote:
        'This includes how the resources are related to one another and how they were configured in the past so that you can see how the configurations and relationships change over time.',
    },
  },
  {
    id: 'security-hub-use',
    domain: 'secure',
    front:
      'Where do you see the findings of many services and accounts **in one place**, compared with a standard?',
    back: 'In AWS Security Hub.',
    source: {
      url: 'https://docs.aws.amazon.com/securityhub/latest/userguide/what-is-securityhub.html',
      quote:
        'AWS Security Hub CSPM collects security data across AWS accounts, AWS services, and supported third-party products and helps you analyze your security trends and identify the highest priority security issues.',
    },
  },
  {
    id: 'detective-use',
    domain: 'secure',
    front:
      'GuardDuty gave an alert. Which service helps to find the **root cause**?',
    back: 'Amazon Detective.',
    source: {
      url: 'https://docs.aws.amazon.com/detective/latest/userguide/what-is-detective.html',
      quote:
        'Amazon Detective helps you analyze, investigate, and quickly identify the root cause of security findings or suspicious activities.',
    },
  },
  {
    id: 'kms-decrypt-permission',
    domain: 'secure',
    front:
      'A role has `s3:GetObject` and gets **AccessDenied** on an object with SSE-KMS. What is missing?',
    back: '`kms:Decrypt` on the key.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingKMSEncryption.html',
      quote:
        'To download an object encrypted with an AWS KMS key, you need kms:Decrypt permissions for the key.',
    },
  },
  {
    id: 'bucket-key-cost',
    domain: 'cost',
    front:
      'Amazon S3 makes too many calls to **AWS KMS**, and the cost is high. What do you turn on?',
    back: 'S3 Bucket Keys.',
    source: {
      url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucket-key.html',
      quote:
        'Using a bucket-level key for SSE-KMS can reduce AWS KMS request costs by up to 99 percent by decreasing the request traffic from Amazon S3 to AWS KMS.',
    },
  },
  {
    id: 'secret-or-parameter',
    domain: 'secure',
    front: '**Secrets Manager** or **Parameter Store**?',
    back: 'Secrets Manager for credentials that rotate by themselves. Parameter Store for configuration.',
    source: {
      url: 'https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html',
      quote:
        'For secrets such as database credentials, API keys, or tokens, we recommend AWS Secrets Manager, which provides purpose built security controls including automatic rotation and cross-region replication.',
    },
  },
  {
    id: 'cloudhsm-use',
    domain: 'secure',
    front:
      'The keys must be in **hardware that only your company controls**. Which service?',
    back: 'AWS CloudHSM.',
    source: {
      url: 'https://docs.aws.amazon.com/cloudhsm/latest/userguide/introduction.html',
      quote:
        'A hardware security module (HSM) is a computing device that processes cryptographic operations and provides secure storage for cryptographic keys.',
    },
  },
  {
    id: 'peering-not-transitive',
    domain: 'secure',
    front: 'A is peered with B, and B with C. Can **A reach C**?',
    back: 'No. Create a peering connection between A and C, or use a transit gateway.',
    source: {
      url: 'https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-basics.html',
      quote:
        'You can create multiple VPC peering connections for each VPC that you own, but transitive peering relationships are not supported.',
    },
  },
  {
    id: 'direct-connect-encryption',
    domain: 'secure',
    front: 'Is **AWS Direct Connect** encrypted?',
    back: 'Not by default. Use a VPN over it, or MACsec where it is supported.',
    source: {
      url: 'https://docs.aws.amazon.com/directconnect/latest/UserGuide/encryption-in-transit.html',
      quote:
        'AWS Direct Connect does not encrypt your traffic that is in transit by default.',
    },
  },
  {
    id: 'client-or-site-vpn',
    domain: 'secure',
    front: '**Client VPN** or **Site-to-Site VPN**?',
    back: 'Client VPN for people with a computer. Site-to-Site for a whole network, such as an office.',
    source: {
      url: 'https://docs.aws.amazon.com/vpn/latest/clientvpn-admin/what-is.html',
      quote:
        'With Client VPN, you can access your resources from any location using an OpenVPN-based VPN client.',
    },
  },
  {
    id: 'vpn-as-backup',
    domain: 'resilient',
    front: 'What is the cheapest **backup** for a Direct Connect connection?',
    back: 'A Site-to-Site VPN. It uses the internet, and has two tunnels.',
    source: {
      url: 'https://docs.aws.amazon.com/vpn/latest/s2svpn/VPC_VPN.html',
      quote:
        'Each VPN connection includes two VPN tunnels which you can simultaneously use for high availability.',
    },
  },
  {
    id: 'shard-throughput',
    domain: 'performing',
    front: 'How much does **one shard** of Kinesis Data Streams support?',
    back: '1 MB or 1,000 records per second of writes, and 2 MB per second of reads.',
    source: {
      url: 'https://docs.aws.amazon.com/streams/latest/dev/key-concepts.html',
      quote:
        'Each shard can support up to 5 transactions per second for reads, up to a maximum total data read rate of 2 MB per second and up to 1,000 records per second for writes, up to a maximum total data write rate of 1 MB per second (including partition keys).',
    },
  },
  {
    id: 'stream-retention',
    domain: 'resilient',
    front: 'For how long does a **Kinesis data stream** keep the records?',
    back: '24 hours by default, and up to 365 days.',
    source: {
      url: 'https://docs.aws.amazon.com/streams/latest/dev/kinesis-extended-retention.html',
      quote:
        'A Kinesis data stream stores records from 24 hours by default, up to 8760 hours (365 days).',
    },
  },
  {
    id: 'firehose-or-streams',
    domain: 'performing',
    front: '**Data Firehose** or **Kinesis Data Streams**?',
    back: 'Firehose to deliver to a destination with no code, after some seconds or minutes. Data Streams for your own readers, in real time, that can read again.',
    source: {
      url: 'https://docs.aws.amazon.com/firehose/latest/dev/what-is-this-service.html',
      quote:
        'Amazon Data Firehose buffers incoming streaming data to a certain size or for a certain period of time before delivering it to destinations.',
    },
  },
  {
    id: 'athena-or-redshift',
    domain: 'performing',
    front: '**Athena** or **Redshift**?',
    back: 'Athena for SQL over files in S3, now and then. Redshift for a data warehouse with complex queries all day.',
    source: {
      url: 'https://docs.aws.amazon.com/redshift/latest/mgmt/welcome.html',
      quote:
        'Amazon Redshift is a fully managed, petabyte-scale data warehouse service in the cloud.',
    },
  },
  {
    id: 'budget-or-explorer',
    domain: 'cost',
    front: '**AWS Budgets** or **Cost Explorer**?',
    back: 'Budgets warns about a limit. Cost Explorer shows and analyzes what was spent.',
    source: {
      url: 'https://docs.aws.amazon.com/cost-management/latest/userguide/ce-what-is.html',
      quote:
        'AWS Cost Explorer is a tool that enables you to view and analyze your costs and usage.',
    },
  },
  {
    id: 'cost-tag-activation',
    domain: 'cost',
    front:
      'The resources have the tag, and **Cost Explorer** does not show it. What is missing?',
    back: 'To activate it as a cost allocation tag.',
    source: {
      url: 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html',
      quote:
        'You must activate both types of tags separately before they can appear in Cost Explorer or on a cost allocation report.',
    },
  },
  {
    id: 'budget-action-use',
    domain: 'cost',
    front: 'Can **AWS Budgets** do more than send a warning?',
    back: 'Yes. A budget action can apply an IAM policy or an SCP, or stop instances.',
    source: {
      url: 'https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-controls.html',
      quote:
        'Your available actions include applying an IAM policy or a service control policy (SCP).',
    },
  },
  {
    id: 'anomaly-detection-use',
    domain: 'cost',
    front:
      'You want to know about a **strange cost** with no limit to define. Which tool?',
    back: 'AWS Cost Anomaly Detection.',
    source: {
      url: 'https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html',
      quote:
        'AWS Cost Anomaly Detection is a feature that uses machine learning models to detect and alert on anomalous spend patterns in your deployed AWS services.',
    },
  },
  {
    id: 'dms-full-load-cdc',
    domain: 'performing',
    front:
      'Which type of **AWS DMS** task moves a database with almost no downtime?',
    back: 'Full load and change data capture (CDC). It copies what exists, and keeps applying the changes.',
    source: {
      url: 'https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Tasks.Creating.html',
      quote:
        'This process is the Migrate existing data and replicate ongoing changes option in the console and is called full-load-and-cdc in the API.',
    },
  },
  {
    id: 'schema-conversion-use',
    domain: 'performing',
    front: 'From Oracle to Aurora PostgreSQL. What is needed **besides DMS**?',
    back: 'To convert the schema, with DMS Schema Conversion or AWS Schema Conversion Tool.',
    source: {
      url: 'https://docs.aws.amazon.com/dms/latest/userguide/CHAP_SchemaConversion.html',
      quote:
        'DMS Schema Conversion is a feature of AWS Database Migration Service (AWS DMS) that converts your source database schemas to a format compatible with your target database on Aurora, Amazon RDS, or Amazon Redshift.',
    },
  },
  {
    id: 'datasync-or-gateway',
    domain: 'cost',
    front: '**DataSync** or **Storage Gateway**?',
    back: 'DataSync moves files. Storage Gateway lets applications in the data center keep using storage that is in AWS.',
    source: {
      url: 'https://docs.aws.amazon.com/datasync/latest/userguide/what-is-datasync.html',
      quote:
        'Migrate data – Transfer active datasets rapidly over the network into AWS storage services.',
    },
  },
  {
    id: 'rehost-or-replatform',
    domain: 'cost',
    front: 'What is the difference between **rehost** and **replatform**?',
    back: 'Rehost moves the server as it is. Replatform changes a part, such as the database to Amazon RDS, and not the application.',
    source: {
      url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/large-migration-guide/migration-strategies.html',
      quote:
        'With rehost, you can migrate a large number of machines from multiple source platforms (physical, virtual, or another cloud) to the AWS Cloud without worrying about compatibility, performance disruption, long cutover windows, or long-distance data replications.',
    },
  },
];
