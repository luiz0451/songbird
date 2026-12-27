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
  {
    id: 'organizations-guardrails',
    tasks: ['1.1'],
    title: 'Guardrails for many accounts',
    note: `**The system**

The shop is now a company with several AWS accounts. Each one is a separate wall for permissions, limits and cost. **AWS Organizations** puts them in one tree, with one bill.

\`\`\`
root
 |-- management account        pays, creates accounts, runs nothing
 |-- OU production
 |     |-- shop                 <-- SCP: nobody deletes audit logs
 |     \`-- payments
 \`-- OU development
       \`-- sandbox              <-- SCP: only small instances
\`\`\`

An OU is an organizational unit: a folder of accounts. A policy on it reaches everything below.

**Who can say no**

A request passes only if **every** layer lets it through.

| Layer | Set by | Limits |
|---|---|---|
| SCP | The organization | Every user and role of a member account, even its root user |
| Permissions boundary | An administrator | One user or role |
| Identity-based policy | An administrator | What that user or role can do |
| Resource-based policy | The owner of the resource | Who reaches that resource |

An SCP and a boundary are ceilings. They never give a permission. An explicit deny in any layer wins over every allow.

**How to decide**

1. The rule is for whole accounts, and their administrators must not go around it? SCP.
2. Developers may create roles, but not stronger than their own? Permissions boundary.
3. New accounts must be born with logs, guardrails and single sign-on? AWS Control Tower.
4. Accounts must use the same subnet or transit gateway? AWS Resource Access Manager (AWS RAM).
5. One discount or volume price for all the accounts? Consolidated billing, which comes with the organization.

**Clues in the exam**

- "Even the root user of the account", "across all accounts": SCP.
- "Multi-account environment", "quickly", "best practices": Control Tower.
- "Only the Regions in Europe": an SCP that denies by \`aws:RequestedRegion\`.
- "Limit access to accounts of the organization" on a bucket: a condition with \`aws:PrincipalOrgID\`, with no list of accounts to maintain.

**Same decision, other systems**

- A bank that must keep data in one country: an SCP on the root that denies other Regions.
- A school that gives an account to each student: an OU with an SCP that denies large instances.
- A company that buys another one: its accounts join the organization and receive the policies of their OU.

**Where it goes wrong**

The policy is right and is attached to the wrong place. Or everything runs in the management account, which no SCP limits. The lab is the first one.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html',
        quote:
          'SCPs do not grant permissions to the IAM users and IAM roles in your organization.',
      },
      {
        url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html',
        quote:
          'An explicit deny in the identity-based policy, an SCP, or an RCP overrides the allow.',
      },
    ],
    probe: ['scp-limits-administrators', 'scp-allow-gives-nothing'],
    lab: 'org-1',
    practice: [
      'deny-regions-all-accounts',
      'new-accounts-with-rules',
      'share-subnets-between-accounts',
    ],
    cards: [
      'scp-gives-no-permission',
      'scp-management-account',
      'boundary-or-scp',
      'control-tower-use',
    ],
  },
  {
    id: 'federated-identities',
    tasks: ['1.1', '1.2'],
    title: 'Sign in without an IAM user',
    note: `**The system**

Many people and programs around the shop already have an identity somewhere else. None of them needs an IAM user.

\`\`\`
employees ---- corporate directory --> IAM Identity Center --+
                                                             |
GitHub Actions -- signed token ------> IAM OIDC provider ----+--> role
                                                             |  (temporary
server on premises -- certificate ---> IAM Roles Anywhere ---+  credentials)
                                                             |
customers ---- email or social ------> Amazon Cognito -------+
\`\`\`

Each path ends the same way: AWS checks a proof from the other side, and gives **temporary credentials** of a role. This is federation.

**How to decide**

| Who signs in | Use |
|---|---|
| Employees, to AWS accounts | IAM Identity Center |
| A pipeline or another cloud, with OpenID Connect (OIDC) | An IAM OIDC provider and a role |
| A directory that speaks SAML 2.0, for one account | An IAM SAML provider and a role |
| A server with an X.509 certificate | IAM Roles Anywhere |
| Customers of an application | Amazon Cognito |

**Amazon Cognito has two parts**

- A **user pool** is the sign-in: who the person is. It gives tokens, which Amazon API Gateway and an Application Load Balancer can check.
- An **identity pool** gives AWS credentials to that person, to reach Amazon S3 or DynamoDB directly.

**The root user**

It is the owner of the account and has every permission. Turn on MFA (multi-factor authentication), delete its access keys, and use it only for the few tasks that nothing else can do. People work with roles.

**Clues in the exam**

- "Users already exist in Active Directory": federation, not new IAM users.
- "Mobile application", "social sign-in", "millions of users": Cognito.
- "Without storing access keys" outside AWS: OIDC or Roles Anywhere.
- "Require MFA to delete" or "to stop instances": a condition with \`aws:MultiFactorAuthPresent\`.

**Same decision, other systems**

- A game with players around the world: a user pool to sign in, and an identity pool to save files.
- A university with SAML: IAM Identity Center connected to its directory.
- A factory server that sends reports to S3: Roles Anywhere, with the certificate that it already has.

**Where it goes wrong**

The trust policy accepts the whole provider. For GitHub, that is every repository in the world. The lab is this one.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers.html',
        quote:
          'you can manage your user identities outside of AWS and give these external user identities permissions to use AWS resources in your account.',
      },
      {
        url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html',
        quote:
          'Require human users to use federation with an identity provider to access AWS using temporary credentials',
      },
    ],
    probe: ['github-actions-no-keys', 'mobile-users-to-s3'],
    lab: 'iam-3',
    practice: [
      'on-premises-server-certificate',
      'root-user-protection',
      'directory-saml-access',
    ],
    cards: [
      'cognito-user-or-identity-pool',
      'sts-temporary',
      'root-user-tasks',
      'oidc-subject-condition',
    ],
  },
  {
    id: 's3-classes-lifecycle',
    tasks: ['3.1', '4.1'],
    title: 'S3 storage classes and lifecycle',
    note: `**The system**

The shop writes to Amazon S3 all day: photos, logs, invoices and backups. The data is safe in every class. What changes is the price of **keeping** and the price of **reading**.

\`\`\`
new log                                                       deleted
   |                                                             ^
   v          day 30              day 90                day 365  |
S3 Standard ------> Standard-IA ------> Glacier Flexible --------+
read all day        rarely, at once     audits, can wait
\`\`\`

A **lifecycle rule** makes these moves by the age of the object, with no code.

**The classes**

| Class | Reading takes | For |
|---|---|---|
| Standard | Milliseconds | Data in use |
| Intelligent-Tiering | Milliseconds | A pattern that is unknown or changes |
| Standard-IA | Milliseconds, with a fee per GB | Rarely read, needed at once |
| One Zone-IA | The same, in one Availability Zone | A copy that you can make again |
| Glacier Instant Retrieval | Milliseconds, with a higher fee | Read about once a quarter |
| Glacier Flexible Retrieval | Minutes to hours | Archives |
| Glacier Deep Archive | Up to 12 or 48 hours | Kept for years by law |

IA is Infrequent Access.

**How to decide**

1. Do you know when it is read? If not, Intelligent-Tiering.
2. Is it read rarely? Then ask how long the reader can wait.
3. Can it be made again? Only then One Zone-IA.
4. Does its life change with age? A lifecycle rule, by prefix or tag.

**Performance**

- Each **prefix** supports at least 3,500 writes and 11,000 reads per second. Older material says 5,500 reads. More prefixes give more requests.
- **Multipart upload** sends the parts of a large file in parallel, and repeats only the part that failed.
- **Transfer Acceleration** takes uploads from far away through the edge locations.

**Clues in the exam**

- "Unpredictable access", "no operational overhead": Intelligent-Tiering.
- "Retrieved within minutes" from an archive: Glacier Flexible Retrieval, expedited.
- "Must be available immediately, accessed once a quarter": Glacier Instant Retrieval.
- "Nobody can delete for 7 years": S3 Object Lock in compliance mode, which is not a class.

**Same decision, other systems**

- A hospital with exams kept for 20 years: Deep Archive after the first year.
- A video site where some videos become popular again: Intelligent-Tiering.
- Thumbnails that can be made again from the original: One Zone-IA.

**Where it goes wrong**

A rule with no prefix touches data that nobody was thinking about. With versioning, old versions stay and are charged until a rule expires them. The lab has both.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html',
        quote:
          'S3 Intelligent-Tiering is the ideal storage class when you want to optimize storage costs for data that has unknown or changing access patterns.',
      },
      {
        url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html',
        quote:
          'An S3 Lifecycle configuration is a set of rules that define actions that Amazon S3 applies to a group of objects.',
      },
    ],
    probe: ['s3-unknown-access-pattern', 's3-expire-old-versions'],
    lab: 's3-1',
    practice: [
      's3-archive-in-minutes',
      's3-upload-large-files',
      's3-high-request-rate',
    ],
    cards: [
      's3-intelligent-tiering',
      's3-ia-minimum',
      's3-glacier-times',
      's3-prefix-requests',
    ],
  },
  {
    id: 'block-file-object',
    tasks: ['3.1', '4.1'],
    title: 'Disk, shared files or objects',
    note: `**The system**

Each part of the shop stores in a different way.

\`\`\`
web server, zone a ---+
                      +---> uploads      shared files   Amazon EFS
web server, zone b ---+

database, one server -----> disk         block          Amazon EBS

customer's browser -------> photos       objects, HTTP  Amazon S3
\`\`\`

Start from **who opens it and how**. The price comes after that.

**How to decide**

| Who opens it | Storage |
|---|---|
| One instance, as a disk | Amazon EBS |
| One instance, very fast, and it can be lost | Instance store |
| Many Linux servers, as a folder (NFS) | Amazon EFS |
| Many Windows servers, as a share (SMB) | Amazon FSx for Windows File Server |
| Thousands of cores that read the same data | Amazon FSx for Lustre |
| Anything, over HTTP, with no limit of size | Amazon S3 |

**Amazon EBS**

| Volume | For |
|---|---|
| gp3 | Almost everything. IOPS and throughput are set apart from the size |
| io2 Block Express | Databases that need more IOPS or durability than gp3 |
| st1 | Large reads in sequence, such as logs. Hard disk |
| sc1 | The same, rarely read, at the lowest price. Hard disk |

IOPS are the reads and writes per second. A volume lives in **one Availability Zone**. To take it to another one, make a snapshot, which is kept in S3 by Region. A hard disk volume cannot be a boot volume.

**From the data center**

**AWS Storage Gateway** gives local applications a disk, a file share or a tape library, with the data in AWS. **AWS DataSync** moves files, once or on a schedule.

**Clues in the exam**

- "Shared", "several Availability Zones", "Linux", "POSIX": EFS.
- "Active Directory", "SMB": FSx for Windows File Server.
- "High performance computing", "linked to S3": FSx for Lustre.
- "Keep the applications as they are", on premises: Storage Gateway.
- "Same volume on several instances": io2 with Multi-Attach, in one zone, with an application that is ready for it.

**Same decision, other systems**

- A WordPress site with many servers: EFS for the uploads, EBS for each system disk.
- A genome analysis: FSx for Lustre over a bucket, only while it runs.
- An office that ends its tape library: Tape Gateway.

**Where it goes wrong**

Each server keeps the files on its own disk, and the customer sees a photo only in half of the requests. Or a disk is made larger only to get IOPS. The lab repairs both ideas.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/ebs/latest/userguide/what-is-ebs.html',
        quote:
          'Amazon Elastic Block Store (Amazon EBS) provides scalable, high-performance block storage resources that can be used with Amazon Elastic Compute Cloud (Amazon EC2) instances.',
      },
      {
        url: 'https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html',
        quote:
          'Amazon Elastic File System (Amazon EFS) provides serverless, fully elastic file storage so that you can share file data without provisioning or managing storage capacity and performance.',
      },
    ],
    probe: ['shared-files-linux-servers', 'iops-lowest-cost'],
    lab: 'storage-1',
    practice: [
      'windows-file-share',
      'hpc-scratch-storage',
      'on-premises-nfs-to-s3',
    ],
    cards: ['ebs-one-zone', 'gp3-iops', 'fsx-family', 'storage-gateway-types'],
  },
  {
    id: 'relational-databases',
    tasks: ['2.1', '2.2', '3.3', '4.3'],
    title: 'Read replica, Multi-AZ or Aurora',
    note: `**The system**

Everything the shop sells ends in one relational database, **orders**. It gets two kinds of trouble: too much work, and a failure.

\`\`\`
                     zone a                 zone b
checkout ----------> primary ==sync====> standby      Multi-AZ:
                        |                              survives a failure
                        |
                        +--async--> read replica <---- report
                                                       Read replica:
                                                       more reads
\`\`\`

**The two copies**

| | Multi-AZ standby | Read replica |
|---|---|---|
| Solves | A failure | Too many reads |
| Copy | Synchronous | Asynchronous, some seconds behind |
| Answers reads | No | Yes, at its own address |
| Takes over | By itself, at the same address | When you promote it |
| Other Region | No | Yes |

A Multi-AZ DB **cluster** is a third option: two standbys that do answer reads.

**How to decide**

1. The requirement is to keep working when a zone fails? Multi-AZ.
2. Reads are the problem? A read replica, or a cache if they are always the same reads.
3. Writes are the problem? A larger instance, or another design. A replica does not help.
4. Needs more replicas, faster failover or growth by itself? **Amazon Aurora**.
5. Use that comes and goes? **Aurora Serverless v2**.
6. Too many short connections, as from Lambda? **Amazon RDS Proxy**.

**Amazon Aurora**

It speaks MySQL or PostgreSQL. The storage keeps six copies across three zones and grows by itself. Up to 15 replicas share that storage, and one of them takes over in general in less than a minute. **Aurora Global Database** adds other Regions, with a delay of about one second.

**Backups**

Automated backups go back to any second of the last 1 to 35 days. Manual snapshots stay until you delete them. Both restore to a **new** instance.

**Clues in the exam**

- "Reporting slows down the application": read replica.
- "Automatic failover", "with no change to the application": Multi-AZ.
- "Encrypt an existing database": copy a snapshot with encryption, and restore it.
- "Control of the operating system" of Oracle or SQL Server: Amazon RDS Custom.

**Same decision, other systems**

- A news site with a hundred reads for each write: replicas, and a cache in front.
- A payroll used two days a month: Aurora Serverless v2.
- A game with players on three continents: Aurora Global Database.

**Where it goes wrong**

Someone turns on Multi-AZ to make reports faster, and nothing changes, because the standby does not read. The lab has the slow report.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html',
        quote:
          'You can reduce the load on your primary DB instance by routing queries from your applications to the read replica.',
      },
      {
        url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZSingleStandby.html',
        quote:
          "The high availability option isn't a scaling solution for read-only scenarios.",
      },
    ],
    probe: ['reads-slow-database', 'database-zone-failure'],
    lab: 'rds-1',
    practice: [
      'lambda-many-connections',
      'aurora-other-region',
      'database-idle-at-night',
    ],
    cards: [
      'multi-az-standby-reads',
      'replica-asynchronous',
      'rds-proxy-use',
      'aurora-storage-copies',
    ],
  },
  {
    id: 'key-value-and-cache',
    tasks: ['3.3', '4.3'],
    title: 'DynamoDB, and what goes in front of it',
    note: `**The system**

The shop has data that is not relational: carts, sessions, the orders of one customer. It is always asked for **by a key**, and there may be a lot of it.

\`\`\`
web server --> cache (ElastiCache) --> orders table (DynamoDB)
                 the same reads          partition key: order_id
                 again and again              |
                                              +-- index: customer
\`\`\`

**DynamoDB** is serverless, copies the data across three zones, and answers in single-digit milliseconds at any size. In exchange, you must know the questions before you design the table.

**Keys and indexes**

- The **partition key** says where the item is. Values that are used evenly spread the work.
- An optional **sort key** orders the items inside a partition, such as the date.
- A **global secondary index (GSI)** is the same data under another key. It can be added later.
- A **local secondary index (LSI)** has the same partition key and another sort key. It can only be created with the table.

A **Query** reads one partition. A **Scan** reads everything, and pays for it.

**How to decide**

| Need | Answer |
|---|---|
| Joins, transactions over many tables, free questions | A relational database |
| Access by key, any scale | DynamoDB |
| Traffic that nobody can predict | On-demand capacity |
| Steady traffic | Provisioned capacity, with auto scaling |
| The same DynamoDB reads in microseconds | DynamoDB Accelerator (DAX) |
| A cache for any database, sessions, rankings | Amazon ElastiCache |
| Reads and writes in several Regions | DynamoDB global tables |
| Items that must go away by themselves | Time to Live (TTL) |
| React to each change | DynamoDB Streams with AWS Lambda |

**Valkey, Redis OSS or Memcached**

ElastiCache offers them. Valkey and Redis OSS have replicas, failover, backup and sorted sets. Memcached is only a simple cache with many threads.

**Clues in the exam**

- "Key-value", "millions of requests", "single-digit millisecond": DynamoDB.
- "Microseconds" with DynamoDB, "without changing the logic": DAX.
- "Stateless web tier": take the session out of the server, to ElastiCache or DynamoDB.
- "Restore to any second of the last 35 days": point-in-time recovery.

**Same decision, other systems**

- Sensors that write all day: device as partition key, and time as sort key.
- A ticket sale that opens at noon: on-demand capacity.
- A ranking of players: a sorted set in ElastiCache.

**Where it goes wrong**

A new page asks by another attribute, and someone solves it with a Scan. It works with a hundred items. The lab starts there.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html',
        quote:
          'To support these requirements, you can create one or more global secondary indexes and issue Query requests against these indexes in Amazon DynamoDB.',
      },
      {
        url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.html',
        quote:
          'As an in-memory cache, DAX reduces the response times of eventually consistent read workloads by an order of magnitude from single-digit milliseconds to microseconds.',
      },
    ],
    probe: ['scan-by-other-attribute', 'session-store-any-server'],
    lab: 'ddb-1',
    practice: [
      'dynamodb-microseconds',
      'dynamodb-steady-capacity',
      'players-ranking',
    ],
    cards: ['gsi-or-lsi', 'dax-use', 'dynamodb-on-demand', 'global-tables-use'],
  },
];
