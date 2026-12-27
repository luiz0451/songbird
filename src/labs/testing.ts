import type {Aws} from '../floci/aws.ts';
import type {Lab} from './lab.ts';

/** One at a time, as in the program: the checks share what they look at. */
export async function failures(lab: Lab, aws: Aws): Promise<string[]> {
  const failed: string[] = [];
  for (const check of lab.checks) {
    if (!(await check.passes(aws))) failed.push(check.name);
  }
  return failed;
}
