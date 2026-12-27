/** Pieces to write a lab with. Nothing here knows a lab. */
import {
  AllocateAddressCommand,
  AssociateRouteTableCommand,
  AttachInternetGatewayCommand,
  CreateInternetGatewayCommand,
  CreateNatGatewayCommand,
  CreateRouteCommand,
  CreateRouteTableCommand,
  CreateSubnetCommand,
  CreateVpcCommand,
  DeleteInternetGatewayCommand,
  DeleteNatGatewayCommand,
  DeleteRouteTableCommand,
  DeleteSubnetCommand,
  DeleteVpcCommand,
  DeleteVpcEndpointsCommand,
  DescribeInstancesCommand,
  DescribeInternetGatewaysCommand,
  DescribeNatGatewaysCommand,
  DescribeRouteTablesCommand,
  DescribeSubnetsCommand,
  DescribeVpcEndpointsCommand,
  DescribeVpcsCommand,
  DetachInternetGatewayCommand,
  DisassociateRouteTableCommand,
  ModifyVpcAttributeCommand,
  ReleaseAddressCommand,
  RunInstancesCommand,
  TerminateInstancesCommand,
  waitUntilInstanceTerminated,
  type ResourceType,
} from '@aws-sdk/client-ec2';
import {
  AddRoleToInstanceProfileCommand,
  CreateInstanceProfileCommand,
  CreateRoleCommand,
  DeleteRoleCommand,
  DeleteRolePolicyCommand,
  DetachRolePolicyCommand,
  ListAttachedRolePoliciesCommand,
  EntityAlreadyExistsException,
  ListInstanceProfilesForRoleCommand,
  ListRolePoliciesCommand,
  RemoveRoleFromInstanceProfileCommand,
  NoSuchEntityException,
  PutRolePolicyCommand,
} from '@aws-sdk/client-iam';
import {
  CreateBucketCommand,
  DeleteBucketPolicyCommand,
  GetObjectCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import {
  CreateQueueCommand,
  DeleteMessageCommand,
  GetQueueUrlCommand,
  PurgeQueueCommand,
  ReceiveMessageCommand,
  SetQueueAttributesCommand,
} from '@aws-sdk/client-sqs';
import type {Aws} from '../floci/aws.ts';
import type {Check} from './lab.ts';

export interface Statement {
  Effect: 'Allow' | 'Deny';
  Action: string | readonly string[];
  Resource?: string | readonly string[];
  Principal?: Readonly<Record<string, string>>;
  Condition?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

export interface StoredFile {
  Bucket: string;
  Key: string;
  Body: string;
}

export function policyDocument(...statements: readonly Statement[]): string {
  return JSON.stringify({Version: '2012-10-17', Statement: statements});
}

export async function removeRole({iam}: Aws, RoleName: string): Promise<void> {
  try {
    const [attached, inline, profiles] = await Promise.all([
      iam.send(new ListAttachedRolePoliciesCommand({RoleName})),
      iam.send(new ListRolePoliciesCommand({RoleName})),
      iam.send(new ListInstanceProfilesForRoleCommand({RoleName})),
    ]);
    await Promise.all([
      ...(attached.AttachedPolicies ?? []).map(({PolicyArn}) =>
        iam.send(new DetachRolePolicyCommand({RoleName, PolicyArn})),
      ),
      ...(inline.PolicyNames ?? []).map(PolicyName =>
        iam.send(new DeleteRolePolicyCommand({RoleName, PolicyName})),
      ),
      ...(profiles.InstanceProfiles ?? []).map(({InstanceProfileName}) =>
        iam.send(
          new RemoveRoleFromInstanceProfileCommand({
            RoleName,
            InstanceProfileName,
          }),
        ),
      ),
    ]);
    await iam.send(new DeleteRoleCommand({RoleName}));
  } catch (error) {
    if (!(error instanceof NoSuchEntityException)) throw error;
  }
}

/** Replaces the role. The checks can assume it. */
export async function putRole(
  aws: Aws,
  RoleName: string,
  inlinePolicies: Readonly<Record<string, string>>,
): Promise<void> {
  await removeRole(aws, RoleName);
  await aws.iam.send(
    new CreateRoleCommand({
      RoleName,
      AssumeRolePolicyDocument: policyDocument({
        Effect: 'Allow',
        Principal: {AWS: `arn:aws:iam::${aws.accountId}:root`},
        Action: 'sts:AssumeRole',
      }),
    }),
  );
  for (const [PolicyName, PolicyDocument] of Object.entries(inlinePolicies)) {
    await aws.iam.send(
      new PutRolePolicyCommand({RoleName, PolicyName, PolicyDocument}),
    );
  }
}

/** Puts the file in its bucket, which ends with no bucket policy. */
export async function putFile({s3}: Aws, file: StoredFile): Promise<void> {
  const {Bucket} = file;
  await s3.send(new CreateBucketCommand({Bucket}));
  await s3.send(new DeleteBucketPolicyCommand({Bucket}));
  await s3.send(new PutObjectCommand(file));
}

export async function readFile(
  s3: S3Client,
  {Bucket, Key}: Pick<StoredFile, 'Bucket' | 'Key'>,
): Promise<void> {
  const {Body} = await s3.send(new GetObjectCommand({Bucket, Key}));
  // An unread body keeps the connection, and the process, open.
  await Body?.transformToByteArray();
}

const DENIALS = new Set([
  'AccessDenied',
  'AccessDeniedException',
  'UnauthorizedOperation',
]);

/** Only a denial counts as "not allowed". Any other error is a broken lab. */
async function isAllowed(request: Promise<unknown>): Promise<boolean> {
  try {
    await request;
    return true;
  } catch (error) {
    if (error instanceof Error && DENIALS.has(error.name)) return false;
    throw error;
  }
}

/** A check that makes a request and looks at whether AWS lets it through. */
export function expectAccess(
  name: string,
  expected: 'allowed' | 'denied',
  request: (aws: Aws) => Promise<unknown>,
): Check {
  return {
    name,
    async passes(aws) {
      const allowed = await isAllowed(request(aws));
      return allowed === (expected === 'allowed');
    },
  };
}

/** The endpoints, and the NAT gateways with their addresses. */
async function removeWaysOut(ec2: Aws['ec2'], VpcId: string): Promise<void> {
  const Filters = [{Name: 'vpc-id', Values: [VpcId]}];
  const [{VpcEndpoints = []}, {NatGateways = []}] = await Promise.all([
    ec2.send(new DescribeVpcEndpointsCommand({Filters})),
    ec2.send(new DescribeNatGatewaysCommand({Filter: Filters})),
  ]);
  const VpcEndpointIds = VpcEndpoints.flatMap(
    ({VpcEndpointId}) => VpcEndpointId ?? [],
  );
  if (VpcEndpointIds.length) {
    await ec2.send(new DeleteVpcEndpointsCommand({VpcEndpointIds}));
  }
  for (const {NatGatewayId, State, NatGatewayAddresses = []} of NatGateways) {
    if (State === 'deleted') continue;
    await ec2.send(new DeleteNatGatewayCommand({NatGatewayId}));
    for (const {AllocationId} of NatGatewayAddresses) {
      await ec2.send(new ReleaseAddressCommand({AllocationId}));
    }
  }
}

/** Removes the VPCs with this Name tag, and first what AWS says is in the way. */
export async function removeVpc({ec2}: Aws, name: string): Promise<void> {
  const {Vpcs = []} = await ec2.send(
    new DescribeVpcsCommand({Filters: [{Name: 'tag:Name', Values: [name]}]}),
  );
  for (const {VpcId = ''} of Vpcs) {
    const Filters = [{Name: 'vpc-id', Values: [VpcId]}];
    const {Reservations = []} = await ec2.send(
      new DescribeInstancesCommand({Filters}),
    );
    const InstanceIds = Reservations.flatMap(({Instances = []}) => Instances)
      .filter(({State}) => State?.Name !== 'terminated')
      .flatMap(({InstanceId}) => InstanceId ?? []);
    if (InstanceIds.length) {
      await ec2.send(new TerminateInstancesCommand({InstanceIds}));
      await waitUntilInstanceTerminated(
        {client: ec2, minDelay: 1, maxDelay: 1, maxWaitTime: 30},
        {InstanceIds},
      );
    }
    await removeWaysOut(ec2, VpcId);
    const [{Subnets = []}, {RouteTables = []}, {InternetGateways = []}] =
      await Promise.all([
        ec2.send(new DescribeSubnetsCommand({Filters})),
        ec2.send(new DescribeRouteTablesCommand({Filters})),
        ec2.send(
          new DescribeInternetGatewaysCommand({
            Filters: [{Name: 'attachment.vpc-id', Values: [VpcId]}],
          }),
        ),
      ]);
    for (const {RouteTableId, Associations = []} of RouteTables) {
      // The main one goes away with the VPC.
      if (Associations.some(({Main}) => Main)) continue;
      for (const {RouteTableAssociationId: AssociationId} of Associations) {
        await ec2.send(new DisassociateRouteTableCommand({AssociationId}));
      }
      await ec2.send(new DeleteRouteTableCommand({RouteTableId}));
    }
    for (const {SubnetId} of Subnets) {
      await ec2.send(new DeleteSubnetCommand({SubnetId}));
    }
    for (const {InternetGatewayId} of InternetGateways) {
      await ec2.send(
        new DetachInternetGatewayCommand({InternetGatewayId, VpcId}),
      );
      await ec2.send(new DeleteInternetGatewayCommand({InternetGatewayId}));
    }
    await ec2.send(new DeleteVpcCommand({VpcId}));
  }
}

function named(ResourceType: ResourceType, Value: string) {
  return {
    TagSpecifications: [{ResourceType, Tags: [{Key: 'Name', Value}]}],
  };
}

/** A new VPC with one subnet that has a route to the internet. */
export async function putPublicSubnet(
  {ec2}: Aws,
  vpcName: string,
): Promise<string> {
  const {Vpc} = await ec2.send(
    new CreateVpcCommand({CidrBlock: '10.0.0.0/16', ...named('vpc', vpcName)}),
  );
  const VpcId = Vpc?.VpcId;
  const {Subnet} = await ec2.send(
    new CreateSubnetCommand({
      VpcId,
      CidrBlock: '10.0.1.0/24',
      ...named('subnet', 'public'),
    }),
  );
  const {InternetGateway} = await ec2.send(
    new CreateInternetGatewayCommand({}),
  );
  const InternetGatewayId = InternetGateway?.InternetGatewayId;
  await ec2.send(new AttachInternetGatewayCommand({VpcId, InternetGatewayId}));
  const {RouteTables = []} = await ec2.send(
    new DescribeRouteTablesCommand({
      Filters: [{Name: 'vpc-id', Values: [VpcId ?? '']}],
    }),
  );
  await ec2.send(
    new CreateRouteCommand({
      RouteTableId: RouteTables[0]?.RouteTableId,
      DestinationCidrBlock: '0.0.0.0/0',
      GatewayId: InternetGatewayId,
    }),
  );
  if (!Subnet?.SubnetId) throw new Error(`No subnet in the VPC ${vpcName}`);
  return Subnet.SubnetId;
}

/**
 * A subnet in the VPC of the public one, with its own route table, that goes
 * out through a NAT gateway.
 */
export async function putPrivateSubnet(
  {ec2}: Aws,
  publicSubnetId: string,
): Promise<string> {
  const {Subnets = []} = await ec2.send(
    new DescribeSubnetsCommand({SubnetIds: [publicSubnetId]}),
  );
  const VpcId = Subnets[0]?.VpcId;
  const {Subnet} = await ec2.send(
    new CreateSubnetCommand({
      VpcId,
      CidrBlock: '10.0.2.0/24',
      ...named('subnet', 'private'),
    }),
  );
  if (!Subnet?.SubnetId) throw new Error(`No private subnet in ${VpcId}`);
  const {AllocationId} = await ec2.send(
    new AllocateAddressCommand({Domain: 'vpc'}),
  );
  const {NatGateway} = await ec2.send(
    new CreateNatGatewayCommand({SubnetId: publicSubnetId, AllocationId}),
  );
  const {RouteTable} = await ec2.send(
    new CreateRouteTableCommand({VpcId, ...named('route-table', 'private')}),
  );
  const RouteTableId = RouteTable?.RouteTableId;
  await ec2.send(
    new CreateRouteCommand({
      RouteTableId,
      DestinationCidrBlock: '0.0.0.0/0',
      NatGatewayId: NatGateway?.NatGatewayId,
    }),
  );
  await ec2.send(
    new AssociateRouteTableCommand({RouteTableId, SubnetId: Subnet.SubnetId}),
  );
  // AWS refuses the private DNS of an endpoint without both.
  for (const attribute of [
    {EnableDnsSupport: {Value: true}},
    {EnableDnsHostnames: {Value: true}},
  ]) {
    await ec2.send(new ModifyVpcAttributeCommand({VpcId, ...attribute}));
  }
  return Subnet.SubnetId;
}

/**
 * Starts an instance that acts as the role. In Floci it is a container, so a
 * lab that uses it needs a teardown.
 */
export async function runInstance(
  {ec2, iam}: Aws,
  {
    name,
    subnetId,
    roleName,
  }: {name: string; subnetId: string; roleName: string},
): Promise<void> {
  const profile = {InstanceProfileName: roleName};
  try {
    await iam.send(new CreateInstanceProfileCommand(profile));
  } catch (error) {
    if (!(error instanceof EntityAlreadyExistsException)) throw error;
  }
  await iam.send(
    new AddRoleToInstanceProfileCommand({...profile, RoleName: roleName}),
  );
  await ec2.send(
    new RunInstancesCommand({
      ImageId: 'ami-12345678',
      InstanceType: 't3.micro',
      MinCount: 1,
      MaxCount: 1,
      SubnetId: subnetId,
      IamInstanceProfile: {Name: roleName},
      ...named('instance', name),
    }),
  );
}

export async function queueUrl({sqs}: Aws, QueueName: string): Promise<string> {
  const {QueueUrl} = await sqs.send(new GetQueueUrlCommand({QueueName}));
  if (!QueueUrl) throw new Error(`No URL for the queue ${QueueName}`);
  return QueueUrl;
}

/** An empty queue with no redrive policy, new or not. Returns its URL. */
export async function putQueue(aws: Aws, QueueName: string): Promise<string> {
  await aws.sqs.send(new CreateQueueCommand({QueueName}));
  const QueueUrl = await queueUrl(aws, QueueName);
  await aws.sqs.send(
    new SetQueueAttributesCommand({QueueUrl, Attributes: {RedrivePolicy: ''}}),
  );
  await aws.sqs.send(new PurgeQueueCommand({QueueUrl}));
  return QueueUrl;
}

/** Deletes the message with this body. False when the queue does not give it. */
export async function takeMessage(
  {sqs}: Aws,
  QueueUrl: string,
  body: string,
): Promise<boolean> {
  const {Messages = []} = await sqs.send(
    new ReceiveMessageCommand({
      QueueUrl,
      VisibilityTimeout: 0,
      MaxNumberOfMessages: 10,
    }),
  );
  const found = Messages.find(({Body}) => Body === body);
  if (!found) return false;
  const {ReceiptHandle} = found;
  await sqs.send(new DeleteMessageCommand({QueueUrl, ReceiptHandle}));
  return true;
}
