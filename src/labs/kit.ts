/** Pieces to write a lab with. Nothing here knows a lab. */
import {
  DescribeAutoScalingGroupsCommand,
  CreateAutoScalingGroupCommand,
  DeleteAutoScalingGroupCommand,
  waitUntilGroupNotExists,
  type AutoScalingGroup,
} from '@aws-sdk/client-auto-scaling';
import {
  CreateBudgetCommand,
  DeleteBudgetCommand,
  DescribeNotificationsForBudgetCommand,
  NotFoundException,
} from '@aws-sdk/client-budgets';
import {
  ListDistributionsCommand,
  type DistributionSummary,
} from '@aws-sdk/client-cloudfront';
import {
  AttachInternetGatewayCommand,
  CreateInternetGatewayCommand,
  CreateLaunchTemplateCommand,
  CreateRouteCommand,
  CreateSubnetCommand,
  CreateVpcCommand,
  DeleteInternetGatewayCommand,
  DeleteNatGatewayCommand,
  DeleteNetworkAclCommand,
  DeleteRouteTableCommand,
  DeleteSecurityGroupCommand,
  DeleteSubnetCommand,
  DeleteVpcCommand,
  DeleteVpcEndpointsCommand,
  DeleteVpcPeeringConnectionCommand,
  DescribeInstancesCommand,
  DescribeInternetGatewaysCommand,
  DescribeLaunchTemplatesCommand,
  DescribeNatGatewaysCommand,
  DescribeNetworkAclsCommand,
  DescribeRouteTablesCommand,
  DescribeSecurityGroupsCommand,
  DescribeSubnetsCommand,
  DescribeVpcEndpointsCommand,
  DescribeVpcPeeringConnectionsCommand,
  DescribeVpcsCommand,
  DetachInternetGatewayCommand,
  DisassociateRouteTableCommand,
  ReleaseAddressCommand,
  ReplaceNetworkAclAssociationCommand,
  RevokeSecurityGroupIngressCommand,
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
  SimulateCustomPolicyCommand,
} from '@aws-sdk/client-iam';
import {
  CreateStreamCommand,
  DeleteStreamCommand,
  ResourceNotFoundException as StreamNotFoundException,
  waitUntilStreamExists,
  waitUntilStreamNotExists,
} from '@aws-sdk/client-kinesis';
import {
  CreateAliasCommand,
  CreateKeyCommand,
  ListAliasesCommand,
} from '@aws-sdk/client-kms';
import {
  CreateFunctionCommand,
  DeleteEventSourceMappingCommand,
  DeleteFunctionCommand,
  ListEventSourceMappingsCommand,
  ResourceNotFoundException,
  type EventSourceMappingConfiguration,
} from '@aws-sdk/client-lambda';
import {
  CreateHostedZoneCommand,
  ListHostedZonesByNameCommand,
  ListResourceRecordSetsCommand,
  type ResourceRecordSet,
} from '@aws-sdk/client-route-53';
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
import {randomUUID} from 'node:crypto';
import {BlockList} from 'node:net';
import type {Aws} from '../floci/aws.ts';
import {readNetwork} from '../infra/network.ts';
import type {Destination, Via} from '../infra/path.ts';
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

/**
 * Whether a policy of a resource, or the trust policy of a role, lets this
 * principal in. The simulator only takes policies of an identity, so the
 * statements about the principal go in as one.
 */
