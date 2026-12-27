import {
  CreateEndpointCommand,
  CreateReplicationInstanceCommand,
  CreateReplicationTaskCommand,
  DescribeEndpointsCommand,
  DescribeReplicationInstancesCommand,
  DescribeReplicationTasksCommand,
  ModifyReplicationTaskCommand,
  type ReplicationTask,
} from '@aws-sdk/client-database-migration-service';
import type {Aws} from '../floci/aws.ts';
import type {Lab} from './lab.ts';

const TASK = 'move-orders';
const INSTANCE = 'migration';

interface TableRule {
  'rule-type'?: string;
  'rule-action'?: string;
  'object-locator'?: {'schema-name'?: string; 'table-name'?: string};
}

/** The defect: one table of the three. */
const ONE_TABLE = JSON.stringify({
  rules: [
    {
      'rule-type': 'selection',
      'rule-id': '1',
      'rule-name': 'orders',
      'object-locator': {'schema-name': 'SHOP', 'table-name': 'ORDERS'},
      'rule-action': 'include',
    },
  ],
});
const TABLES = ['ORDERS', 'CUSTOMERS', 'PRODUCTS'];

async function readTask({dms}: Aws): Promise<ReplicationTask | undefined> {
  const {ReplicationTasks = []} = await dms.send(
    new DescribeReplicationTasksCommand({}),
  );
  return ReplicationTasks.find(
    ({ReplicationTaskIdentifier}) => ReplicationTaskIdentifier === TASK,
  );
}

/** A `%` in a name of a rule is any text. */
function covers(pattern: string | undefined, name: string): boolean {
  return (
    pattern !== undefined &&
    new RegExp(
      `^${pattern
        .split('%')
        .map(part => RegExp.escape(part))
        .join('.*')}$`,
    ).test(name)
  );
}

async function putEndpoint(
  {dms}: Aws,
  EndpointType: 'source' | 'target',
  EngineName: string,
): Promise<string | undefined> {
  const EndpointIdentifier = `${EndpointType}-orders`;
  const {Endpoints = []} = await dms.send(new DescribeEndpointsCommand({}));
  const known = Endpoints.find(
    item => item.EndpointIdentifier === EndpointIdentifier,
  );
  if (known) return known.EndpointArn;
  const {Endpoint} = await dms.send(
    new CreateEndpointCommand({
      EndpointIdentifier,
      EndpointType,
      EngineName,
      ServerName: `${EndpointType}.shop.example`,
      Port: EndpointType === 'source' ? 1521 : 5432,
      Username: 'migration',
      Password: 'only-for-the-lab',
      DatabaseName: 'shop',
    }),
  );
  return Endpoint?.EndpointArn;
}

export const DMS_1: Lab = {
  id: 'dms-1',
  domain: 'performing',
  title: 'The move that would lose a day of orders',
  brief: `The shop moves its database from **Oracle**, in its data center, to **Amazon Aurora PostgreSQL**. The copy takes about a day, and the shop keeps selling. The schema is already converted.

The **move-orders** task in AWS Database Migration Service (AWS DMS) is ready to start. It copies what exists and stops, so every order made during the copy would stay behind. It also takes only one table.

1. The task must copy what exists, and then keep applying what **changes**, until the day of the switch.
2. It must take the three tables of the \`SHOP\` schema: \`ORDERS\`, \`CUSTOMERS\` and \`PRODUCTS\`.

Press **t** to use the AWS CLI. The two databases do not exist, so leave the task stopped.`,
  startCommand:
    "aws dms describe-replication-tasks --query 'ReplicationTasks[].[ReplicationTaskArn,MigrationType,TableMappings]'",
  hint: `Change data capture (CDC) is what follows the changes. In the table mappings, \`%\` is any name:

\`aws dms modify-replication-task --replication-task-arn ARN --migration-type full-load-and-cdc --table-mappings 'JSON'\`

\`{"rules": [{"rule-type": "selection", "rule-id": "1", "rule-name": "shop", "object-locator": {"schema-name": "SHOP", "table-name": "%"}, "rule-action": "include"}]}\``,
  lesson: `**Full load and CDC** is what the exam calls a migration with **minimal downtime**. The old database stays in use, and the switch takes minutes.

From Oracle to PostgreSQL the engine changes: it is a **heterogeneous** migration, and the schema has to be converted first, with DMS Schema Conversion or the AWS Schema Conversion Tool. Between equal engines this step does not exist.

For what is not a database:

- Whole servers, as they are: **AWS Application Migration Service**.
- Files over the network, again and again: **AWS DataSync**.
- Partners that only know SFTP: **AWS Transfer Family**.
- Local applications that keep using files, with the data in S3: **AWS Storage Gateway**.
- Many terabytes and a slow line: a device of the **AWS Snow Family**. Calculate how long the network would take first.`,
  docUrl:
    'https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Tasks.Creating.html',
  checks: [
    {
      name: 'The task follows the changes after the copy',
      passes: async aws =>
        (await readTask(aws))?.MigrationType === 'full-load-and-cdc',
    },
    {
      name: 'The three tables are included',
      async passes(aws) {
        const {rules = []}: {rules?: TableRule[]} = JSON.parse(
          (await readTask(aws))?.TableMappings ?? '{}',
        );
        const covering = (table: string, action: string) =>
          rules.some(
            rule =>
              rule['rule-type'] === 'selection' &&
              rule['rule-action'] === action &&
              covers(rule['object-locator']?.['schema-name'], 'SHOP') &&
              covers(rule['object-locator']?.['table-name'], table),
          );
        return TABLES.every(
          table => covering(table, 'include') && !covering(table, 'exclude'),
        );
      },
    },
  ],
  async setup(aws) {
    const {dms} = aws;
    const task = await readTask(aws);
    if (task) {
      await dms.send(
        new ModifyReplicationTaskCommand({
          ReplicationTaskArn: task.ReplicationTaskArn,
          MigrationType: 'full-load',
          TableMappings: ONE_TABLE,
        }),
      );
      return;
    }
    const {ReplicationInstances = []} = await dms.send(
      new DescribeReplicationInstancesCommand({}),
    );
    const instanceArn =
      ReplicationInstances[0]?.ReplicationInstanceArn ??
      (
        await dms.send(
          new CreateReplicationInstanceCommand({
            ReplicationInstanceIdentifier: INSTANCE,
            ReplicationInstanceClass: 'dms.t3.medium',
          }),
        )
      ).ReplicationInstance?.ReplicationInstanceArn;
    await dms.send(
      new CreateReplicationTaskCommand({
        ReplicationTaskIdentifier: TASK,
        ReplicationInstanceArn: instanceArn,
        SourceEndpointArn: await putEndpoint(aws, 'source', 'oracle'),
        TargetEndpointArn: await putEndpoint(
          aws,
          'target',
          'aurora-postgresql',
        ),
        MigrationType: 'full-load',
        TableMappings: ONE_TABLE,
      }),
    );
  },
};
