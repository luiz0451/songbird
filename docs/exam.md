# What the SAA-C03 exam asks

From the [exam guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html),
version 1.1, October 29, 2026. The domains, weights and tasks are from AWS. The
decisions, clues and order of topics are a reading of the guide by this project.

## Format

|              |                                                                      |
| ------------ | -------------------------------------------------------------------- |
| Questions    | 65: 50 count for the score, 15 do not and are not marked             |
| Time         | 130 minutes                                                          |
| Types        | One right of four, or two or more right of five or more              |
| Score        | 100 to 1,000. Passes with 720, over the whole exam and not by domain |
| Wrong answer | Same as blank, so answer everything                                  |

## Tasks

### 1. Design Secure Architectures, 30%

| Task                           | Decision in the questions                      | Concepts                                                                                                                                                         | Topics           |
| ------------------------------ | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 1.1 Access to AWS resources    | Who asks, and with which identity              | Role, trust policy, external ID, resource policy, SCP, permissions boundary, federation, IAM Identity Center, MFA, root user, shared responsibility              | 2, 3, 4          |
| 1.2 Workloads and applications | What stops this traffic or this attack         | Security group and network ACL, public and private subnet, endpoints, AWS WAF, AWS Shield, Amazon Cognito, AWS Secrets Manager, GuardDuty, Macie, Inspector, VPN | 1, 4, 15, 16, 18 |
| 1.3 Data security              | Who holds the key, and how long the data stays | AWS KMS key types and key policy, rotation, ACM, S3 Object Lock, versioning, backup and replication                                                              | 9, 17            |

### 2. Design Resilient Architectures, 26%

| Task                                    | Decision in the questions                                      | Concepts                                                                                                                       | Topics        |
| --------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| 2.1 Scalable and loosely coupled        | What goes between two parts so that one can fail or grow alone | Queue, topic, event bus, workflow, API Gateway, stateless, containers, serverless, cache, read replica                         | 7, 10, 11, 14 |
| 2.2 Highly available and fault tolerant | What still works after losing an instance, a zone or a Region  | Multi-AZ, failover, RPO and RTO, the four DR strategies, Route 53 policies, RDS Proxy, quotas, immutable infrastructure, X-Ray | 7, 9, 13      |

### 3. Design High-Performing Architectures, 24%

| Task                                  | Decision in the questions                            | Concepts                                                                                                         | Topics        |
| ------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------- |
| 3.1 Storage                           | Object, file or block, and how fast                  | S3 prefixes, multipart upload, EBS volume types, EFS, FSx family, Storage Gateway                                | 5, 6          |
| 3.2 Compute                           | What runs it, and which metric makes it grow         | Instance families, Auto Scaling policies, Lambda memory and concurrency, Fargate, AWS Batch, EMR                 | 11, 12        |
| 3.3 Databases                         | Which engine, and what takes the reads off it        | Relational and key-value, Aurora, DynamoDB capacity, DAX, ElastiCache, read replica, RDS Proxy, Provisioned IOPS | 7, 8          |
| 3.4 Networks                          | The shortest path to the user, or to the data center | CloudFront, Global Accelerator, ALB, NLB, PrivateLink, Direct Connect, VPN, IP addressing                        | 1, 13, 14, 18 |
| 3.5 Data ingestion and transformation | Stream or batch, and who transforms it               | Kinesis, Firehose, Glue, Athena, Lake Formation, EMR, DataSync, columnar formats                                 | 19, 21        |

### 4. Design Cost-Optimized Architectures, 20%

| Task          | Decision in the questions                      | Concepts                                                                                                   | Topics         |
| ------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------- |
| 4.1 Storage   | How often it is read, and how long it can wait | S3 storage classes, lifecycle, Intelligent-Tiering, Requester Pays, EBS types, backup, transfer services   | 5, 6, 20, 21   |
| 4.2 Compute   | Steady, variable or can be interrupted         | On-Demand, Reserved Instances, Savings Plans, Spot, hibernation, Lambda, load balancer types               | 11, 12, 13, 20 |
| 4.3 Databases | Capacity that is always on, or paid by use     | On-demand and provisioned capacity, Aurora Serverless, cache, snapshots and retention, migration of engine | 7, 8, 20, 21   |
| 4.4 Networks  | Which path charges for each gigabyte           | NAT gateway, endpoints, transfer between zones and Regions, peering, Transit Gateway, CDN                  | 1, 14, 18, 20  |

