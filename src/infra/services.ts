import {DescribeAutoScalingGroupsCommand} from '@aws-sdk/client-auto-scaling';
import {
  DescribeBudgetsCommand,
  DescribeNotificationsForBudgetCommand,
} from '@aws-sdk/client-budgets';
import {DescribeReplicationTasksCommand} from '@aws-sdk/client-database-migration-service';
import {
  DescribeTableCommand,
  ListTablesCommand,
} from '@aws-sdk/client-dynamodb';
import {
  DescribeSubnetsCommand,
  DescribeVolumesCommand,
} from '@aws-sdk/client-ec2';
import {
  DescribeFileSystemsCommand,
  DescribeMountTargetsCommand,
} from '@aws-sdk/client-efs';
import {
  ListRulesCommand,
  ListTargetsByRuleCommand,
} from '@aws-sdk/client-eventbridge';
import {
  DescribeStreamSummaryCommand,
  ListStreamsCommand,
} from '@aws-sdk/client-kinesis';
import {
  GetKeyRotationStatusCommand,
  ListAliasesCommand,
} from '@aws-sdk/client-kms';
import {
  ListEventSourceMappingsCommand,
  ListFunctionsCommand,
} from '@aws-sdk/client-lambda';
import {DescribeDBInstancesCommand} from '@aws-sdk/client-rds';
import {
  ListHostedZonesCommand,
  ListResourceRecordSetsCommand,
} from '@aws-sdk/client-route-53';
import {
  ListSubscriptionsByTopicCommand,
  ListTopicsCommand,
} from '@aws-sdk/client-sns';
import type {Aws} from '../floci/aws.ts';
import {shortArn, type Link, type ServiceResource} from './infra.ts';

type ServiceReader = (aws: Aws) => Promise<ServiceResource[]>;

function service(
  type: string,
  arn: string,
  name: string,
  facts: readonly string[],
  links: readonly Link[] = [],
): ServiceResource {
  return {kind: 'service', type, arn, name, facts, links};
}

const readTables: ServiceReader = async ({dynamodb}) => {
  const {TableNames = []} = await dynamodb.send(new ListTablesCommand({}));
  return Promise.all(
    TableNames.map(async TableName => {
      const {Table} = await dynamodb.send(
        new DescribeTableCommand({TableName}),
      );
      const isOnDemand =
        Table?.BillingModeSummary?.BillingMode === 'PAY_PER_REQUEST';
      return service('table', Table?.TableArn ?? TableName, TableName, [
        isOnDemand ? 'on-demand' : 'provisioned',
        ...(Table?.GlobalSecondaryIndexes ?? []).map(
          ({IndexName = ''}) => `index ${IndexName}`,
        ),
      ]);
    }),
  );
};

const readFunctions: ServiceReader = async ({lambda}) => {
  const [{Functions = []}, {EventSourceMappings = []}] = await Promise.all([
    lambda.send(new ListFunctionsCommand({})),
    lambda.send(new ListEventSourceMappingsCommand({})),
  ]);
  return Functions.map(({FunctionArn = '', FunctionName = '', Timeout}) =>
    service(
      'function',
      FunctionArn,
      FunctionName,
      [`timeout ${Timeout ?? 0} s`],
      EventSourceMappings.filter(
        mapping => mapping.FunctionArn === FunctionArn,
      ).map(({EventSourceArn = '', BatchSize}) => ({
        kind: 'flow',
        label: `takes ${BatchSize ?? 1} at a time from`,
        to: EventSourceArn,
      })),
    ),
  );
};

const readTopics: ServiceReader = async ({sns}) => {
  const {Topics = []} = await sns.send(new ListTopicsCommand({}));
  return Promise.all(
    Topics.map(async ({TopicArn = ''}) => {
      const {Subscriptions = []} = await sns.send(
        new ListSubscriptionsByTopicCommand({TopicArn}),
      );
      return service(
        'topic',
        TopicArn,
        shortArn(TopicArn),
        [`${Subscriptions.length} subscriptions`],
        Subscriptions.map(({Endpoint = ''}) => ({
          kind: 'flow',
          label: 'delivers to',
          to: Endpoint,
        })),
      );
    }),
  );
};

