import {setTimeout} from 'node:timers/promises';
import type {Aws} from '../floci/aws.ts';
import type {Resource} from './infra.ts';
import {readInfra} from './readers.ts';

const INTERVAL_MS = 1500;
/** One failure is normal: a resource may go away in the middle of a read. */
const MAX_FAILURES = 2;

/** Tells what exists, again and again, whoever changed it. */
export async function watchInfra(
  aws: Aws,
  onRead: (infra: readonly Resource[] | undefined) => void,
  signal: AbortSignal,
): Promise<void> {
  let failures = 0;
  while (!signal.aborted) {
    try {
      const infra = await readInfra(aws);
      failures = 0;
      if (!signal.aborted) onRead(infra);
    } catch {
      // The reason does not matter here: the lab reports its own errors.
      failures += 1;
      if (failures >= MAX_FAILURES && !signal.aborted) onRead(undefined);
    }
    await setTimeout(INTERVAL_MS, undefined, {signal}).catch(() => undefined);
  }
}
