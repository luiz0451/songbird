import assert from 'node:assert/strict';
import {test} from 'node:test';
import {UpdateTableCommand} from '@aws-sdk/client-dynamodb';
import {createAws, type Aws} from '../floci/aws.ts';
import {DDB_1} from './ddb_1.ts';
import {failures} from './testing.ts';

const TableName = 'orders';
const [QUERY, CAPACITY] = DDB_1.checks.map(({name}) => name);

function addIndex(
  {dynamodb}: Aws,
  ProjectionType: 'ALL' | 'KEYS_ONLY',
): Promise<unknown> {
  return dynamodb.send(
    new UpdateTableCommand({
      TableName,
      AttributeDefinitions: [{AttributeName: 'customer', AttributeType: 'S'}],
      GlobalSecondaryIndexUpdates: [
        {
          Create: {
            IndexName: 'by-customer',
            KeySchema: [{AttributeName: 'customer', KeyType: 'HASH'}],
            Projection: {ProjectionType},
          },
        },
      ],
    }),
  );
}

test('passes with an index and on-demand, and setup breaks it again', async () => {
  const aws = createAws('100000000091');
  await DDB_1.setup(aws);
  assert.deepEqual(await failures(DDB_1, aws), [QUERY, CAPACITY]);
  await aws.dynamodb.send(
    new UpdateTableCommand({TableName, BillingMode: 'PAY_PER_REQUEST'}),
  );
  assert.deepEqual(await failures(DDB_1, aws), [QUERY]);
  await addIndex(aws, 'ALL');
  assert.deepEqual(await failures(DDB_1, aws), []);
  await DDB_1.setup(aws);
  assert.deepEqual(await failures(DDB_1, aws), [QUERY, CAPACITY]);
});

test('fails when the index does not carry the order', async () => {
  const aws = createAws('100000000092');
  await DDB_1.setup(aws);
  await aws.dynamodb.send(
    new UpdateTableCommand({TableName, BillingMode: 'PAY_PER_REQUEST'}),
  );
  await addIndex(aws, 'KEYS_ONLY');
  assert.deepEqual(await failures(DDB_1, aws), [QUERY]);
});