const readRules: ServiceReader = async ({events}) => {
  const {Rules = []} = await events.send(new ListRulesCommand({}));
  return Promise.all(
    Rules.map(async ({Arn = '', Name = '', State = ''}) => {
      const {Targets = []} = await events.send(
        new ListTargetsByRuleCommand({Rule: Name}),
      );
      return service(
        'rule',
        Arn,
        Name,
        [State.toLowerCase()],
        Targets.map(target => ({
          kind: 'flow',
          label: 'sends to',
          to: target.Arn ?? '',
        })),
      );
    }),
  );
};

const readStreams: ServiceReader = async ({kinesis}) => {
  const {StreamNames = []} = await kinesis.send(new ListStreamsCommand({}));
  return Promise.all(
    StreamNames.map(async StreamName => {
      const {StreamDescriptionSummary: stream} = await kinesis.send(
        new DescribeStreamSummaryCommand({StreamName}),
      );
      return service('stream', stream?.StreamARN ?? StreamName, StreamName, [
        `${stream?.OpenShardCount ?? 0} shards`,
        `keeps ${stream?.RetentionPeriodHours ?? 0} h`,
      ]);
    }),
  );
};

const readDatabases: ServiceReader = async ({rds}) => {
  const {DBInstances = []} = await rds.send(new DescribeDBInstancesCommand({}));
  const arnOf = (id: string) =>
    DBInstances.find(item => item.DBInstanceIdentifier === id)?.DBInstanceArn;
  return DBInstances.map(
    ({
      DBInstanceArn = '',
      DBInstanceIdentifier = '',
      DBInstanceStatus = '',
      BackupRetentionPeriod = 0,
      ReadReplicaDBInstanceIdentifiers = [],
    }) =>
      service(
        'database',
        DBInstanceArn,
        DBInstanceIdentifier,
        [DBInstanceStatus, `backups for ${BackupRetentionPeriod} days`],
        ReadReplicaDBInstanceIdentifiers.map(id => ({
          kind: 'flow',
          label: 'replicates to',
          to: arnOf(id) ?? id,
        })),
      ),
  );
};

const readFileSystems: ServiceReader = async ({efs, ec2}) => {
  const [{FileSystems = []}, {Subnets = []}] = await Promise.all([
    efs.send(new DescribeFileSystemsCommand({})),
    ec2.send(new DescribeSubnetsCommand({})),
  ]);
  // Floci gives every mount target the first zone. The subnet is right.
  const zoneOf = (id?: string) =>
    Subnets.find(({SubnetId}) => SubnetId === id)?.AvailabilityZone;
  return Promise.all(
    FileSystems.map(async ({FileSystemId = '', FileSystemArn, Name}) => {
      const {MountTargets = []} = await efs.send(
        new DescribeMountTargetsCommand({FileSystemId}),
      );
      return service(
        'file system',
        FileSystemArn ?? FileSystemId,
        Name ?? FileSystemId,
        MountTargets.map(({SubnetId}) => `mount target ${zoneOf(SubnetId)}`),
      );
    }),
  );
};

const readVolumes: ServiceReader = async ({ec2, accountId}) => {
  const {Volumes = []} = await ec2.send(new DescribeVolumesCommand({}));
  // The disk of an instance is part of it.
  return Volumes.filter(({Attachments = []}) => !Attachments.length).map(
    ({VolumeId = '', VolumeType = '', Size, Iops, Tags = []}) =>
      service(
        'volume',
        `arn:aws:ec2:us-east-1:${accountId}:volume/${VolumeId}`,
        Tags.find(({Key}) => Key === 'Name')?.Value ?? VolumeId,
        [
          `${VolumeType} ${Size ?? 0} GiB`,
          ...(Iops ? [`${Iops} IOPS`] : []),
          ...Tags.filter(({Key}) => Key !== 'Name').map(
            ({Key, Value}) => `${Key}=${Value}`,
          ),
        ],
      ),
  );
};

