import type {Resource} from './infra.ts';

/** For how many reads something new stays marked. */
const FRESH_READS = 3;

/** Gives, for each read, the ARNs of what changed a moment ago. */
export function createChangeTracker(): (
  infra: readonly Resource[],
) => ReadonlySet<string> {
  let known: Map<string, string> | undefined;
  const fresh = new Map<string, number>();
  return infra => {
    for (const [arn, reads] of fresh) {
      if (reads > 1) fresh.set(arn, reads - 1);
      else fresh.delete(arn);
    }
    const now = new Map(infra.map(item => [item.arn, JSON.stringify(item)]));
    // The first read is all new, so nothing in it is news.
    if (known) {
      for (const [arn, content] of now) {
        if (known.get(arn) !== content) fresh.set(arn, FRESH_READS);
      }
    }
    known = now;
    return new Set(fresh.keys());
  };
}
