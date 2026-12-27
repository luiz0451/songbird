import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  AuthorizeSecurityGroupIngressCommand,
  CreateNetworkAclEntryCommand,
  DescribeNetworkAclsCommand,
  DescribeSecurityGroupsCommand,
  RevokeSecurityGroupIngressCommand,
} from '@aws-sdk/client-ec2';
import {createAws} from '../floci/aws.ts';
import {NET_1} from './net_1.ts';
import {failures} from './testing.ts';

const [, ANSWER, SSH, , OTHERS] = NET_1.checks.map(({name}) => name);

test('passes with the way back open and the group closed, and setup breaks it again', async () => {
  const aws = createAws('100000000161');
  const {ec2} = aws;
  await NET_1.setup(aws);
  assert.deepEqual(await failures(NET_1, aws), [ANSWER, OTHERS]);

  const {NetworkAcls = []} = await ec2.send(new DescribeNetworkAclsCommand({}));
  const NetworkAclId = NetworkAcls.find(
    ({IsDefault}) => !IsDefault,
  )?.NetworkAclId;
  await ec2.send(
    new CreateNetworkAclEntryCommand({
      NetworkAclId,
      Egress: true,
      RuleNumber: 110,
      Protocol: '6',
      PortRange: {From: 1024, To: 65535},
      CidrBlock: '10.0.1.0/24',
      RuleAction: 'allow',
    }),
  );
  const {SecurityGroups = []} = await ec2.send(
    new DescribeSecurityGroupsCommand({}),
  );
  const idOf = (name: string) =>
    SecurityGroups.find(({GroupName}) => GroupName === name)?.GroupId;
  const postgres = {IpProtocol: 'tcp', FromPort: 5432, ToPort: 5432};
  await ec2.send(
    new AuthorizeSecurityGroupIngressCommand({
      GroupId: idOf('database'),
      IpPermissions: [
        {...postgres, UserIdGroupPairs: [{GroupId: idOf('web')}]},
      ],
    }),
  );
  assert.deepEqual(await failures(NET_1, aws), [OTHERS]);
  await ec2.send(
    new RevokeSecurityGroupIngressCommand({
      GroupId: idOf('database'),
      IpPermissions: [{...postgres, IpRanges: [{CidrIp: '0.0.0.0/0'}]}],
    }),
  );
  assert.deepEqual(await failures(NET_1, aws), []);

  // Opening everything also lets the answer out, and is not a repair.
  await ec2.send(
    new CreateNetworkAclEntryCommand({
      NetworkAclId,
      Egress: false,
      RuleNumber: 90,
      Protocol: '-1',
      CidrBlock: '0.0.0.0/0',
      RuleAction: 'allow',
    }),
  );
  assert.deepEqual(await failures(NET_1, aws), [SSH]);

  await NET_1.setup(aws);
  assert.deepEqual(await failures(NET_1, aws), [ANSWER, OTHERS]);
});
