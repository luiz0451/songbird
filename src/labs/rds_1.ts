import {
  CreateDBInstanceCommand,
  DeleteDBInstanceCommand,
  DescribeDBInstancesCommand,
  waitUntilDBInstanceAvailable,
  waitUntilDBInstanceDeleted,
  type DBInstance,
} from '@aws-sdk/client-rds';
import type {Aws} from '../floci/aws.ts';
import type {Lab} from './lab.ts';

const DATABASE = 'orders';
/** A database is a container, which takes some seconds to start. */
const WAIT = {minDelay: 1, maxDelay: 2, maxWaitTime: 90};

async function databases({rds}: Aws): Promise<DBInstance[]> {
  const {DBInstances = []} = await rds.send(new DescribeDBInstancesCommand({}));
  return DBInstances;
}

function isReplica(item: DBInstance): boolean {
  return item.ReadReplicaSourceDBInstanceIdentifier !== undefined;
}

/** Everything in the account is of the lab. The replicas go first. */
async function removeDatabases(aws: Aws): Promise<void> {
  const all = await databases(aws);
  for (const group of [all.filter(isReplica), all]) {
    await Promise.all(
      group.map(async ({DBInstanceIdentifier, DBInstanceStatus}) => {
        const left = await databases(aws);
        if (
          !left.some(item => item.DBInstanceIdentifier === DBInstanceIdentifier)
        ) {
          return;
        }
        if (DBInstanceStatus !== 'deleting') {
          await aws.rds.send(
            new DeleteDBInstanceCommand({
              DBInstanceIdentifier,
              SkipFinalSnapshot: true,
            }),
          );
        }
        await waitUntilDBInstanceDeleted(
          {client: aws.rds, ...WAIT},
          {DBInstanceIdentifier},
        );
      }),
    );
  }
}

export const RDS_1: Lab = {
  id: 'rds-1',
  domain: 'resilient',
  title: 'The report that stops the checkout',
  brief: `The **orders** database is one Amazon RDS for PostgreSQL instance. Every morning a report reads the whole table of orders, and the checkout becomes slow. The report can use data that is some seconds old.

A review also found that automated backups are off. The company accepts to lose at most five minutes of data, and wants to go back to any moment of the last 7 days.

1. Give the report a copy of the database that it can read, and leave the checkout alone.
2. Turn on automated backups, kept for 7 days.

Press **t** to use the AWS CLI. The database is a real container, so the first start takes a while.`,
  startCommand:
    "aws rds describe-db-instances --query 'DBInstances[].[DBInstanceIdentifier,DBInstanceStatus,BackupRetentionPeriod,MultiAZ]'",
  hint: `The backups come first. In AWS, a database with no automated backups cannot have a read replica:

\`aws rds modify-db-instance --db-instance-identifier orders --backup-retention-period 7 --apply-immediately\`

\`aws rds create-db-instance-read-replica --db-instance-identifier orders-report --source-db-instance-identifier orders\``,
  lesson: `A **read replica** copies with a small delay and answers reads. The report uses its address, and the checkout keeps the primary for itself.

**Multi-AZ** would not have helped. The standby of a Multi-AZ DB instance is there to take over when the primary fails, and serves no reads. The two solve different problems, and a database can have both. Floci does not simulate Multi-AZ, so it is not in this lab.

**Automated backups** restore to a new instance, at any second of the retention period, up to about the last five minutes. A replica is not a backup: it also copies a wrong \`DELETE\`.`,
  docUrl:
    'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.html',
  checks: [
    {
      name: 'The report has a read replica',
      passes: async aws =>
        (await databases(aws)).some(
          item =>
            item.ReadReplicaSourceDBInstanceIdentifier?.endsWith(DATABASE) &&
            item.DBInstanceStatus === 'available',
        ),
    },
    {
      name: 'Backups are kept for 7 days',
      passes: async aws =>
        (await databases(aws)).some(
          item =>
            item.DBInstanceIdentifier === DATABASE &&
            item.BackupRetentionPeriod === 7,
        ),
    },
  ],
  async setup(aws) {
    await removeDatabases(aws);
    await aws.rds.send(
      new CreateDBInstanceCommand({
        DBInstanceIdentifier: DATABASE,
        Engine: 'postgres',
        DBInstanceClass: 'db.t3.micro',
        AllocatedStorage: 20,
        MasterUsername: 'shop',
        MasterUserPassword: 'only-for-the-lab',
        BackupRetentionPeriod: 0,
      }),
    );
    await waitUntilDBInstanceAvailable(
      {client: aws.rds, ...WAIT},
      {DBInstanceIdentifier: DATABASE},
    );
  },
  teardown: removeDatabases,
};
