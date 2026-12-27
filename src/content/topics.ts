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
];
