import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CreateNotificationCommand} from '@aws-sdk/client-budgets';
import {CreateTagsCommand, DescribeVolumesCommand} from '@aws-sdk/client-ec2';
import {createAws} from '../floci/aws.ts';
import {COST_1} from './cost_1.ts';
import {failures} from './testing.ts';

const [FORECAST, , TAGS] = COST_1.checks.map(({name}) => name);

test('passes with a forecast and the tag, and setup breaks it again', async () => {
  const aws = createAws('100000000211');
  await COST_1.setup(aws);
  assert.deepEqual(await failures(COST_1, aws), [FORECAST, TAGS]);

  await aws.budgets.send(
    new CreateNotificationCommand({
      AccountId: aws.accountId,
      BudgetName: 'shop-monthly',
      Notification: {
        NotificationType: 'FORECASTED',
        ComparisonOperator: 'GREATER_THAN',
        Threshold: 100,
      },
      Subscribers: [{SubscriptionType: 'EMAIL', Address: 'team@shop.example'}],
    }),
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
