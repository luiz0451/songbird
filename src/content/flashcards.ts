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
];