const readKeys: ServiceReader = async ({kms}) => {
  const {Aliases = []} = await kms.send(new ListAliasesCommand({}));
  return Promise.all(
    Aliases.filter(
      ({AliasName, TargetKeyId}) =>
        TargetKeyId && !AliasName?.startsWith('alias/aws/'),
    ).map(async ({AliasName = '', AliasArn = '', TargetKeyId: KeyId = ''}) => {
      const {KeyRotationEnabled} = await kms.send(
        new GetKeyRotationStatusCommand({KeyId}),
      );
      return service(
        'key',
        AliasArn.replace(/alias\/.*$/, `key/${KeyId}`),
        AliasName,
        [KeyRotationEnabled ? 'rotates' : 'does not rotate'],
      );
    }),
  );
};

const readGroups: ServiceReader = async ({scaling}) => {
  const {AutoScalingGroups = []} = await scaling.send(
    new DescribeAutoScalingGroupsCommand({}),
  );
  return AutoScalingGroups.map(
    ({
      AutoScalingGroupARN = '',
      AutoScalingGroupName = '',
      AvailabilityZones = [],
      MinSize = 0,
      MaxSize = 0,
    }) =>
      service('scaling group', AutoScalingGroupARN, AutoScalingGroupName, [
        `${MinSize} to ${MaxSize} instances`,
        ...AvailabilityZones,
      ]),
  );
};

const readZones: ServiceReader = async ({route53}) => {
  const {HostedZones = []} = await route53.send(new ListHostedZonesCommand({}));
  return Promise.all(
    HostedZones.map(async ({Id = '', Name = ''}) => {
      const {ResourceRecordSets = []} = await route53.send(
        new ListResourceRecordSetsCommand({HostedZoneId: Id}),
      );
      return service(
        'hosted zone',
        `arn:aws:route53:::${Id.replace(/^\//, '')}`,
        Name,
        ResourceRecordSets.filter(({Type}) => Type === 'A').map(
          ({Name: record = '', Failover = '', HealthCheckId}) =>
            `${record} ${Failover.toLowerCase()}${HealthCheckId ? ', checked' : ''}`,
        ),
      );
    }),
  );
};

const readTasks: ServiceReader = async ({dms}) => {
  const {ReplicationTasks = []} = await dms.send(
    new DescribeReplicationTasksCommand({}),
  );
  return ReplicationTasks.map(
    ({
      ReplicationTaskArn = '',
      ReplicationTaskIdentifier = '',
      MigrationType = '',
    }) =>
      service('migration task', ReplicationTaskArn, ReplicationTaskIdentifier, [
        MigrationType,
      ]),
  );
};

const readBudgets: ServiceReader = async ({budgets, accountId: AccountId}) => {
  const {Budgets = []} = await budgets.send(
    new DescribeBudgetsCommand({AccountId}),
  );
  return Promise.all(
    Budgets.map(async ({BudgetName = '', BudgetLimit}) => {
      const {Notifications = []} = await budgets.send(
        new DescribeNotificationsForBudgetCommand({AccountId, BudgetName}),
      );
      return service(
        'budget',
        `arn:aws:budgets::${AccountId}:budget/${BudgetName}`,
        BudgetName,
        [
          `${Number(BudgetLimit?.Amount)} ${BudgetLimit?.Unit ?? ''}`,
          ...Notifications.map(
            ({NotificationType = '', Threshold}) =>
              `${NotificationType.toLowerCase()} over ${Threshold ?? 0}%`,
          ),
        ],
      );
    }),
  );
};

/** CloudFront is not here: Floci mixes the distributions of every account. */
export const SERVICE_READERS: readonly ServiceReader[] = [
  readTopics,
  readRules,
  readFunctions,
  readStreams,
  readTables,
  readDatabases,
  readFileSystems,
  readVolumes,
  readKeys,
  readGroups,
  readZones,
  readTasks,
  readBudgets,
];
