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
];
