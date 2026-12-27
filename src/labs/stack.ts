import {
  CreateStackCommand,
  DeleteStackCommand,
  DescribeStackEventsCommand,
  DescribeStackResourceCommand,
  DescribeStacksCommand,
  UpdateStackCommand,
  type StackEvent,
} from '@aws-sdk/client-cloudformation';
import {setTimeout} from 'node:timers/promises';
import type {Aws} from '../floci/aws.ts';

/** Each lab has its own account, so one name is enough. */
const STACK = {StackName: 'lab'};
const CAPABILITIES = {Capabilities: ['CAPABILITY_NAMED_IAM' as const]};
const POLL_MS = 300;
const MAX_POLLS = 200;

/** The stack did not get to what the template asks for. */
export class StackError extends Error {
  override name = 'StackError';
}

function says(error: unknown, text: string): boolean {
  return error instanceof Error && error.message.includes(text);
}

/** The status where the stack stops, or undefined when there is no stack. */
async function settle({cloudformation}: Aws): Promise<string | undefined> {
  for (let poll = 0; poll < MAX_POLLS; poll += 1) {
    try {
      const {Stacks = []} = await cloudformation.send(
        new DescribeStacksCommand(STACK),
      );
      const status = Stacks[0]?.StackStatus;
      if (!status?.endsWith('_IN_PROGRESS')) return status;
    } catch (error) {
      if (says(error, 'does not exist')) return undefined;
      throw error;
    }
    await setTimeout(POLL_MS);
  }
  throw new StackError('The stack takes too long to finish.');
}

/** What failed since the last create, update or delete. */
async function lastFailures({cloudformation}: Aws): Promise<StackEvent[]> {
  const {StackEvents = []} = await cloudformation.send(
    new DescribeStackEventsCommand(STACK),
  );
  // The newest comes first.
  const start = StackEvents.findIndex(
    ({ResourceType, ResourceStatus = ''}) =>
      ResourceType === 'AWS::CloudFormation::Stack' &&
      /^(CREATE|UPDATE|DELETE)_IN_PROGRESS$/.test(ResourceStatus),
  );
  return StackEvents.slice(0, start < 0 ? undefined : start).filter(
    ({ResourceType, ResourceStatus}) =>
      ResourceType !== 'AWS::CloudFormation::Stack' &&
      ResourceStatus?.endsWith('_FAILED'),
  );
}

async function expectStatus(aws: Aws, expected: string): Promise<void> {
  const status = await settle(aws);
  if (status === expected) return;
  const reasons = (await lastFailures(aws)).map(
    ({LogicalResourceId, ResourceStatusReason}) =>
      `${LogicalResourceId}: ${ResourceStatusReason}`,
  );
  throw new StackError([status, ...reasons].join('\n'));
}

async function removeStack(aws: Aws): Promise<void> {
  const remove = (RetainResources?: string[]) =>
    aws.cloudformation.send(
      new DeleteStackCommand({...STACK, RetainResources}),
    );
  await remove();
  if ((await settle(aws)) !== 'DELETE_FAILED') return;
  // A bucket with files, or what the person already deleted by hand.
  const failed = await lastFailures(aws);
  await remove(failed.flatMap(({LogicalResourceId: id}) => id ?? []));
  const status = await settle(aws);
  if (status) throw new StackError(`The old stack stays: ${status}`);
}

/** Replaces the stack of the lab with a new one. */
export async function putStack(aws: Aws, template: string): Promise<void> {
  await removeStack(aws);
  await aws.cloudformation.send(
    new CreateStackCommand({
      ...STACK,
      ...CAPABILITIES,
      TemplateBody: template,
    }),
  );
  await expectStatus(aws, 'CREATE_COMPLETE');
}

/** Every `!Ref`, `!GetAtt` and `${}` to a name that the template lacks. */
function brokenReferences(template: string): string[] {
  const yaml = template.replaceAll(/(?<=^|\s)#.*/gm, '');
  const names = new Set(
    Array.from(yaml.matchAll(/^\s*(\w+):/gm), ([, name]) => name),
  );
  const references = yaml.matchAll(
    /!(?:Ref|GetAtt)\s+["']?(\w+)(?![\w:])|\$\{(\w+)(?:\.\w+)*\}/g,
  );
  return Array.from(references, ([, ref, sub]) => ref ?? sub ?? '').filter(
    name => !names.has(name),
  );
}

export type Deployment = 'deployed' | 'unchanged';

/** When it fails, CloudFormation goes back to what was there. */
export async function updateStack(
  aws: Aws,
  template: string,
): Promise<Deployment> {
  // AWS refuses these. Floci creates the resource without the value.
  const broken = brokenReferences(template);
  if (broken.length) {
    throw new StackError(`Not in the template: ${broken.join(', ')}`);
  }
  try {
    await aws.cloudformation.send(
      new UpdateStackCommand({
        ...STACK,
        ...CAPABILITIES,
        TemplateBody: template,
      }),
    );
  } catch (error) {
    if (says(error, 'No updates are to be performed')) return 'unchanged';
    throw error;
  }
  await expectStatus(aws, 'UPDATE_COMPLETE');
  return 'deployed';
}

/** The id that AWS gave to a resource of the template. */
export async function stackResource(
  {cloudformation}: Aws,
  LogicalResourceId: string,
): Promise<string> {
  const {StackResourceDetail} = await cloudformation.send(
    new DescribeStackResourceCommand({...STACK, LogicalResourceId}),
  );
  const id = StackResourceDetail?.PhysicalResourceId;
  if (!id) throw new Error(`No ${LogicalResourceId} in the stack`);
  return id;
}
