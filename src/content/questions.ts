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
];
