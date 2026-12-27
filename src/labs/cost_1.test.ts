import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {test} from 'node:test';
import {promisify} from 'node:util';
import {CreateTagsCommand, DescribeVolumesCommand} from '@aws-sdk/client-ec2';
import {createAws, localAwsEnv} from '../floci/aws.ts';
import {COST_1} from './cost_1.ts';
import {failures} from './testing.ts';

const [FORECAST, , TAGS] = COST_1.checks.map(({name}) => name);

test('passes with a forecast and the tag, and setup breaks it again', async () => {
  const aws = createAws('100000000211');
  await COST_1.setup(aws);
  assert.deepEqual(await failures(COST_1, aws), [FORECAST, TAGS]);

  // With the AWS CLI, which sends the threshold as 100.0.
  await promisify(execFile)(
    'aws',
    `budgets create-notification --account-id ${aws.accountId}
      --budget-name shop-monthly
      --notification NotificationType=FORECASTED,ComparisonOperator=GREATER_THAN,Threshold=100
      --subscribers SubscriptionType=EMAIL,Address=team@shop.example`.split(
      /\s+/,
    ),
    {env: localAwsEnv(aws, process.env)},
  );
  const {Volumes = []} = await aws.ec2.send(new DescribeVolumesCommand({}));
  const untagged = Volumes.find(
    ({Tags = []}) => !Tags.some(({Key}) => Key === 'project'),
  );
  await aws.ec2.send(
    new CreateTagsCommand({
      Resources: [untagged?.VolumeId ?? ''],
      Tags: [{Key: 'project', Value: 'reports'}],
    }),
  );
  assert.deepEqual(await failures(COST_1, aws), []);

  await COST_1.setup(aws);
  assert.deepEqual(await failures(COST_1, aws), [FORECAST, TAGS]);
});
