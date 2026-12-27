import assert from 'node:assert/strict';
import {after, test} from 'node:test';
import {
  CreateDBInstanceReadReplicaCommand,
  ModifyDBInstanceCommand,
  waitUntilDBInstanceAvailable,
} from '@aws-sdk/client-rds';
import {createAws} from '../floci/aws.ts';
import {RDS_1} from './rds_1.ts';
import {failures} from './testing.ts';

const aws = createAws('100000000081');
const [REPLICA, BACKUPS] = RDS_1.checks.map(({name}) => name);

after(() => RDS_1.teardown?.(aws));

test('starts broken, and passes with backups and a replica', async () => {
  const {rds} = aws;
  await RDS_1.setup(aws);
  assert.deepEqual(await failures(RDS_1, aws), [REPLICA, BACKUPS]);
  await rds.send(
    new ModifyDBInstanceCommand({
      DBInstanceIdentifier: 'orders',
      BackupRetentionPeriod: 7,
      ApplyImmediately: true,
    }),
  );
  await rds.send(
    new CreateDBInstanceReadReplicaCommand({
      DBInstanceIdentifier: 'orders-report',
      SourceDBInstanceIdentifier: 'orders',
    }),
  );
  await waitUntilDBInstanceAvailable(
    {client: rds, minDelay: 1, maxDelay: 2, maxWaitTime: 60},
    {DBInstanceIdentifier: 'orders-report'},
  );
  assert.deepEqual(await failures(RDS_1, aws), []);
});
