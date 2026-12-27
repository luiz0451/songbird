import type {Link} from './infra.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** IAM accepts one value or a list of them, in most places. */
function asList(value: unknown): unknown[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function summary(actions: readonly string[]): string {
  const [first = '', ...rest] = actions;
  return rest.length > 1 ? `${first} +${rest.length}` : actions.join(', ');
}

/** One link for each resource of each statement of a policy document. */
export function policyLinks(document: string): Link[] {
  const policy: unknown = JSON.parse(document);
  if (!isRecord(policy)) return [];
  return asList(policy['Statement'])
    .filter(isRecord)
    .flatMap(statement => {
      const actions = [
        ...asList(statement['Action']).map(String),
        ...asList(statement['NotAction']).map(
          action => `not ${String(action)}`,
        ),
      ];
      const resources = [
        ...asList(statement['Resource']).map(String),
        ...asList(statement['NotResource']).map(arn => `not ${String(arn)}`),
      ];
      return resources.map((to): Link => ({
        kind: statement['Effect'] === 'Deny' ? 'deny' : 'allow',
        label: summary(actions),
        to,
      }));
    });
}
