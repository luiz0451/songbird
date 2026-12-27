import type {Aws} from '../floci/aws.ts';
import type {Lab} from './lab.ts';

export interface LabState {
  phase: 'preparing' | 'ready' | 'checking' | 'checked' | 'failed';
  /** One for each check, in order. Undefined until the check ends. */
  results: ReadonlyArray<boolean | undefined>;
  error?: unknown;
}

/** Runs one lab. The screen sends actions and draws the state that comes back. */
export class LabSession {
  state: LabState;
  private busy = false;
  private prepared = false;
  private readonly listeners: Array<(state: LabState) => void> = [];
  readonly lab: Lab;
  private readonly aws: Aws;

  constructor(lab: Lab, aws: Aws) {
    this.lab = lab;
    this.aws = aws;
    this.state = {phase: 'preparing', results: this.noResults()};
  }

  subscribe(listener: (state: LabState) => void): void {
    this.listeners.push(listener);
  }

  prepare(): Promise<void> {
    return this.run(async () => {
      this.prepared = false;
      this.update({phase: 'preparing', results: this.noResults()});
      await this.lab.setup(this.aws);
      this.prepared = true;
      this.update({phase: 'ready', results: this.noResults()});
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