export async function policyAllows(
  {iam}: Aws,
  document: string,
  principal: string,
  action: string,
  context: Readonly<Record<string, string>>,
): Promise<boolean> {
  const {Statement}: {Statement?: unknown} = JSON.parse(document);
  const statements: unknown[] = [Statement].flat();
  const {EvaluationResults = []} = await iam.send(
    new SimulateCustomPolicyCommand({
      PolicyInputList: [
        JSON.stringify({
          Version: '2012-10-17',
          Statement: statements.flatMap(statement => {
            if (typeof statement !== 'object' || statement === null) return [];
            const {Principal, ...rest}: {Principal?: unknown} = statement;
            const names = JSON.stringify(Principal) ?? '';
            return names.includes(principal) || names.includes('"*"')
              ? [{...rest, Resource: '*'}]
              : [];
          }),
        }),
      ],
      ActionNames: [action],
      ContextEntries: Object.entries(context).map(([key, value]) => ({
        ContextKeyName: key,
        ContextKeyValues: [value],
        ContextKeyType: 'string',
      })),
    }),
  );
  return EvaluationResults[0]?.EvalDecision === 'allowed';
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

async function removePeerings(ec2: Aws['ec2'], VpcId: string): Promise<void> {
  const {VpcPeeringConnections = []} = await ec2.send(
    new DescribeVpcPeeringConnectionsCommand({}),
  );
  for (const peering of VpcPeeringConnections) {
    const {VpcPeeringConnectionId, Status} = peering;
    const sides = [peering.AccepterVpcInfo, peering.RequesterVpcInfo];
    if (Status?.Code === 'deleted') continue;
    if (!sides.some(side => side?.VpcId === VpcId)) continue;
    await ec2.send(
      new DeleteVpcPeeringConnectionCommand({VpcPeeringConnectionId}),
    );
  }
}

/** The security groups and the network ACLs, but not the default ones. */
async function removeFilters(ec2: Aws['ec2'], VpcId: string): Promise<void> {
  const Filters = [{Name: 'vpc-id', Values: [VpcId]}];
  const [{SecurityGroups = []}, {NetworkAcls = []}] = await Promise.all([
    ec2.send(new DescribeSecurityGroupsCommand({Filters})),
    ec2.send(new DescribeNetworkAclsCommand({Filters})),
  ]);
  const groups = SecurityGroups.filter(
    ({GroupName}) => GroupName !== 'default',
  );
  // A group that a rule of another one names cannot be deleted.
  for (const {GroupId, IpPermissions = []} of groups) {
    if (!IpPermissions.length) continue;
    await ec2.send(
      new RevokeSecurityGroupIngressCommand({GroupId, IpPermissions}),
    );
  }
  for (const {GroupId} of groups) {
    await ec2.send(new DeleteSecurityGroupCommand({GroupId}));
  }
  const main = NetworkAcls.find(({IsDefault}) => IsDefault)?.NetworkAclId;
  for (const {NetworkAclId, IsDefault, Associations = []} of NetworkAcls) {
    if (IsDefault) continue;
    for (const {NetworkAclAssociationId: AssociationId} of Associations) {
      await ec2.send(
        new ReplaceNetworkAclAssociationCommand({
          AssociationId,
          NetworkAclId: main,
        }),
      );
    }
    await ec2.send(new DeleteNetworkAclCommand({NetworkAclId}));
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
        // Floci ends an instance only after it has started, which can be slow.
        {client: ec2, minDelay: 1, maxDelay: 1, maxWaitTime: 90},
        {InstanceIds},
      );
    }
    await removeWaysOut(ec2, VpcId);
    await removePeerings(ec2, VpcId);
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
    await removeFilters(ec2, VpcId);
    for (const {SubnetId} of Subnets) {
      await ec2.send(new DeleteSubnetCommand({SubnetId}));
    }
    for (const {InternetGatewayId} of InternetGateways) {
      await ec2.send(
        new DetachInternetGatewayCommand({InternetGatewayId, VpcId}),
      );
      await ec2.send(new DeleteInternetGatewayCommand({InternetGatewayId}));
    }
    try {
      await ec2.send(new DeleteVpcCommand({VpcId}));
    } catch (error) {
      // Floci leaves the network of the VPC, which can cut the answer. The SDK
      // then asks again for what is already gone.
      const isGone =
        error instanceof Error && error.name === 'InvalidVpcID.NotFound';
      if (!isGone) throw error;
    }
  }
}

export function named(ResourceType: ResourceType, Value: string) {
  return {
    TagSpecifications: [{ResourceType, Tags: [{Key: 'Name', Value}]}],
  };
}

/** A new VPC, or a new subnet inside one. Each gives its id. */
export async function putVpc(
  {ec2}: Aws,
  name: string,
  CidrBlock: string,
): Promise<string> {
  const {Vpc} = await ec2.send(
    new CreateVpcCommand({CidrBlock, ...named('vpc', name)}),
  );
  if (!Vpc?.VpcId) throw new Error(`No VPC ${name}`);
  return Vpc.VpcId;
}

export async function putSubnet(
  {ec2}: Aws,
  VpcId: string,
  name: string,
  CidrBlock: string,
): Promise<string> {
  const {Subnet} = await ec2.send(
    new CreateSubnetCommand({VpcId, CidrBlock, ...named('subnet', name)}),
  );
  if (!Subnet?.SubnetId) throw new Error(`No subnet ${name}`);
  return Subnet.SubnetId;
}

