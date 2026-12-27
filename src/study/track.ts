import type {Topic} from '../content/content.ts';
import type {Progress} from './progress.ts';

export interface Step {
  kind: 'probe' | 'note' | 'lab' | 'practice' | 'cards';
  /** What it goes through, by the ids that the progress is kept under. */
  ids: readonly string[];
  isDone: boolean;
}

/** The way through a topic: try, read, repair, practice and remember. */
export function stepsOf(topic: Topic, {reviews}: Progress): Step[] {
  const isTried = (id: string) => reviews[id] !== undefined;
  // A wrong answer sends an item back to box 0, and opens its step again.
  const isKnown = (id: string) => (reviews[id]?.box ?? 0) > 0;
  const step = (
    kind: Step['kind'],
    ids: readonly string[],
    isEnough = isKnown,
  ): Step => ({kind, ids, isDone: ids.every(isEnough)});
  return [
    step('probe', topic.probe, isTried),
    step('note', [topic.id]),
    step('lab', [topic.lab]),
    step('practice', [...topic.probe, ...topic.practice]),
    step('cards', topic.cards),
  ];
}

/** The first topic with something to do, or the last one. */
export function currentTopic(
  topics: readonly Topic[],
  progress: Progress,
): Topic | undefined {
  return (
    topics.find(topic =>
      stepsOf(topic, progress).some(({isDone}) => !isDone),
    ) ?? topics.at(-1)
  );
}
