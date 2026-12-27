import type {Domain} from '../content/content.ts';
import type {Aws} from '../floci/aws.ts';

export interface Check {
  name: string;
  passes(aws: Aws): Promise<boolean>;
}

/** A broken scenario that the person repairs and the checks verify. */
export interface Lab {
  /** Never changes: the progress of the person is kept under it. */
  id: string;
  domain: Domain;
  title: string;
  /** Markdown shown while the person works. */
  brief: string;
  /** Shown in the command line, as a way to start looking at the problem. */
  startCommand: string;
  hint: string;
  /** Markdown shown once every check passes. */
  lesson: string;
  docUrl: string;
  /**
   * CloudFormation, in YAML and with the defect. The setup makes a stack of it,
   * and the person can edit it and deploy it again.
   */
  template?: string;
  checks: readonly Check[];
  /** Repeatable. Replaces only what the lab itself created. */
  setup(aws: Aws): Promise<void>;
  /** Stops what would keep using the computer after the program ends. */
  teardown?(aws: Aws): Promise<void>;
}
