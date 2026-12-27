import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  DescribeReplicationTasksCommand,
  ModifyReplicationTaskCommand,
} from '@aws-sdk/client-database-migration-service';
import {createAws} from '../floci/aws.ts';
import {DMS_1} from './dms_1.ts';
import {failures} from './testing.ts';

const [CHANGES, TABLES] = DMS_1.checks.map(({name}) => name);

test('passes with changes and the whole schema, and setup breaks it again', async () => {
  const aws = createAws('100000000221');
  const {dms} = aws;
  await DMS_1.setup(aws);
  assert.deepEqual(await failures(DMS_1, aws), [CHANGES, TABLES]);

  const {ReplicationTasks = []} = await dms.send(
    new DescribeReplicationTasksCommand({}),
  );
  const modify = (table: string) =>
    dms.send(
      new ModifyReplicationTaskCommand({
        ReplicationTaskArn: ReplicationTasks[0]?.ReplicationTaskArn,
        MigrationType: 'full-load-and-cdc',
        TableMappings: JSON.stringify({
          rules: [
            {
              'rule-type': 'selection',
              'rule-id': '1',
              'rule-name': 'shop',
              'object-locator': {'schema-name': 'SHOP', 'table-name': table},
              'rule-action': 'include',
            },
          ],
        }),
      }),
    );
  await modify('ORDERS');
  assert.deepEqual(await failures(DMS_1, aws), [TABLES]);
  await modify('%');
  assert.deepEqual(await failures(DMS_1, aws), []);

  await DMS_1.setup(aws);
  assert.deepEqual(await failures(DMS_1, aws), [CHANGES, TABLES]);
});
