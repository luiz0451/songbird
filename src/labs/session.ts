import type {Aws} from '../floci/aws.ts';
import type {Lab} from './lab.ts';
import {updateStack, type Deployment} from './stack.ts';

export interface LabState {
  phase:
    | 'preparing'
    | 'ready'
    | 'deploying'
    | 'checking'
    | 'checked'
    | 'failed';
  /** One for each check, in order. Undefined until the check ends. */
  results: ReadonlyArray<boolean | undefined>;
  error?: unknown;
  /** What came of the last template the person deployed. */
  deployment?: Deployment | {error: unknown};
}

export function isSolved({phase, results}: LabState): boolean {
  return phase === 'checked' && results.every(Boolean);
}

/** Runs one lab. The screen sends actions and draws the state that comes back. */
export class LabSession {
  state: LabState;
  /** As the person left it in the editor, deployed or not. */
  template: string;
  private busy = false;
  private prepared = false;
  private readonly listeners = new Set<(state: LabState) => void>();
  readonly lab: Lab;
  private readonly aws: Aws;

  constructor(lab: Lab, aws: Aws) {
    this.lab = lab;
    this.aws = aws;
    this.template = lab.template ?? '';
    this.state = {phase: 'preparing', results: this.noResults()};
  }

  /** Returns how to stop listening. */
  subscribe(listener: (state: LabState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Coming back to a lab finds it as the person left it. */
  async open(): Promise<void> {
    if (!this.prepared) await this.prepare();
  }

  /** The end of the program. The lab cannot be used after it. */
  async close(): Promise<void> {
    this.listeners.clear();
    await this.lab.teardown?.(this.aws);
  }

  prepare(): Promise<void> {
    return this.run(async () => {
      this.prepared = false;
      this.template = this.lab.template ?? '';
      this.update({phase: 'preparing', results: this.noResults()});
      await this.lab.setup(this.aws);
      this.prepared = true;
      this.update({phase: 'ready', results: this.noResults()});
    });
  }

  /** A template that fails is a mistake of the person, not of the lab. */
  async deploy(): Promise<void> {
    if (!this.prepared) return;
    await this.run(async () => {
      const results = this.noResults();
      this.update({phase: 'deploying', results});
      let deployment: LabState['deployment'];
      try {
        deployment = await updateStack(this.aws, this.template);
      } catch (error) {
        deployment = {error};
      }
      this.update({phase: 'ready', results, deployment});
    });
  }

  async check(): Promise<void> {
    if (!this.prepared) return;
    await this.run(async () => {
      let results = this.noResults();
      this.update({phase: 'checking', results});
      for (const [index, check] of this.lab.checks.entries()) {
        results = results.with(index, await check.passes(this.aws));
        this.update({phase: 'checking', results});
      }
      this.update({phase: 'checked', results});
    });
  }

  private noResults(): Array<boolean | undefined> {
    return this.lab.checks.map(() => undefined);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await action();
    } catch (error) {
      this.update({phase: 'failed', results: this.state.results, error});
    } finally {
      this.busy = false;
    }
  }

  private update(state: LabState): void {
    this.state = state;
    for (const listener of this.listeners) {
      listener(state);
    }
  }
}
