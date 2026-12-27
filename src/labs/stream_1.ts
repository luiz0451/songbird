import {
  CreateStreamCommand,
  DeleteStreamCommand,
  DescribeStreamSummaryCommand,
  ResourceNotFoundException,
  waitUntilStreamExists,
  waitUntilStreamNotExists,
  type StreamDescriptionSummary,
} from '@aws-sdk/client-kinesis';
import type {Aws} from '../floci/aws.ts';
import type {Lab} from './lab.ts';

const StreamName = 'clicks';
const WAIT = {minDelay: 1, maxDelay: 1, maxWaitTime: 30};

async function describeClicks({
  kinesis,
}: Aws): Promise<StreamDescriptionSummary | undefined> {
  const {StreamDescriptionSummary: stream} = await kinesis.send(
    new DescribeStreamSummaryCommand({StreamName}),
  );
  return stream;
}

export const STREAM_1: Lab = {
  id: 'stream-1',
  domain: 'performing',
  title: 'The clicks that were lost on Friday',
  brief: `The site of the shop sends every click to the **clicks** stream in Amazon Kinesis Data Streams. Two applications read it: one shows what is popular now, and the other feeds the data lake.

The data lake application broke on a Friday night. On Monday it was repaired, and the clicks of Friday were gone. The site now also sends up to **4 MB per second**, and some writes are refused.

1. The applications must be able to read again what arrived in the last **3 days**.
2. The stream must accept **4 MB per second**.

Press **t** to use the AWS CLI.`,
  startCommand:
    "aws kinesis describe-stream-summary --stream-name clicks --query 'StreamDescriptionSummary.[OpenShardCount,RetentionPeriodHours,StreamModeDetails]'",
  hint: `A stream keeps data for 24 hours, until you ask for more:

\`aws kinesis increase-stream-retention-period --stream-name clicks --retention-period-hours 72\`

Each shard accepts 1 MB, or 1,000 records, per second:

\`aws kinesis update-shard-count --stream-name clicks --target-shard-count 4 --scaling-type UNIFORM_SCALING\`

On-demand mode is also right.`,
  lesson: `A **stream** is not a queue. Reading does not remove anything, so many applications read the same data, each at its place, and can go back. Order is kept inside a shard, by partition key.

Capacity is the number of shards: 1 MB per second in, and 2 MB per second out, for each one. On-demand mode does this count for you.

The rest of the path, as the exam names it:

- Deliver to Amazon S3, Redshift or OpenSearch with no code: **Amazon Data Firehose**.
- Find the schema, and turn CSV into Parquet: **AWS Glue**.
- SQL over files in S3, paid by what is read: **Amazon Athena**.
- Permissions by table and column over the data lake: **AWS Lake Formation**.
- Spark and Hadoop with control of the cluster: **Amazon EMR**.
- A warehouse for constant, complex SQL: **Amazon Redshift**.`,
  docUrl:
    'https://docs.aws.amazon.com/streams/latest/dev/kinesis-extended-retention.html',
  checks: [
    {
      name: 'Three days can be read again',
      async passes(aws) {
        const {RetentionPeriodHours = 0} = (await describeClicks(aws)) ?? {};
        return RetentionPeriodHours >= 72;
      },
    },
    {
      name: 'It accepts 4 MB per second',
      async passes(aws) {
        const {OpenShardCount = 0, StreamModeDetails} =
          (await describeClicks(aws)) ?? {};
        return (
          StreamModeDetails?.StreamMode === 'ON_DEMAND' || OpenShardCount >= 4
        );
      },
    },
  ],
  async setup({kinesis}) {
    try {
      await kinesis.send(new DeleteStreamCommand({StreamName}));
      await waitUntilStreamNotExists({client: kinesis, ...WAIT}, {StreamName});
    } catch (error) {
      if (!(error instanceof ResourceNotFoundException)) throw error;
    }
    await kinesis.send(new CreateStreamCommand({StreamName, ShardCount: 2}));
    await waitUntilStreamExists({client: kinesis, ...WAIT}, {StreamName});
  },
};
