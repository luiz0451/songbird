import {
  DescribeRuleCommand,
  ListTargetsByRuleCommand,
  PutRuleCommand,
  RemoveTargetsCommand,
  TestEventPatternCommand,
} from '@aws-sdk/client-eventbridge';
import {CreateTopicCommand} from '@aws-sdk/client-sns';
import type {Aws} from '../floci/aws.ts';
import type {Check, Lab} from './lab.ts';

const RULE = 'serious-findings';
const TOPIC = 'security-alerts';

async function matches(
  {events, accountId}: Aws,
  source: string,
  severity: number,
): Promise<boolean> {
  const {EventPattern, State} = await events.send(
    new DescribeRuleCommand({Name: RULE}),
  );
  const {Result} = await events.send(
    new TestEventPatternCommand({
      EventPattern,
      Event: JSON.stringify({
        id: '1',
        account: accountId,
        source,
        time: '2027-01-01T00:00:00Z',
        region: 'us-east-1',
        resources: [],
        'detail-type': 'GuardDuty Finding',
        detail: {severity, type: 'UnauthorizedAccess:EC2/SSHBruteForce'},
      }),
    }),
  );
  return State === 'ENABLED' && !!Result;
}

function expectMatch(
  name: string,
  expected: boolean,
  severities: readonly number[],
  source = 'aws.guardduty',
): Check {
  return {
    name,
    async passes(aws) {
      for (const severity of severities) {
        if ((await matches(aws, source, severity)) !== expected) return false;
      }
      return true;
    },
  };
}

export const DETECT_1: Lab = {
  id: 'detect-1',
  domain: 'secure',
  title: 'The alert that nobody reads',
  brief: `Amazon GuardDuty watches the account of the shop. Each finding becomes an event in Amazon EventBridge, with a \`severity\` from 1 to 10. The **serious-findings** rule matches **all** of them, so the team stopped reading. Last week someone also removed its target, and now nobody receives anything.

1. The rule must match findings of GuardDuty with a severity of **7 or more**.
2. It must ignore the others, and events of other services.
3. It must send them to the **security-alerts** topic in Amazon SNS.

Press **t** to use the AWS CLI. The checks give example findings to your rule.`,
  startCommand:
    "aws events describe-rule --name serious-findings --query '[State,EventPattern]'",
  hint: `A pattern can compare numbers:

\`{"source": ["aws.guardduty"], "detail": {"severity": [{"numeric": [">=", 7]}]}}\`

\`aws events put-rule --name serious-findings --event-pattern 'JSON'\`

\`aws sns list-topics\`

\`aws events put-targets --rule serious-findings --targets Id=alerts,Arn=TOPIC\``,
  lesson: `GuardDuty **detects**, and does not notify or act by itself. EventBridge is what connects a finding to an answer: a topic for people, or a function that isolates the instance.

The exam gives a sentence and asks for the service:

- Strange behavior in the logs and the network: **GuardDuty**.
- Personal data in Amazon S3: **Macie**.
- Known vulnerabilities in instances, images and functions: **Inspector**.
- All the findings and the compliance score in one place: **Security Hub**.
- The cause of a finding, with its history: **Detective**.
- Who called which API: **CloudTrail**. How a resource was configured: **AWS Config**.

In AWS, the topic also needs a policy that lets EventBridge publish.`,
  docUrl:
    'https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings_eventbridge.html',
  checks: [
    expectMatch('Matches the serious findings', true, [7, 8.5]),
    expectMatch('Ignores the others', false, [2, 6.9]),
    expectMatch('Ignores other services', false, [8], 'aws.inspector2'),
    {
      name: 'Sends them to security-alerts',
      async passes({events}) {
        const {Targets = []} = await events.send(
          new ListTargetsByRuleCommand({Rule: RULE}),
        );
        return Targets.some(({Arn}) => Arn?.endsWith(`:${TOPIC}`));
      },
    },
  ],
  async setup({events, sns}) {
    await sns.send(new CreateTopicCommand({Name: TOPIC}));
    await events.send(
      new PutRuleCommand({
        Name: RULE,
        State: 'ENABLED',
        // The defect: every finding, and no target.
        EventPattern: JSON.stringify({source: ['aws.guardduty']}),
      }),
    );
    const {Targets = []} = await events.send(
      new ListTargetsByRuleCommand({Rule: RULE}),
    );
    if (!Targets.length) return;
    await events.send(
      new RemoveTargetsCommand({
        Rule: RULE,
        Ids: Targets.flatMap(({Id}) => Id ?? []),
      }),
    );
  },
};
