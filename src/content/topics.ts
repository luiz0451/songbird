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
  {
    id: 'recover-from-disaster',
    tasks: ['1.3', '2.2'],
    title: 'Disaster recovery and backup',
    note: `**The system**

Multi-AZ keeps the shop open when one zone fails. It does not help when somebody deletes the data, or when the whole Region is out. That needs a **copy**, and a plan to use it.

\`\`\`
      last copy            disaster             shop works again
----------|--------------------X------------------------|------> time
          |<----- RPO -------->|<-------- RTO --------->|
            data that is lost      time that it is down
\`\`\`

- **RPO** is the recovery point objective: how much data you accept to lose.
- **RTO** is the recovery time objective: how long you accept to be down.

**The four strategies**

| Strategy | In the other Region | RTO | Cost |
|---|---|---|---|
| Backup and restore | Only the copies | Hours | Lowest |
| Pilot light | The data is live, the servers are off | Tens of minutes | Low |
| Warm standby | Everything is on, in a small size | Minutes | Medium |
| Multi-site active/active | Everything is on and serves customers | Near zero | Highest |

**How to decide**

1. Read the RTO and the RPO in the question.
2. Take the **cheapest** strategy that meets both. A better one is a wrong answer when the question asks for the lowest cost.
3. Between pilot light and warm standby, ask: can it serve a request right now? Only warm standby can.

**The tools**

| Need | Use |
|---|---|
| Backups of many services, with one schedule and copies to other Regions and accounts | AWS Backup |
| Backups that nobody can delete | AWS Backup Vault Lock, in compliance mode |
| Objects that nobody can delete | S3 Object Lock, in compliance mode |
| Undo a deletion of an object | S3 Versioning |
| Objects in another Region | S3 Cross-Region Replication |
| Servers copied all the time, on premises or in AWS | AWS Elastic Disaster Recovery |
| A relational database in another Region | A cross-Region read replica, or Aurora Global Database |

**Clues in the exam**

- "RTO of 24 hours", "lowest cost": backup and restore.
- "Core systems always running", "scale up after a disaster": warm standby.
- "Not even the root user can delete": compliance mode. Governance mode has exceptions.
- "Objects that already exist" and replication: S3 Batch Replication.

**Same decision, other systems**

- An internal wiki: backup and restore.
- An online bank: warm standby or active/active.
- A clinic with records kept by law: Object Lock, and AWS Backup for the databases.

**Where it goes wrong**

Replication is taken for a backup. It also copies a mistake. Versioning keeps the way back, and the lab uses both.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html',
        quote:
          'The warm standby approach involves ensuring that there is a scaled down, but fully functional, copy of your production environment in another Region.',
      },
      {
        url: 'https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html',
        quote:
          'AWS Backup is a fully managed service that makes it easy to centralize and automate data protection across AWS services, in the cloud, and on premises.',
      },
    ],
    probe: ['dr-lowest-cost-hours', 'backup-many-services'],
    lab: 'dr-1',
    practice: [
      'dr-minutes-small-copy',
      'records-nobody-deletes',
      'replicate-objects-region',
    ],
    cards: [
      'rto-and-rpo',
      'pilot-light-or-warm-standby',
      'vault-lock-use',
      'replication-existing-objects',
    ],
  },
  {
    id: 'decouple-with-messages',
    tasks: ['2.1'],
    title: 'Queue, topic, event bus or workflow',
    note: `**The system**

At first the checkout called billing, shipping and email, one after the other. When email was slow, the customer waited. When shipping was down, the sale was lost. Now the checkout says what happened, once, and goes on.

\`\`\`
                               +--> queue: billing  --> billing servers
checkout --> topic: orders ----+
                               +--> queue: shipping --> shipping servers
                               |      (only physical products)
                               +--> email
\`\`\`

The parts no longer need to be up at the same time, or work at the same speed.

**How to decide**

| Need | Use |
|---|---|
| One consumer does the work later, at its own speed | Amazon SQS |
| Many receivers of the same message, at once | Amazon SNS |
| Route events by their content, from AWS services or partners | Amazon EventBridge |
| Steps in order, with decisions, retries and waiting | AWS Step Functions |
| An application that already uses AMQP, MQTT or JMS | Amazon MQ |
| Many readers of a stream that can read again | Amazon Kinesis Data Streams |

A topic and a queue work together. One topic with one queue for each system is **fan-out**: every system has its own copy, and none is lost when a system is down.

**The queue**

- A consumer **takes** a message, works, and **deletes** it. In between, the **visibility timeout** hides it from the others.
- If the work takes longer than that, another consumer gets the same message.
- A message that always fails goes to a **dead-letter queue** after a number of tries.
- **Long polling** waits for up to 20 seconds for a message, and makes fewer empty requests.
- A message stays for 4 days by default, and for up to 14.

| | Standard | FIFO |
|---|---|---|
| Order | Best effort | Kept inside each message group |
| Delivery | At least once, may repeat | No duplicates |
| Throughput | Nearly unlimited | Limited |

FIFO is first in, first out.

**Clues in the exam**

- "Decouple", "absorb the peaks", "no order may be lost": SQS between the parts.
- "Processed twice": a longer visibility timeout, or a FIFO queue.
- "Human approval", "several steps": Step Functions.
- "Migrate without rewriting the messaging code": Amazon MQ.

**Same decision, other systems**

- A site that converts videos: a queue, and servers that grow with its size.
- A hospital where one exam result goes to the doctor, the patient and the archive: fan-out.
- A loan that waits for a manager: a workflow.

**Where it goes wrong**

The queue exists, and nobody subscribed it to the topic. Or it gets everything, including what it should ignore. The lab has both.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-fifo-queues.html',
        quote:
          'The order in which messages are sent and received is strictly preserved and a message is delivered once and remains unavailable until a consumer processes and deletes it.',
      },
      {
        url: 'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html',
        quote:
          'Amazon EventBridge is a serverless service that uses events to connect application components together, making it easier for you to build scalable event-driven applications.',
      },
    ],
    probe: ['orders-lost-in-peaks', 'one-event-many-systems'],
    lab: 'msg-1',
    practice: ['payments-in-order', 'approval-takes-days', 'broker-with-amqp'],
    cards: [
      'sqs-visibility-timeout',
      'sqs-standard-or-fifo',
      'sns-filter-policy',
      'dead-letter-queue-use',
    ],
  },
  {
    id: 'functions-and-containers',
    tasks: ['2.1', '3.2', '4.2'],
    title: 'Lambda and containers',
    note: `**The system**

Not every part of the shop needs a server that waits all day.

\`\`\`
photo uploaded --> queue --> function: resize       AWS Lambda
                              runs for seconds, only when there is work

customer --> load balancer --> containers: catalog  Amazon ECS on
                              always on              AWS Fargate

every night --> job: recommendations, 2 hours       AWS Batch
\`\`\`

**How to decide**

| The work | Runs on |
|---|---|
| Short, starts from an event, comes and goes | AWS Lambda |
| A container that is always on, with no servers to manage | Amazon ECS on AWS Fargate |
| The same, for a team that uses Kubernetes | Amazon EKS |
| Containers that need a GPU, or steady and large use | Amazon ECS or EKS on EC2 instances |
| Many batch jobs that may take hours | AWS Batch |
| Control of the operating system, or a license by server | Amazon EC2 |

**ECS** and **EKS** decide which container runs. **Fargate** and **EC2** are where it runs. Amazon ECR keeps the images.

**AWS Lambda**

- It runs for up to **30 minutes**. Older material and many exam questions still say 15.
- Memory goes up to 10,240 MB, and more memory also gives more **CPU**.
- **Reserved concurrency** sets a maximum of copies, and keeps them for that function. It protects a database.
- **Provisioned concurrency** keeps copies ready. It removes the slow first call, the cold start.
- With an SQS queue, the visibility timeout should be at least six times the timeout of the function.

**Permissions in ECS**

The **task role** is for the code in the container. The **task execution role** is for ECS to pull the image and write the logs.

**Clues in the exam**

- "Without provisioning or managing servers": Lambda or Fargate.
- "Runs for some seconds, a few times a day": Lambda.
- "Already uses Kubernetes": EKS.
- "Jobs of several hours that can be interrupted": Batch with Spot Instances.

**Same decision, other systems**

- A file that arrives once a day and is converted: Lambda.
- A monolith in a container, with steady use: ECS on Fargate.
- A film studio that renders all night: Batch.

**Where it goes wrong**

The function grows without a limit, and the database behind it does not. Or one bad message brings back the nine that worked. The lab has both.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html',
        quote:
          'AWS Fargate is a technology that you can use with Amazon ECS to run containers without having to manage servers or clusters of Amazon EC2 instances.',
      },
      {
        url: 'https://docs.aws.amazon.com/lambda/latest/dg/configuration-memory.html',
        quote:
          'Lambda allocates CPU power in proportion to the amount of memory configured.',
      },
    ],
    probe: ['containers-without-servers', 'function-overloads-database'],
    lab: 'lambda-1',
    practice: [
      'job-of-two-hours',
      'kubernetes-to-aws',
      'function-slow-first-call',
    ],
    cards: [
      'lambda-memory-cpu',
      'lambda-max-time',
      'task-role-use',
      'fargate-or-ec2',
    ],
  },
  {
    id: 'scale-and-purchase-servers',
    tasks: ['3.2', '4.2'],
    title: 'Auto Scaling and how to buy servers',
    note: `**The system**

The shop has little traffic at dawn and a lot at night. A fixed number of servers is wrong at both hours.

\`\`\`
servers
   6 |                        ______        Spot: what goes up and down
   4 |              _________|      |__
   2 |=================================     Savings Plan: what is always on
     +---------------------------------> hours
\`\`\`

There are two decisions: **when** to add a server, and **how to pay** for it.

**When to grow**

| The load | Policy |
|---|---|
| Changes, and one metric follows it | Target tracking, such as CPU at 50% |
| Is known by the clock | Scheduled scaling |
| Repeats each day or week, and servers start slowly | Predictive scaling |
| Needs steps of different sizes | Step scaling |
| Is a queue | Target tracking on the messages for each instance |

The group replaces a server that fails. With the **load balancer health check** turned on, it also replaces one that is running but does not answer.

**How to pay**

| Use | Option |
|---|---|
| Short or unknown | On-Demand |
| Steady, for 1 or 3 years, may change family, Region or service | Compute Savings Plan |
| Steady, same family and Region | EC2 Instance Savings Plan, with a larger discount |
| Can stop at any moment | Spot, with a warning of two minutes |
| Capacity that must exist in one zone | On-Demand Capacity Reservation, which gives no discount |
| A license by socket or core | Dedicated Host |

One group can mix them: a base of On-Demand, and Spot above it. Use several instance types, so that the end of one does not stop the group.

**Placement groups**

- **Cluster**: close together, in one zone, for the lowest latency.
- **Spread**: each instance on other hardware, for a few critical ones.
- **Partition**: groups on separate racks, for Kafka or Hadoop.

**Clues in the exam**

- "Fault-tolerant", "can be interrupted", "stateless": Spot.
- "Runs all the time for three years": Savings Plans or Reserved Instances.
- "Also uses Fargate and Lambda": Compute Savings Plan.
- "Every Monday at 9:00": scheduled scaling.

**Same decision, other systems**

- A TV show that makes the traffic jump at 20:00: scheduled scaling.
- A lab that analyses images and can repeat them: Spot.
- An old database with a license by core: Dedicated Host.

**Where it goes wrong**

The group exists, and nothing tells it to grow. Or it is in only one zone. The lab has both, and the bill.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html',
        quote:
          'A target tracking scaling policy automatically scales the capacity of your Auto Scaling group based on a target metric value.',
      },
      {
        url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-mixed-instances-groups.html',
        quote:
          'You can launch and automatically scale a fleet of On-Demand Instances and Spot Instances within a single Auto Scaling group.',
      },
    ],
    probe: ['scale-with-average-cpu', 'cheapest-interruptible-job'],
    lab: 'scaling-1',
    practice: [
      'scale-by-queue-size',
      'steady-and-changing-compute',
      'peak-known-hour',
    ],
    cards: [
      'spot-notice',
      'compute-savings-plan-scope',
      'elb-health-check-group',
      'license-per-socket',
    ],
  },
  {
    id: 'load-balancers-and-dns',
    tasks: ['2.2', '3.4', '4.2'],
    title: 'Load balancers and Route 53',
    note: `**The system**

A customer types the name of the shop. Two parts choose where the request goes.

\`\`\`
                        Route 53: which Region?
www.shop.example ------+-----------------------------+
                       |                             |
                 load balancer                 reserve site
                 which server?                 in another Region
                 /     |     \\
             zone a  zone b  zone c
\`\`\`

**Route 53** answers with an address, before the connection. A **load balancer** receives the connection and chooses a healthy target in the Region.

**Which load balancer**

| | Application | Network | Gateway |
|---|---|---|---|
| Works with | HTTP, HTTPS, gRPC | TCP, UDP, TLS | IP packets |
| Chooses by | Path, host, header | Port | The flow |
| Static IP address | No | Yes, one for each zone | No |
| For | Web sites, containers, Lambda | Millions of requests, very low latency | Firewalls of other vendors |

An Application Load Balancer can also ask the user to sign in, and work with AWS WAF.

**Which routing policy**

| Need | Policy |
|---|---|
| A reserve site for when the first is down | Failover |
| The Region that answers fastest | Latency |
| Content by country, or by law | Geolocation |
| By distance, with more or less traffic to one place | Geoproximity |
| 10% to a new version | Weighted |
| Several healthy addresses at random | Multivalue answer |

A **health check** tells Route 53 what is down. The **TTL** (time to live) says for how long the customer keeps the old answer.

**Alias or CNAME**

An **alias** points to an AWS resource, also works at the root of the domain (\`shop.example\`), and its queries to AWS resources are free. A CNAME does not work at the root.

**Clues in the exam**

- "\`/api\` to one group and \`/images\` to another": Application Load Balancer.
- "The customer's firewall allows only fixed IP addresses": Network Load Balancer, or AWS Global Accelerator.
- "Names of the data center from the VPC", and the reverse: Route 53 Resolver endpoints.
- "Active-passive": failover routing.

**Same decision, other systems**

- A game over UDP: Network Load Balancer.
- A news site with a new home page to test: weighted routing.
- A streaming service with rights by country: geolocation.

**Where it goes wrong**

There is a reserve site and nobody checks the first one. Or the TTL is one day, and the customer keeps the address of a site that is down. The lab has both.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html',
        quote:
          'The load balancer also monitors the health of its registered targets and ensures that it routes traffic only to healthy targets.',
      },
      {
        url: 'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html',
        quote:
          'When you create a record, you choose a routing policy, which determines how Amazon Route 53 responds to queries:',
      },
    ],
    probe: ['route-by-url-path', 'send-users-to-reserve-site'],
    lab: 'dns-1',
    practice: [
      'fixed-address-tcp-millions',
      'nearest-region-latency',
      'domain-root-to-load-balancer',
    ],
    cards: [
      'alb-or-nlb',
      'alias-or-cname',
      'geolocation-or-latency',
      'gateway-load-balancer-use',
    ],
  },
  {
    id: 'close-to-the-customer',
    tasks: ['2.1', '3.4', '4.4'],
    title: 'CloudFront or Global Accelerator',
    note: `**The system**

The shop is in one Region and has customers on every continent. Each photo travels thousands of kilometers, many times.

\`\`\`
                     edge location             Region
customer in Tokyo --> CloudFront ---miss---> S3 bucket (photos)
                      |  ^                   load balancer (pages)
                      |  |
                      +--+ hit: answers from there
\`\`\`

An **edge location** is a small AWS site close to the customer. **Amazon CloudFront** keeps copies there. **AWS Global Accelerator** keeps nothing: it takes the connection at the edge, and carries it over the AWS network.

**How to decide**

| | CloudFront | Global Accelerator |
|---|---|---|
| Carries | HTTP and HTTPS | TCP and UDP |
| Keeps copies | Yes | No |
| Address | A domain name | Two static IPv4 addresses |
| For | Sites, photos, videos, APIs | Games, voice, fixed addresses, fast change of Region |

**Close the back door**

If the bucket is public, people go around CloudFront. With an **origin access control (OAC)**, the bucket policy lets in only your distribution, and the bucket blocks public access.

**Private content**

- **Signed URL**: one file.
- **Signed cookies**: many files, with the same addresses.
- **Geographic restrictions**: allow or block countries.

**Code at the edge**

**CloudFront Functions** are for light and very fast changes, such as a header or a redirect. **Lambda@Edge** is for longer work, or work with several network calls.

**Clues in the exam**

- "Static content", "global users", "lowest latency": S3 with CloudFront.
- "Reduce the cost of data transfer out": CloudFront. The transfer from an AWS origin to it is free.
- "UDP", "static IP addresses", "failover between Regions in seconds": Global Accelerator.
- "Certificate for CloudFront": in AWS Certificate Manager, in **us-east-1**.

**Same decision, other systems**

- A course with paid videos: CloudFront with signed cookies.
- A voice application: Global Accelerator.
- A site that must stay up when its bucket fails: an origin group with a second origin.

**Where it goes wrong**

CloudFront is there, and the bucket is still open. The lab closes it without closing the site.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html',
        quote:
          'CloudFront delivers your content through a worldwide network of data centers called edge locations.',
      },
      {
        url: 'https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html',
        quote:
          'With a standard accelerator, Global Accelerator directs traffic over the AWS global network to endpoints in the nearest Region to the client.',
      },
    ],
    probe: ['static-site-worldwide', 'udp-game-two-addresses'],
    lab: 'cdn-1',
    practice: [
      'videos-for-subscribers',
      'cheaper-downloads-from-s3',
      'change-header-at-edge',
    ],
    cards: [
      'origin-access-control-use',
      'signed-url-or-cookie',
      'cloudfront-certificate-region',
      'origin-failover-use',
    ],
  },
  {
    id: 'filter-the-traffic',
    tasks: ['1.2'],
    title: 'Security groups, network ACLs, WAF and Shield',
    note: `**The system**

A request to the shop passes several filters. Each one sees a different thing.

\`\`\`
internet
   |
 Shield        floods of traffic (DDoS)
   |
 WAF           the content of the HTTP request
   |
 network ACL   addresses and ports, at the subnet
   |
 security group   addresses and ports, at the resource
   |
 web server ----> security group ----> database
\`\`\`

DDoS is distributed denial of service: many computers that send traffic to bring a site down.

**The two filters of a VPC**

| | Security group | Network ACL |
|---|---|---|
| Is on | The resource (its network interface) | The subnet |
| Remembers the connection | Yes, the answer goes back by itself | No, the answer needs its own rule |
| Rules | Only allow | Allow and deny |
| Order | All the rules together | From the lowest number, and the first match wins |
| Source | Addresses, or **another security group** | Addresses |

The answer goes back to an **ephemeral port**, from 1024 to 65535. A custom network ACL must let it pass.

**How to decide**

| Need | Use |
|---|---|
| The database only talks to the web servers | A security group with the web group as the source |
| Block one address or range | A deny rule in the network ACL, or AWS WAF for HTTP |
| SQL injection, cross-site scripting | AWS WAF |
| Too many requests from one address | A rate-based rule in AWS WAF |
| Protection from DDoS, with a response team and cost protection | AWS Shield Advanced |
| Inspect all the traffic of a VPC, or allow only some domains | AWS Network Firewall |
| The same rules in many accounts | AWS Firewall Manager |
| A shell on a private server | Session Manager, with no open port |

AWS WAF works on CloudFront, Application Load Balancer, API Gateway and some other services. It does not work on a Network Load Balancer.

**Clues in the exam**

- "Block a specific IP address": a security group cannot, because it has no deny.
- "Connections hang after a change in the network ACL": the ephemeral ports.
- "No bastion host", "no SSH keys": AWS Systems Manager Session Manager.
- "Layer 7": WAF. "Layers 3 and 4": Shield.

**Same decision, other systems**

- A forum attacked by one robot: a rate-based rule.
- A bank that must inspect what leaves its VPC: Network Firewall.
- A three-tier application: three security groups, each one with the previous as its source.

**Where it goes wrong**

The way in is open, and nobody thought of the answer. The lab is that connection that hangs.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html',
        quote:
          'NACLs are stateless , which means that information about previously sent or received traffic is not saved.',
      },
      {
        url: 'https://docs.aws.amazon.com/waf/latest/developerguide/waf-chapter.html',
        quote:
          'AWS WAF is a web application firewall that lets you monitor the HTTP(S) requests that are forwarded to your protected web application resources.',
      },
    ],
    probe: ['block-one-address', 'sql-injection-on-site'],
    lab: 'net-1',
    practice: [
      'admin-access-no-open-port',
      'too-many-requests-one-client',
      'database-only-from-web-tier',
    ],
    cards: [
      'stateful-or-stateless',
      'nacl-rule-order',
      'shield-standard-or-advanced',
      'network-firewall-use',
    ],
  },
  {
    id: 'detect-and-audit',
    tasks: ['1.2'],
    title: 'GuardDuty, Macie, Inspector and Security Hub',
    note: `**The system**

The filters stop what you expected. Someone also has to look at what happens inside the account.

\`\`\`
API calls, DNS, VPC flow logs --> GuardDuty --+
content of the buckets ---------> Macie ------+--> Security Hub
packages on the servers --------> Inspector --+        |
                                                       v
                                                  EventBridge --> SNS --> team
\`\`\`

**One question for each service**

| Question | Service |
|---|---|
| Is someone attacking, or using a stolen key? | Amazon GuardDuty |
| Is there personal data in my buckets? | Amazon Macie |
| Do my servers, images or functions have a known vulnerability? | Amazon Inspector |
| Where do I see everything, and how do I compare with a standard? | AWS Security Hub |
| What was the cause of this alert? | Amazon Detective |
| **Who** made this call, and when? | AWS CloudTrail |
| **How** is this resource configured, and how was it before? | AWS Config |
| How is it **working** now: CPU, errors, logs? | Amazon CloudWatch |
| Where is the compliance report of AWS, for the auditor? | AWS Artifact |

Each result is a **finding**. The documentation of today calls the part of Security Hub that checks standards **Security Hub CSPM**. The exam says only Security Hub.

**Find and act**

These services detect. They do not repair. To act, a rule in Amazon EventBridge sends the finding to a topic, or to an AWS Lambda function. AWS Config can also start a correction through AWS Systems Manager.

**Clues in the exam**

- "Sensitive data", "credit cards", "in Amazon S3": Macie.
- "Malicious IP address", "unusual behavior", "cryptocurrency": GuardDuty.
- "CVE", "unpatched", "network exposure": Inspector.
- "Must detect resources that do not follow the rule": AWS Config.
- "Audit the API calls": CloudTrail.

**Same decision, other systems**

- A clinic that receives documents in a bucket: Macie.
- A company with 50 accounts and one security team: Security Hub.
- An application in containers: Inspector on the images in Amazon ECR.

**Where it goes wrong**

Every finding sends an email, and the team stops reading. The lab keeps only what is serious.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html',
        quote:
          'Amazon GuardDuty is a threat detection service that continuously monitors, analyzes, and processes AWS data sources and logs in your AWS environment.',
      },
      {
        url: 'https://docs.aws.amazon.com/config/latest/developerguide/WhatIsConfig.html',
        quote:
          'AWS Config provides a detailed view of the configuration of AWS resources in your AWS account.',
      },
    ],
    probe: ['find-personal-data-in-s3', 'strange-api-calls'],
    lab: 'detect-1',
    practice: [
      'old-packages-on-servers',
      'who-deleted-the-bucket',
      'rule-for-public-buckets',
    ],
    cards: [
      'macie-or-inspector',
      'cloudtrail-or-config',
      'security-hub-use',
      'detective-use',
    ],
  },
  {
    id: 'keys-and-secrets',
    tasks: ['1.3'],
    title: 'Keys, certificates and secrets',
    note: `**The system**

The shop protects data in two moments, and has passwords to keep.

\`\`\`
customer ==== TLS, certificate from ACM ====> load balancer
                                                   |
                                               web server
                                                |       |
                   password, from Secrets Manager       |
                                                v       v
                                         database      S3 bucket
                                              \\         /
                                         encrypted with AWS KMS
\`\`\`

- **In transit**: the data travels, protected by TLS and a certificate.
- **At rest**: the data is on a disk, encrypted with a key.

**Two permissions, not one**

To read an object encrypted with AWS KMS, a role needs \`s3:GetObject\` on the object **and** \`kms:Decrypt\` on the key. The key has its own **key policy**.

**Which key**

| Key | Control | Use |
|---|---|---|
| S3 managed (SSE-S3) | None, and no cost | The default of Amazon S3 |
| AWS managed key | You see its use, and cannot change its policy | Simple encryption, one account |
| Customer managed key | Policy, rotation, other accounts | Audit, control and sharing |
| AWS CloudHSM | Hardware that only you use | Rules that ask for it |

**How to decide**

| Need | Use |
|---|---|
| Password that changes by itself | AWS Secrets Manager |
| Configuration, or a simple secret at no cost | Parameter Store, of AWS Systems Manager |
| A public certificate that renews by itself | AWS Certificate Manager (ACM), validated by DNS |
| The same key in two Regions | A multi-Region key in AWS KMS |
| Fewer calls to AWS KMS from Amazon S3 | S3 Bucket Keys |

**Clues in the exam**

- "Rotate the credentials automatically": Secrets Manager.
- "Control who uses the key", "audit": customer managed key.
- "Encrypt a database that exists": copy its snapshot with a key, and restore.
- "FIPS 140 Level 3, single-tenant": CloudHSM.
- "Accept only HTTPS" in a bucket: deny when \`aws:SecureTransport\` is false.

**Same decision, other systems**

- A clinic that must prove who opened each record: customer managed key, with CloudTrail.
- A site with one domain and a load balancer: a certificate of ACM.
- An application with a password in its code: Secrets Manager.

**Where it goes wrong**

The role can read the bucket, and gets AccessDenied. The error does not say that it comes from the key. The lab is this one.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/kms/latest/developerguide/key-policies.html',
        quote:
          'You can also use IAM policies and grants to control access to the KMS key, but every KMS key must have a key policy.',
      },
      {
        url: 'https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html',
        quote:
          'Secrets Manager helps you improve your security posture, because you no longer need hard-coded credentials in application source code.',
      },
    ],
    probe: ['audit-and-control-s3-key', 'database-password-rotation'],
    lab: 'kms-1',
    practice: [
      'encrypt-existing-database',
      'certificate-renews-alone',
      'same-key-two-regions',
    ],
    cards: [
      'kms-decrypt-permission',
      'bucket-key-cost',
      'secret-or-parameter',
      'cloudhsm-use',
    ],
  },
  {
    id: 'connect-networks',
    tasks: ['1.2', '3.4', '4.4'],
    title: 'VPN, Direct Connect, peering and Transit Gateway',
    note: `**The system**

The shop now has several VPCs, an office and a data center. A VPC talks to nobody until someone connects it.

\`\`\`
VPC orders ---+
VPC reports --+-- transit gateway --+-- VPN over the internet --> office
VPC payments -+                     +-- Direct Connect ---------> data center
\`\`\`

**Between VPCs**

| Need | Use |
|---|---|
| Two or three VPCs, at the lowest cost | VPC peering |
| Many VPCs, and the data center too | AWS Transit Gateway |
| Offer **one service**, and not the whole network | AWS PrivateLink |
| Accounts that use the same subnets | VPC sharing, with AWS RAM |

Peering is **not transitive**: if A talks to B, and B to C, A does not reach C. Peering and Transit Gateway need address ranges that do not overlap. PrivateLink works even when they do.

**To the company**

| | Site-to-Site VPN | Direct Connect |
|---|---|---|
| Path | The internet | A private cable |
| Ready in | Minutes or hours | Weeks or months |
| Encrypted | Yes | Not by default |
| Bandwidth | 1.25 Gbps for a standard tunnel | Up to 100 or 400 Gbps, and steady |
| Cost | Low | Higher, with a lower price per GB |

**AWS Client VPN** is for people with a laptop. **Direct Connect gateway** reaches VPCs in several Regions with one connection.

**How to decide**

1. Is it needed now, or is it cheap and temporary? VPN.
2. Does it need steady bandwidth, or move a lot of data every day? Direct Connect.
3. Must it survive a failure? Direct Connect with a VPN as backup, or two Direct Connect connections in different places.
4. Must it be private **and** encrypted? A VPN over Direct Connect, or MACsec.

**Each connection needs a route**

A connection only makes the path possible. The route table of **each side** has to send the traffic there, and the security groups have to accept it.

**Clues in the exam**

- "Hub", "hundreds of VPCs", "simplify": Transit Gateway.
- "Consistent network performance": Direct Connect.
- "Expose the service to customers, with no access to the VPC": PrivateLink with a Network Load Balancer.

**Same decision, other systems**

- A bank that copies terabytes each night: Direct Connect.
- A company that sells an API to other AWS customers: PrivateLink.
- A store that opens next week: VPN.

**Where it goes wrong**

Someone asks for the peering connection, and nobody accepts it. Or it is active, and only one side has a route. The lab starts at the request.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/vpc/latest/tgw/what-is-transit-gateway.html',
        quote:
          'AWS Transit Gateway is a network transit hub used to interconnect virtual private clouds (VPCs) and on-premises networks.',
      },
      {
        url: 'https://docs.aws.amazon.com/vpc/latest/peering/what-is-vpc-peering.html',
        quote:
          'A VPC peering connection is a networking connection between two VPCs that enables you to route traffic between them using private IPv4 addresses or IPv6 addresses.',
      },
    ],
    probe: ['many-vpcs-and-office', 'office-connection-this-week'],
    lab: 'net-2',
    practice: [
      'steady-private-bandwidth',
      'one-service-many-customers',
      'two-vpcs-lowest-cost',
    ],
    cards: [
      'peering-not-transitive',
      'direct-connect-encryption',
      'client-or-site-vpn',
      'vpn-as-backup',
    ],
  },
  {
    id: 'streams-and-data-lake',
    tasks: ['3.5'],
    title: 'Streams and data lakes',
    note: `**The system**

The shop wants to know what customers do. Each click is a small record, and there are thousands per second.

\`\`\`
clicks --> Kinesis Data Streams --+--> application: popular now
                                  |
                                  +--> Data Firehose --> S3 (data lake)
                                                          |
                                         Glue: catalog, and CSV to Parquet
                                                          |
                                         Athena: SQL --> Quick Sight: charts
\`\`\`

A **data lake** is a bucket with the data of the whole company, and a catalog that says what is in it.

**Collect**

| Need | Use |
|---|---|
| Several applications read, in real time, and can read again | Amazon Kinesis Data Streams |
| Only deliver to S3, Redshift or OpenSearch, with no code | Amazon Data Firehose |
| An application that already uses Apache Kafka | Amazon MSK |
| Calculate over the stream, such as an average by minute | Amazon Managed Service for Apache Flink |

A provisioned stream is made of **shards**. Each one takes 1 MB per second in and gives 2 MB per second out. Records stay for 24 hours by default, and for up to 365 days. In on-demand mode, AWS sets the shards.

**Prepare and ask**

| Need | Use |
|---|---|
| Discover, clean and convert data, with no servers | AWS Glue |
| Hadoop or Spark, with control of the cluster | Amazon EMR |
| SQL over files in S3, now and then | Amazon Athena |
| A data warehouse, with complex and constant queries | Amazon Redshift |
| Search in text and logs | Amazon OpenSearch Service |
| Charts for people | Amazon Quick Sight, called QuickSight in the exam |
| Permission by column and row | AWS Lake Formation |

**Pay less in Athena**

Athena charges for the data that it reads. A **columnar format**, such as Parquet, reads only the columns of the query. **Partitions**, such as by day, read only the days of the query.

**Clues in the exam**

- "Near real time", "load into S3", "least overhead": Firehose.
- "Replay", "several consumers", "order": Kinesis Data Streams.
- "Ad hoc queries", "in S3", "serverless": Athena.
- "Convert CSV to Parquet": Glue.

**Same decision, other systems**

- Sensors of a factory, with an alarm in seconds: Data Streams and Flink.
- Logs that are read once a month: Firehose, S3 and Athena.
- Sales reports of ten years, all day long: Redshift.

**Where it goes wrong**

The reader stops for a weekend, and the data expires before it returns. The lab starts on that Monday.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/streams/latest/dev/introduction.html',
        quote:
          'You can use Amazon Kinesis Data Streams to collect and process large streams of data records in real time.',
      },
      {
        url: 'https://docs.aws.amazon.com/athena/latest/ug/what-is.html',
        quote:
          'Amazon Athena is an interactive query service that makes it easy to analyze data directly in Amazon Simple Storage Service (Amazon S3) using standard SQL .',
      },
    ],
    probe: ['many-readers-same-stream', 'query-files-with-sql'],
    lab: 'stream-1',
    practice: [
      'stream-to-s3-no-code',
      'cheaper-athena-queries',
      'columns-hidden-by-team',
    ],
    cards: [
      'shard-throughput',
      'stream-retention',
      'firehose-or-streams',
      'athena-or-redshift',
    ],
  },
  {
    id: 'watch-the-bill',
    tasks: ['4.1', '4.2', '4.3', '4.4'],
    title: 'Budgets, Cost Explorer and cost tags',
    note: `**The system**

The other topics made each part of the shop cheaper. This one answers who spends, on what, and who is told.

\`\`\`
resources with tag project=shop, project=reports
        |
        v
   the bill --+--> Cost Explorer: what happened, and why
              +--> Budgets: tell me before the limit
              +--> Anomaly Detection: tell me if it is strange
              +--> Cost and Usage Reports: every line, in S3
\`\`\`

**One question for each tool**

| Question | Tool |
|---|---|
| What did I spend, by service, account or tag? What is the forecast? | AWS Cost Explorer |
| Will I pass the limit this month? | AWS Budgets |
| Is there a cost that nobody expected? | AWS Cost Anomaly Detection |
| Can I see every line, and query it with SQL? | AWS Cost and Usage Reports, with Athena |
| Are my servers the right size? | AWS Compute Optimizer |
| What will a new system cost? | AWS Pricing Calculator |
| Which project pays for it? | Cost allocation tags |

A cost allocation tag has two steps: put the **tag** on the resource, and **activate** it in the billing console. It does not work for the past, unless you ask for a backfill.

**Where the money goes, by topic**

| Waste | Repair |
|---|---|
| Old data in S3 Standard | Lifecycle rules, Intelligent-Tiering |
| gp2 disks made large to get IOPS | gp3 |
| Disks and snapshots with no owner | Delete, or Amazon Data Lifecycle Manager |
| Steady servers at On-Demand price | Savings Plans |
| Work that can stop, at On-Demand price | Spot |
| Traffic to S3 and DynamoDB through a NAT gateway | Gateway endpoints, with no charge |
| Traffic between zones or Regions | Keep together what talks a lot |
| Downloads from S3 to the internet | CloudFront |

**Clues in the exam**

- "Alert when the **forecast** passes": Budgets.
- "Stop new instances when the limit is reached": a budget action.
- "Analyze the last 12 months": Cost Explorer.
- "Most granular", "Athena": Cost and Usage Reports.

**Same decision, other systems**

- A university with a project for each teacher: tags and one budget for each.
- A company with 20 accounts: one bill, and shared discounts.
- A startup that forgot a large server on: Anomaly Detection.

**Where it goes wrong**

The warning only arrives when the money is spent, and part of the bill has no owner. The lab repairs both.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html',
        quote:
          'You can choose to be alerted for both actual (after accruing) and forecasted (before accruing) spends.',
      },
      {
        url: 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html',
        quote:
          'You must activate both types of tags separately before they can appear in Cost Explorer or on a cost allocation report.',
      },
    ],
    probe: ['warn-before-overspend', 'cost-by-project'],
    lab: 'cost-1',
    practice: [
      'servers-too-large',
      'one-bill-many-accounts',
      'most-detailed-report',
    ],
    cards: [
      'budget-or-explorer',
      'cost-tag-activation',
      'budget-action-use',
      'anomaly-detection-use',
    ],
  },
  {
    id: 'move-to-aws',
    tasks: ['3.5', '4.1', '4.3'],
    title: 'Migration to AWS',
    note: `**The system**

The first shop was in a data center. It moves to AWS while customers keep buying. Each kind of thing has its own way.

\`\`\`
data center                                    AWS
servers     --- MGN: copies the disks -------> EC2 instances
database    --- DMS: copy, then changes -----> Aurora
files       --- DataSync --------------------> S3, EFS, FSx
partners    --- SFTP: Transfer Family -------> S3
\`\`\`

**How to decide**

| What moves | Use |
|---|---|
| Servers, as they are | AWS Application Migration Service (MGN) |
| A database, with little downtime | AWS Database Migration Service (AWS DMS) |
| The schema, to **another** engine | DMS Schema Conversion, or AWS Schema Conversion Tool |
| Files, over the network, once or on a schedule | AWS DataSync |
| Files that partners send by SFTP or FTPS | AWS Transfer Family |
| Applications that stay, with their data in AWS | AWS Storage Gateway |
| Too much data for the network | A device, by truck |

**Same engine or another**

- Oracle to Oracle, or MySQL to Aurora MySQL: only DMS, or the tools of the database.
- Oracle to Aurora PostgreSQL: first **convert the schema**, and then DMS moves the data.

**Change data capture (CDC)** keeps applying what changes in the source after the full copy. The application stops for only some minutes, on the day of the switch.

**Do the calculation**

100 TB over 1 Gbps, with 80% of it in use, takes about **12 days**. Over 100 Mbps, it takes about 4 months. In questions, this is where **AWS Snowball Edge** comes in. It is no longer available to new customers. The documentation of today points to DataSync, and to AWS Data Transfer Terminal, but the exam may still have it.

**Clues in the exam**

- "Lift and shift", "rehost": MGN.
- "Minimal downtime", "ongoing changes": DMS with CDC.
- "Limited bandwidth", "petabytes", "in two weeks": Snowball Edge.
- "Partners keep using SFTP": Transfer Family.

**Same decision, other systems**

- A studio with 500 TB of videos and a slow connection: a device.
- A company that copies new files every night: DataSync on a schedule.
- An old server that nobody knows how to install again: MGN.

**Where it goes wrong**

The task copies what exists and stops. The orders of that day stay behind. The lab repairs the task before it runs.`,
    sources: [
      {
        url: 'https://docs.aws.amazon.com/dms/latest/userguide/Welcome.html',
        quote:
          'AWS Database Migration Service (AWS DMS) is a cloud service that makes it possible to migrate relational databases, data warehouses, NoSQL databases, and other types of data stores.',
      },
      {
        url: 'https://docs.aws.amazon.com/datasync/latest/userguide/what-is-datasync.html',
        quote:
          'AWS DataSync is a secure, reliable, high‐speed file transfer service that helps you quickly and easily transfer your file or object data to, from, and between AWS storage services.',
      },
    ],
    probe: ['oracle-to-aurora-no-stop', 'files-over-the-network'],
    lab: 'dms-1',
    practice: [
      'servers-as-they-are',
      'partners-send-by-sftp',
      'days-to-move-the-data',
    ],
    cards: [
      'dms-full-load-cdc',
      'schema-conversion-use',
      'datasync-or-gateway',
      'rehost-or-replatform',
    ],
  },
];
