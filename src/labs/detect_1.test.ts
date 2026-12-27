import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PutRuleCommand, PutTargetsCommand} from '@aws-sdk/client-eventbridge';
import {createAws} from '../floci/aws.ts';
import {DETECT_1} from './detect_1.ts';
import {failures} from './testing.ts';

const Name = 'serious-findings';
const [SERIOUS, OTHERS, SERVICES, TARGET] = DETECT_1.checks.map(
  ({name}) => name,
);

test('passes with the right pattern and target, and setup breaks it again', async () => {
  const aws = createAws('100000000171');
  const {events} = aws;
  const putPattern = (pattern: object, State: 'ENABLED' | 'DISABLED') =>
    events.send(
      new PutRuleCommand({Name, State, EventPattern: JSON.stringify(pattern)}),
    );
  const severity = [{numeric: ['>=', 7]}];
  await DETECT_1.setup(aws);
  assert.deepEqual(await failures(DETECT_1, aws), [OTHERS, TARGET]);

  await events.send(
    new PutTargetsCommand({
      Rule: Name,
      Targets: [
        {
          Id: 'alerts',
          Arn: `arn:aws:sns:us-east-1:${aws.accountId}:security-alerts`,
        },
      ],
    }),
  );
  await putPattern({detail: {severity}}, 'ENABLED');
  assert.deepEqual(await failures(DETECT_1, aws), [SERVICES]);
  const right = {source: ['aws.guardduty'], detail: {severity}};
  await putPattern(right, 'ENABLED');
  assert.deepEqual(await failures(DETECT_1, aws), []);
  await putPattern(right, 'DISABLED');
  assert.deepEqual(await failures(DETECT_1, aws), [SERIOUS]);

  await DETECT_1.setup(aws);
  assert.deepEqual(await failures(DETECT_1, aws), [OTHERS, TARGET]);
});