/** A new VPC with one subnet that has a route to the internet. */
export async function putPublicSubnet(
  aws: Aws,
  vpcName: string,
): Promise<string> {
  const {ec2} = aws;
  const VpcId = await putVpc(aws, vpcName, '10.0.0.0/16');
  const subnetId = await putSubnet(aws, VpcId, 'public', '10.0.1.0/24');
  const {InternetGateway} = await ec2.send(
    new CreateInternetGatewayCommand({}),
  );
  const InternetGatewayId = InternetGateway?.InternetGatewayId;
  await ec2.send(new AttachInternetGatewayCommand({VpcId, InternetGatewayId}));
  const {RouteTables = []} = await ec2.send(
    new DescribeRouteTablesCommand({
      Filters: [{Name: 'vpc-id', Values: [VpcId]}],
    }),
  );
  await ec2.send(
    new CreateRouteCommand({
      RouteTableId: RouteTables[0]?.RouteTableId,
      DestinationCidrBlock: '0.0.0.0/0',
      GatewayId: InternetGatewayId,
    }),
  );
  return subnetId;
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

export function cidrContains(cidr: string, address: string): boolean {
  const [network = '', prefix] = cidr.split('/');
  const list = new BlockList();
  list.addSubnet(network, Number(prefix));
  return list.check(address);
}

export async function keyOf(
  {kms}: Aws,
  alias: string,
): Promise<string | undefined> {
  const {Aliases = []} = await kms.send(new ListAliasesCommand({}));
  return Aliases.find(({AliasName}) => AliasName === alias)?.TargetKeyId;
}

/** A key cannot be deleted at once, so the lab keeps the ones it made. */
export async function putKey(aws: Aws, AliasName: string): Promise<string> {
  const known = await keyOf(aws, AliasName);
  if (known) return known;
  const {KeyMetadata} = await aws.kms.send(new CreateKeyCommand({}));
  const TargetKeyId = KeyMetadata?.KeyId;
  if (!TargetKeyId) throw new Error(`No key for ${AliasName}`);
  await aws.kms.send(new CreateAliasCommand({AliasName, TargetKeyId}));
  return TargetKeyId;
}

/** A new stream, with the 24 hours of retention that AWS gives. */
export async function putStream(
  {kinesis}: Aws,
  StreamName: string,
  ShardCount: number,
): Promise<void> {
  const wait = {client: kinesis, minDelay: 1, maxDelay: 1, maxWaitTime: 30};
  try {
    await kinesis.send(new DeleteStreamCommand({StreamName}));
    await waitUntilStreamNotExists(wait, {StreamName});
  } catch (error) {
    if (!(error instanceof StreamNotFoundException)) throw error;
  }
  await kinesis.send(new CreateStreamCommand({StreamName, ShardCount}));
  await waitUntilStreamExists(wait, {StreamName});
}

/**
 * Whether there is a warning for a forecast at or below the limit. It always
 * has a subscriber: without the last one, AWS deletes the notification.
 */
export async function warnsBefore(
  {budgets, accountId}: Aws,
  BudgetName: string,
): Promise<boolean> {
  const {Notifications = []} = await budgets.send(
    new DescribeNotificationsForBudgetCommand({
      AccountId: accountId,
      BudgetName,
    }),
  );
  return Notifications.some(
    ({NotificationType, ComparisonOperator, Threshold = 0}) =>
      NotificationType === 'FORECASTED' &&
      ComparisonOperator === 'GREATER_THAN' &&
      Threshold <= 100,
  );
}

/** A budget in dollars that only warns when the money is spent. */
export async function putBudget(
  {budgets, accountId: AccountId}: Aws,
  BudgetName: string,
  limit: number,
): Promise<void> {
  try {
    await budgets.send(new DeleteBudgetCommand({AccountId, BudgetName}));
  } catch (error) {
    if (!(error instanceof NotFoundException)) throw error;
  }
  await budgets.send(
    new CreateBudgetCommand({
      AccountId,
      Budget: {
        BudgetName,
        BudgetType: 'COST',
        TimeUnit: 'MONTHLY',
        BudgetLimit: {Amount: String(limit), Unit: 'USD'},
      },
      NotificationsWithSubscribers: [
        {
          Notification: {
            NotificationType: 'ACTUAL',
            ComparisonOperator: 'GREATER_THAN',
            Threshold: 100,
          },
          Subscribers: [
            {SubscriptionType: 'EMAIL', Address: 'team@shop.example'},
          ],
        },
      ],
    }),
  );
}

/** A zip with an `index.js` that says every message went well. */
const CODE =
  'UEsDBAoAAAAAAOFpm12riFrKMwAAADMAAAAIAAAAaW5kZXguanNleHBvcnRzLmhhbmRsZXI9YXN5bmMoKT0+KHtiYXRjaEl0ZW1GYWlsdXJlczpbXX0pOwpQSwECHgMKAAAAAADhaZtdq4hayjMAAAAzAAAACAAAAAAAAAABAAAApIEAAAAAaW5kZXguanNQSwUGAAAAAAEAAQA2AAAAWQAAAAAA';

/** What the function takes its events from. */
export async function mappingsOf(
  {lambda}: Aws,
  FunctionName: string,
): Promise<EventSourceMappingConfiguration[]> {
  const {EventSourceMappings = []} = await lambda.send(
    new ListEventSourceMappingsCommand({FunctionName}),
  );
  return EventSourceMappings;
}

/** A new function, with no event source, that acts as the role of its name. */
export async function putFunction(
  aws: Aws,
  FunctionName: string,
  Timeout: number,
): Promise<void> {
  const {lambda, accountId} = aws;
  try {
    for (const {UUID} of await mappingsOf(aws, FunctionName)) {
      await lambda.send(new DeleteEventSourceMappingCommand({UUID}));
    }
    await lambda.send(new DeleteFunctionCommand({FunctionName}));
  } catch (error) {
    if (!(error instanceof ResourceNotFoundException)) throw error;
  }
  await lambda.send(
    new CreateFunctionCommand({
      FunctionName,
      Runtime: 'nodejs24.x',
      Handler: 'index.handler',
      Role: `arn:aws:iam::${accountId}:role/${FunctionName}`,
      Timeout,
      Code: {ZipFile: Buffer.from(CODE, 'base64')},
    }),
  );
}

export async function readGroup(
  {scaling}: Aws,
  name: string,
): Promise<AutoScalingGroup> {
  const {AutoScalingGroups = []} = await scaling.send(
    new DescribeAutoScalingGroupsCommand({AutoScalingGroupNames: [name]}),
  );
  return (
    AutoScalingGroups[0] ?? {
      AutoScalingGroupName: undefined,
      MinSize: 0,
      MaxSize: 0,
      DesiredCapacity: 0,
      DefaultCooldown: 0,
      AvailabilityZones: [],
      HealthCheckType: undefined,
      CreatedTime: undefined,
    }
  );
}

export async function removeGroup(aws: Aws, name: string): Promise<void> {
  const {scaling} = aws;
  if (!(await readGroup(aws, name)).AutoScalingGroupName) return;
  await scaling.send(
    new DeleteAutoScalingGroupCommand({
      AutoScalingGroupName: name,
      ForceDelete: true,
    }),
  );
  await waitUntilGroupNotExists(
    {client: scaling, minDelay: 1, maxDelay: 1, maxWaitTime: 60},
    {AutoScalingGroupNames: [name]},
  );
}

/** Servers in one zone, up to two, and none running. */
export async function putGroup(aws: Aws, name: string): Promise<void> {
  const LaunchTemplateName = name;
  const {ec2, scaling} = aws;
  await removeGroup(aws, name);
  const {LaunchTemplates = []} = await ec2.send(
    new DescribeLaunchTemplatesCommand({}),
  );
  if (
    !LaunchTemplates.some(
      template => template.LaunchTemplateName === LaunchTemplateName,
    )
  ) {
    await ec2.send(
      new CreateLaunchTemplateCommand({
        LaunchTemplateName,
        LaunchTemplateData: {
          ImageId: 'ami-12345678',
          InstanceType: 't3.micro',
        },
      }),
    );
  }
  const {Subnets = []} = await ec2.send(new DescribeSubnetsCommand({}));
  await scaling.send(
    new CreateAutoScalingGroupCommand({
      AutoScalingGroupName: name,
      LaunchTemplate: {LaunchTemplateName, Version: '$Latest'},
      MinSize: 0,
      MaxSize: 2,
      DesiredCapacity: 0,
      VPCZoneIdentifier: Subnets[0]?.SubnetId,
    }),
  );
}

async function zoneId(
  {route53}: Aws,
  zone: string,
): Promise<string | undefined> {
  const {HostedZones = []} = await route53.send(
    new ListHostedZonesByNameCommand({DNSName: zone}),
  );
  return HostedZones.find(({Name}) => Name === zone)?.Id;
}

/** The A records of a name. Both names end with a dot. */
export async function addressRecords(
  aws: Aws,
  zone: string,
  name: string,
): Promise<ResourceRecordSet[]> {
  const {ResourceRecordSets = []} = await aws.route53.send(
    new ListResourceRecordSetsCommand({HostedZoneId: await zoneId(aws, zone)}),
  );
  return ResourceRecordSets.filter(
    ({Name, Type}) => Name === name && Type === 'A',
  );
}

/** The id of the public hosted zone, new or not. */
export async function putZone(aws: Aws, zone: string): Promise<string> {
  const {route53} = aws;
  const id =
    (await zoneId(aws, zone)) ??
    (
      await route53.send(
        new CreateHostedZoneCommand({
          Name: zone,
          CallerReference: randomUUID(),
        }),
      )
    ).HostedZone?.Id;
  if (!id) throw new Error(`No hosted zone ${zone}`);
  return id;
}

/** Floci mixes the distributions of all accounts, so each one has a mark. */
export async function distributionOf(
  aws: Aws,
  comment: string,
): Promise<DistributionSummary | undefined> {
  const {DistributionList} = await aws.cloudfront.send(
    new ListDistributionsCommand({}),
  );
  return DistributionList?.Items?.find(({Comment}) => Comment === comment);
}

/**
 * How the subnet with the name `private` gets there. Reads the configuration,
 * since Floci does not route by it.
 */
export function expectPath(name: string, to: Destination, via: Via): Check {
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
