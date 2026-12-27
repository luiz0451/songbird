import {readNetwork} from '../infra/network.ts';
import type {Destination, Via} from '../infra/path.ts';
import {
  policyDocument,
  putFile,
  putQueue,
  putRole,
  removeVpc,
  runInstance,
} from './kit.ts';
import type {Check, Lab} from './lab.ts';
import {putStack, stackResource} from './stack.ts';

const VPC = 'shop';
const ROLE = 'shop-worker';
const ORDERS = 'orders';
const PHOTO = {Bucket: 'photos', Key: 'teapot.jpg', Body: 'a teapot\n'};

const TEMPLATE = `# The bucket, the queue and the worker are not here, only the network.
Resources:
  Vpc:
    Type: AWS::EC2::VPC
    Properties:
      CidrBlock: 10.0.0.0/16
      # An endpoint with private DNS needs both.
      EnableDnsSupport: true
      EnableDnsHostnames: true
      Tags: [{Key: Name, Value: shop}]

  PublicSubnet:
    Type: AWS::EC2::Subnet
    Properties:
      VpcId: !Ref Vpc
      CidrBlock: 10.0.1.0/24
      Tags: [{Key: Name, Value: public}]

  # The worker lives here.
  PrivateSubnet:
    Type: AWS::EC2::Subnet
    Properties:
      VpcId: !Ref Vpc
      CidrBlock: 10.0.2.0/24
      Tags: [{Key: Name, Value: private}]

  # The way out of the public subnet.
  InternetGateway:
    Type: AWS::EC2::InternetGateway
  InternetAttachment:
    Type: AWS::EC2::VPCGatewayAttachment
    Properties:
      VpcId: !Ref Vpc
      InternetGatewayId: !Ref InternetGateway
  PublicRoutes:
    Type: AWS::EC2::RouteTable
    Properties:
      VpcId: !Ref Vpc
  PublicToInternet:
    Type: AWS::EC2::Route
    DependsOn: InternetAttachment
    Properties:
      RouteTableId: !Ref PublicRoutes
      DestinationCidrBlock: 0.0.0.0/0
      GatewayId: !Ref InternetGateway
  PublicSubnetRoutes:
    Type: AWS::EC2::SubnetRouteTableAssociation
    Properties:
      SubnetId: !Ref PublicSubnet
      RouteTableId: !Ref PublicRoutes

  # The way out of the private subnet.
  NatAddress:
    Type: AWS::EC2::EIP
    Properties:
      Domain: vpc
  NatGateway:
    Type: AWS::EC2::NatGateway
    Properties:
      SubnetId: !Ref PublicSubnet
      AllocationId: !GetAtt NatAddress.AllocationId
  PrivateRoutes:
    Type: AWS::EC2::RouteTable
    Properties:
      VpcId: !Ref Vpc
  PrivateToInternet:
    Type: AWS::EC2::Route
    Properties:
      RouteTableId: !Ref PrivateRoutes
      DestinationCidrBlock: 0.0.0.0/0
      NatGatewayId: !Ref NatGateway
  PrivateSubnetRoutes:
    Type: AWS::EC2::SubnetRouteTableAssociation
    Properties:
      SubnetId: !Ref PrivateSubnet
      RouteTableId: !Ref PrivateRoutes

  PhotosEndpoint:
    Type: AWS::EC2::VPCEndpoint
    Properties:
      VpcId: !Ref Vpc
      VpcEndpointType: Gateway
      ServiceName: !Sub com.amazonaws.\${AWS::Region}.s3
      RouteTableIds: [!Ref PublicRoutes]
`;

/** Reads the configuration, since Floci does not route by it. */
function expectPath(name: string, to: Destination, via: Via): Check {
  return {
    name,
    async passes(aws) {
      const worker = (await readNetwork(aws)).find(
        item => item.kind === 'subnet' && item.name === 'private',
      );
      return (
        worker?.kind === 'subnet' &&
        worker.paths.some(path => path.to === to && path.via === via)
      );
    },
  };
}

export const SHOP_2: Lab = {
  id: 'shop-2',
  domain: 'cost',
  title: 'The shop that pays to read its own photos',
  brief: `The shop grew. A **worker** in a private subnet takes orders from the **orders** queue, reads large photos from the **photos** bucket, and asks a supplier on the internet for stock.

Everything leaves through the NAT gateway, which charges for each gigabyte. Someone created a gateway endpoint for Amazon S3, and the bill did not change.

1. Photos must reach S3 with **no charge** for the path.
2. Orders must reach Amazon SQS over **private addresses**, without the NAT gateway.
3. The worker must still reach the supplier.

Press **d** to see the path of each kind of traffic, and **t** to repair it with the AWS CLI, or **e** to repair its CloudFormation template. The paths are calculated from your configuration: Floci stores routes and endpoints, but does not send traffic by them. It also does not list the route that AWS adds for a gateway endpoint.`,
  startCommand:
    "aws ec2 describe-vpc-endpoints --query 'VpcEndpoints[].[VpcEndpointId,ServiceName,RouteTableIds]'",
  hint: `A gateway endpoint works through route tables. Compare the one it is in with the one of the private subnet:

\`aws ec2 describe-route-tables --query 'RouteTables[].[RouteTableId,Associations[].SubnetId]'\`

\`aws ec2 modify-vpc-endpoint --vpc-endpoint-id ID --add-route-table-ids ID\`

SQS has no gateway endpoint. It needs the other type, which lives in a subnet:

\`aws ec2 create-vpc-endpoint --vpc-endpoint-type Interface --private-dns-enabled --service-name com.amazonaws.us-east-1.sqs --vpc-id ID --subnet-ids ID\``,
  lesson: `The endpoint was only in the route table of the public subnet. A gateway endpoint serves **the route tables you select**, and nothing warns about the others.

The SQS endpoint is a network interface with a private address. Private DNS makes the usual name of SQS lead to it, so the code of the worker does not change. In AWS, its security group must also allow HTTPS from the worker.

The NAT gateway stays, now only for the supplier. On the exam, "private subnet, S3, lowest cost" points to a gateway endpoint.`,
  docUrl:
    'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html',
  template: TEMPLATE,
  checks: [
    expectPath(
      'Photos go through the gateway endpoint',
      'S3',
      'gateway endpoint',
    ),
    expectPath(
      'Orders go through an interface endpoint',
      'SQS',
      'interface endpoint',
    ),
    expectPath('The worker reaches the supplier', 'internet', 'NAT gateway'),
  ],
  async setup(aws) {
    await removeVpc(aws, VPC);
    await putFile(aws, PHOTO);
    await putQueue(aws, ORDERS);
    await putRole(aws, ROLE, {
      worker: policyDocument(
        {
          Effect: 'Allow',
          Action: 's3:GetObject',
          Resource: `arn:aws:s3:::${PHOTO.Bucket}/*`,
        },
        {
          Effect: 'Allow',
          Action: ['sqs:ReceiveMessage', 'sqs:DeleteMessage'],
          Resource: `arn:aws:sqs:us-east-1:${aws.accountId}:${ORDERS}`,
        },
      ),
    });
    await putStack(aws, TEMPLATE);
    const subnetId = await stackResource(aws, 'PrivateSubnet');
    await runInstance(aws, {name: 'worker', subnetId, roleName: ROLE});
  },
  async teardown(aws) {
    await removeVpc(aws, VPC);
  },
};
