import assert from 'node:assert/strict';
import type {Aws} from '../floci/aws.ts';
import type {Lab} from './lab.ts';
import {updateStack} from './stack.ts';

/** One at a time, as in the program: the checks share what they look at. */
export async function failures(lab: Lab, aws: Aws): Promise<string[]> {
  const failed: string[] = [];
  for (const check of lab.checks) {
    if (!(await check.passes(aws))) failed.push(check.name);
  }
  return failed;
}

/** Repairs the lab as the person does in the editor of the template. */
export async function deployEdited(
  {template = ''}: Lab,
  aws: Aws,
  ...changes: ReadonlyArray<readonly [before: string, after: string]>
): Promise<void> {
  let edited = template;
  for (const [before, after] of changes) {
    assert.ok(edited.includes(before), `Not in the template: ${before}`);
    edited = edited.replace(before, () => after);
  }
  await updateStack(aws, edited);
}
