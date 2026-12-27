import {
  BatchWriteItemCommand,
  CreateTableCommand,
  DeleteTableCommand,
  DescribeTableCommand,
  QueryCommand,
  ResourceNotFoundException,
  waitUntilTableExists,
  waitUntilTableNotExists,
  type TableDescription,
} from '@aws-sdk/client-dynamodb';
import type {Aws} from '../floci/aws.ts';
import type {Lab} from './lab.ts';

const TableName = 'orders';
const WAIT = {minDelay: 1, maxDelay: 1, maxWaitTime: 30};
const ORDERS = [
  ['1001', 'ana', 'teapot'],
  ['1002', 'rui', 'cup'],
  ['1003', 'ana', 'kettle'],
] as const;

async function describeOrders({dynamodb}: Aws): Promise<TableDescription> {
  const {Table = {}} = await dynamodb.send(
    new DescribeTableCommand({TableName}),
  );
  return Table;
}

export const DDB_1: Lab = {
  id: 'ddb-1',
  domain: 'performing',
  title: 'The page that reads every order',
  brief: `The **orders** table in Amazon DynamoDB has \`order_id\` as its partition key. The page "my orders" needs the orders of one customer. The application reads the **whole table** with a Scan and throws the rest away. It gets slower, and more expensive, with each sale.

Traffic also comes in peaks that nobody can predict. The table has a fixed capacity: it is throttled in the peaks and idle at night.

1. Make it possible to **Query** the orders by \`customer\`, with every attribute of the order.
2. Make the table follow the traffic with no capacity to plan.

Press **t** to use the AWS CLI. The table has three orders, two of them from \`ana\`.`,
  startCommand:
    "aws dynamodb describe-table --table-name orders --query 'Table.[KeySchema,GlobalSecondaryIndexes,BillingModeSummary]'",
  hint: `A Query needs the partition key of the table **or of an index**. A global secondary index can have another key, and can be added to a table that exists.

First the capacity, so that the index needs none:

\`aws dynamodb update-table --table-name orders --billing-mode PAY_PER_REQUEST\`

\`aws dynamodb update-table --table-name orders --attribute-definitions AttributeName=customer,AttributeType=S --global-secondary-index-updates 'JSON'\`

\`[{"Create": {"IndexName": "by-customer", "KeySchema": [{"AttributeName": "customer", "KeyType": "HASH"}], "Projection": {"ProjectionType": "ALL"}}}]\``,
  lesson: `A **Scan** reads, and charges for, every item before it filters. A **Query** goes to one partition. When a new question has another key, the answer is a global secondary index. A local secondary index keeps the partition key of the table, and can only be created with it.

**On-demand** capacity charges by request and fits traffic that is unpredictable. **Provisioned** capacity with auto scaling costs less when the traffic is steady.

DynamoDB Accelerator (DAX) is a cache for the same reads again and again, in microseconds. It would not repair a Scan.`,
  docUrl:
    'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html',
  checks: [
    {
      name: 'A Query finds the orders of one customer',
      async passes(aws) {
        const {GlobalSecondaryIndexes = []} = await describeOrders(aws);
        const index = GlobalSecondaryIndexes.find(({KeySchema = []}) =>
          KeySchema.some(
            ({AttributeName, KeyType}) =>
              AttributeName === 'customer' && KeyType === 'HASH',
          ),
        );
        if (!index) return false;
        const {Items = []} = await aws.dynamodb.send(
          new QueryCommand({
            TableName,
            IndexName: index.IndexName,
            KeyConditionExpression: 'customer = :customer',
            ExpressionAttributeValues: {':customer': {S: 'ana'}},
          }),
        );
        const products = new Set(Items.map(({product}) => product?.S));
        return products.has('teapot') && products.has('kettle');
      },
    },
    {
      name: 'The table follows the traffic by itself',
      async passes(aws) {
        const {BillingModeSummary} = await describeOrders(aws);
        return BillingModeSummary?.BillingMode === 'PAY_PER_REQUEST';
      },
    },
  ],
  async setup({dynamodb}) {
    try {
      await dynamodb.send(new DeleteTableCommand({TableName}));
      await waitUntilTableNotExists({client: dynamodb, ...WAIT}, {TableName});
    } catch (error) {
      if (!(error instanceof ResourceNotFoundException)) throw error;
    }
    await dynamodb.send(
      new CreateTableCommand({
        TableName,
        AttributeDefinitions: [{AttributeName: 'order_id', AttributeType: 'S'}],
        KeySchema: [{AttributeName: 'order_id', KeyType: 'HASH'}],
        ProvisionedThroughput: {ReadCapacityUnits: 5, WriteCapacityUnits: 5},
      }),
    );
    await waitUntilTableExists({client: dynamodb, ...WAIT}, {TableName});
    await dynamodb.send(
      new BatchWriteItemCommand({
        RequestItems: {
          [TableName]: ORDERS.map(([id, customer, product]) => ({
            PutRequest: {
              Item: {
                order_id: {S: id},
                customer: {S: customer},
                product: {S: product},
              },
            },
          })),
        },
      }),
    );
  },
};
