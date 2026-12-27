import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createAws} from '../floci/aws.ts';
import {queueUrl} from './kit.ts';
import {putStack, StackError, updateStack} from './stack.ts';
import {DeleteQueueCommand} from '@aws-sdk/client-sqs';

const queue = (name: string, more = '') => `Resources:
  Orders:
    Type: AWS::SQS::Queue
    Properties:
      QueueName: ${name}
${more}`;

test('says whether the template changed something', async () => {
  const aws = createAws('100000000091');
  await putStack(aws, queue('orders'));
  assert.equal(await updateStack(aws, queue('orders')), 'unchanged');
  const more = '      VisibilityTimeout: 5\n';
  assert.equal(await updateStack(aws, queue('orders', more)), 'deployed');
});

test('a template that fails says why and leaves what was there', async () => {
  const aws = createAws('100000000092');
  await putStack(aws, queue('orders'));
  const role = `  Web:
    Type: AWS::IAM::Role
    Properties:
      RoleName: web
      AssumeRolePolicyDocument: {Version: "2012-10-17", Statement: []}
      Policies:
        - PolicyName: web
          PolicyDocument:
            Statement: [{Effect: Allow, Action: "sqs:*", Resource: {"Fn::GetAtt": [Missing, Arn]}}]
`;
  await assert.rejects(updateStack(aws, queue('orders', role)), error => {
    assert.ok(error instanceof StackError);
    assert.match(error.message, /ROLLBACK_COMPLETE\nWeb: .*Missing/);
    return true;
  });
  await queueUrl(aws, 'orders');
  await assert.rejects(updateStack(aws, 'Resources:\n  A: [x\n'), /YAML/);
});

test('starts over when the person deleted a piece by hand', async () => {
  const aws = createAws('100000000093');
  await putStack(aws, queue('orders'));
  await aws.sqs.send(
    new DeleteQueueCommand({QueueUrl: await queueUrl(aws, 'orders')}),
  );
  await putStack(aws, queue('orders'));
  await queueUrl(aws, 'orders');
});

test('refuses a reference to what is not in the template', async () => {
  const aws = createAws('100000000094');
  await putStack(aws, queue('orders'));
  for (const reference of [
    '!Ref Order',
    '!GetAtt Order.Arn',
    '!Sub "${Order.Arn}/*"',
  ]) {
    await assert.rejects(
      updateStack(aws, queue('orders', `      Tag: ${reference}\n`)),
      /Not in the template: Order$/,
    );
  }
  const fine = `      # !Ref Order
  Failed:
    Type: AWS::SQS::Queue
    Properties:
      QueueName: !Sub "\${AWS::Region}-\${Orders.QueueName}"
`;
  assert.equal(await updateStack(aws, queue('orders', fine)), 'deployed');
});