## The words that decide

| In the question                       | Looks for                                         |
| ------------------------------------- | ------------------------------------------------- |
| LEAST operational overhead            | The managed or serverless service                 |
| MOST cost-effective                   | The cheapest that still meets every requirement   |
| Highly available                      | More than one Availability Zone                   |
| Disaster recovery with an RPO and RTO | The cheapest strategy that fits both numbers      |
| Decouple, spikes, no lost messages    | A queue                                           |
| Without changing the application      | A compatible service, or something in front of it |
| Can be interrupted                    | Spot Instances                                    |
| Unpredictable access pattern          | S3 Intelligent-Tiering, or on-demand capacity     |
| Must not cross the internet           | A VPC endpoint, or Direct Connect                 |

## Topics

Each one has a note, questions, a lab and cards. The number is the one in the
tables above.

| #   | Topic                                            | Tasks              | Done |
| --- | ------------------------------------------------ | ------------------ | ---- |
| 1   | VPC endpoint or NAT gateway                      | 1.2, 3.4, 4.4      | yes  |
| 2   | Access from another account                      | 1.1                | yes  |
| 3   | AWS Organizations and SCPs                       | 1.1                | yes  |
| 4   | Federation, root user and MFA                    | 1.1, 1.2           | yes  |
| 5   | S3 storage classes, lifecycle and performance    | 3.1, 4.1           | yes  |
| 6   | EBS, EFS, FSx and hybrid storage                 | 3.1, 4.1           | yes  |
| 7   | RDS Multi-AZ, read replicas and Aurora           | 2.1, 2.2, 3.3, 4.3 | yes  |
| 8   | DynamoDB and caches                              | 3.3, 4.3           | yes  |
| 9   | Disaster recovery and backup                     | 1.3, 2.2           | yes  |
| 10  | Queue, topic, event bus or workflow              | 2.1                | yes  |
| 11  | Lambda and containers                            | 2.1, 3.2, 4.2      | yes  |
| 12  | EC2 Auto Scaling and purchase options            | 3.2, 4.2           | yes  |
| 13  | Load balancers and Route 53                      | 2.2, 3.4, 4.2      | yes  |
| 14  | CloudFront and Global Accelerator                | 2.1, 3.4, 4.4      | yes  |
| 15  | Security groups, network ACLs, WAF and Shield    | 1.2                | yes  |
| 16  | GuardDuty, Macie, Inspector and Security Hub     | 1.2                | yes  |
| 17  | Encryption, keys, certificates and secrets       | 1.3                | yes  |
| 18  | VPN, Direct Connect, peering and Transit Gateway | 1.2, 3.4, 4.4      | yes  |
| 19  | Streams and data lakes                           | 3.5                | yes  |
| 20  | Budgets, Cost Explorer and cost tags             | 4.1, 4.2, 4.3, 4.4 | yes  |
| 21  | Migration of servers, databases and files        | 3.5, 4.1, 4.3      | yes  |

## Blocks

The topics are studied in four blocks. Each one ends with a lab that joins them.

| Block                       | Topics   | Lab                | What it joins                                                     |
| --------------------------- | -------- | ------------------ | ----------------------------------------------------------------- |
| Access and accounts         | 1 to 4   | `join-access`      | Role between accounts, SCP, gateway endpoint, federation          |
| Data                        | 5 to 9   | `join-data`        | Point-in-time recovery, versioning, storage class, encrypted disk |
| Applications                | 10 to 14 | `join-application` | Alias to CloudFront, Auto Scaling, topic, queue, function         |
| Security, networks and cost | 15 to 21 | `join-operations`  | Peering routes, security group, KMS key, stream, budget           |

`join-data` has no RDS database, which is a container that takes some seconds to
start. `join-operations` has no migration.
