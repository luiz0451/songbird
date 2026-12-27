import type {Aws} from '../floci/aws.ts';

export interface Check {
  name: string;
  passes(aws: Aws): Promise<boolean>;
}

/** A broken scenario that the person repairs and the checks verify. */
export interface Lab {
  id: string;
  title: string;
  /** Markdown shown while the person works. */
  brief: string;
  /** Shown in the command line, as a way to start looking at the problem. */
  startCommand: string;
  hint: string;
  /** Markdown shown once every check passes. */
  lesson: string;
  docUrl: string;
  checks: readonly Check[];
  /** Repeatable. Replaces only what the lab itself created. */
  setup(aws: Aws): Promise<void>;
}
