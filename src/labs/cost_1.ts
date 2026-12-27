import {
  CreateBudgetCommand,
  DeleteBudgetCommand,
  DescribeBudgetCommand,
  DescribeNotificationsForBudgetCommand,
  DescribeSubscribersForNotificationCommand,
  NotFoundException,
} from '@aws-sdk/client-budgets';
import {
  CreateVolumeCommand,
  DeleteVolumeCommand,
  DescribeVolumesCommand,
} from '@aws-sdk/client-ec2';
import type {Aws} from '../floci/aws.ts';
import type {Lab} from './lab.ts';

const BudgetName = 'shop-monthly';
const LIMIT = 100;
const VOLUMES = [
  {name: 'orders-data', project: 'shop'},
  {name: 'reports-data', project: undefined},
];

async function volumesOf({ec2}: Aws) {
  const {Volumes = []} = await ec2.send(new DescribeVolumesCommand({}));
  return Volumes;
}

/** Whether someone hears about a forecast at or below the limit. */
async function warnsBefore({budgets, accountId}: Aws): Promise<boolean> {
  const budget = {AccountId: accountId, BudgetName};
  const {Notifications = []} = await budgets.send(
    new DescribeNotificationsForBudgetCommand(budget),
  );
  for (const Notification of Notifications) {
    const {NotificationType, ComparisonOperator, Threshold = 0} = Notification;
    if (
      NotificationType !== 'FORECASTED' ||
      ComparisonOperator !== 'GREATER_THAN' ||
      Threshold > 100
    ) {
      continue;
    }
    const {Subscribers = []} = await budgets.send(
      new DescribeSubscribersForNotificationCommand({...budget, Notification}),
    );
    if (Subscribers.length) return true;
  }
  return false;
}

export const COST_1: Lab = {
  id: 'cost-1',
  domain: 'cost',
  title: 'The warning that arrives with the bill',
  brief: `The shop has a budget of **${LIMIT} dollars** a month, called **${BudgetName}**. It sends an email when the money is already spent. In the last three months the warning came too late.

The finance team also wants the cost of each project. Some resources have the \`project\` tag and some do not.

1. The team must be warned when AWS **forecasts** that the month will pass the budget.
2. The limit stays at ${LIMIT} dollars.
3. Every volume must have the \`project\` tag. The one that has none is of the \`reports\` project.

Press **t** to use the AWS CLI. The emails are not sent.`,
  startCommand: `aws budgets describe-notifications-for-budget --account-id $(aws sts get-caller-identity --query Account --output text) --budget-name ${BudgetName}`,
  hint: `A budget can have more than one notification:

\`aws budgets create-notification --account-id ACCOUNT --budget-name ${BudgetName} --notification NotificationType=FORECASTED,ComparisonOperator=GREATER_THAN,Threshold=100 --subscribers SubscriptionType=EMAIL,Address=team@shop.example\`

\`aws ec2 describe-volumes --query 'Volumes[].[VolumeId,Tags]'\`

\`aws ec2 create-tags --resources ID --tags Key=project,Value=reports\``,
  lesson: `A budget can look at the **actual** cost or at the **forecast**. Only the second one gives time to act. A budget action can also apply a policy or stop instances by itself.

A tag only shows up in the bill after someone activates it as a **cost allocation tag**, and only from that day on.

The exam gives a verb and asks for the tool:

- Be warned, or act, at a limit: **AWS Budgets**.
- See and compare the past, and the forecast: **Cost Explorer**.
- Every line, by hour, to query with Athena: **Cost and Usage Report**.
- The right size for an instance or a volume: **Compute Optimizer**.
- A strange cost that nobody planned: **Cost Anomaly Detection**.`,
  docUrl:
    'https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html',
  checks: [
    {
      name: 'The team hears about the forecast',
      passes: warnsBefore,
    },
    {
      name: `The limit is still ${LIMIT} dollars`,
      async passes({budgets, accountId}) {
        const {Budget} = await budgets.send(
          new DescribeBudgetCommand({AccountId: accountId, BudgetName}),
        );
        return Number(Budget?.BudgetLimit?.Amount) === LIMIT;
      },
    },
    {
      name: 'Every volume says its project',
      async passes(aws) {
        const projects = (await volumesOf(aws)).map(
          ({Tags = []}) => Tags.find(({Key}) => Key === 'project')?.Value,
        );
        return (
          projects.length === VOLUMES.length &&
          projects.includes('shop') &&
          projects.includes('reports')
        );
      },
    },
  ],
  async setup(aws) {
    const {budgets, ec2, accountId: AccountId} = aws;
    try {
      await budgets.send(new DeleteBudgetCommand({AccountId, BudgetName}));
    } catch (error) {
      if (!(error instanceof NotFoundException)) throw error;
    }
    await budgets.send(
      new CreateBudgetCommand({
        AccountId,
        Budget: {
          BudgetName,
          BudgetType: 'COST',
          TimeUnit: 'MONTHLY',
          BudgetLimit: {Amount: String(LIMIT), Unit: 'USD'},
        },
        NotificationsWithSubscribers: [
          {
            // The defect: when it is already spent.
            Notification: {
              NotificationType: 'ACTUAL',
              ComparisonOperator: 'GREATER_THAN',
              Threshold: 100,
            },
            Subscribers: [
              {SubscriptionType: 'EMAIL', Address: 'team@shop.example'},
            ],
          },
        ],
      }),
    );
    for (const {VolumeId} of await volumesOf(aws)) {
      await ec2.send(new DeleteVolumeCommand({VolumeId}));
    }
    for (const {name, project} of VOLUMES) {
      await ec2.send(
        new CreateVolumeCommand({
          AvailabilityZone: 'us-east-1a',
          Size: 20,
          VolumeType: 'gp3',
          TagSpecifications: [
            {
              ResourceType: 'volume',
              Tags: [
                {Key: 'Name', Value: name},
                ...(project ? [{Key: 'project', Value: project}] : []),
              ],
            },
          ],
        }),
      );
    }
  },
};
