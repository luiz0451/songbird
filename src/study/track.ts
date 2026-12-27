import type {Block, Topic} from '../content/content.ts';
import type {Progress} from './progress.ts';

export interface Step {
  kind: 'probe' | 'note' | 'lab' | 'practice' | 'cards';
  /** What it goes through, by the ids that the progress is kept under. */
  ids: readonly string[];
  /** How many of them are done. */
  done: number;
  isDone: boolean;
}

/** One place in the track: a topic, or the lab at the end of a block. */
export interface Stop {
  id: string;
  block: Block;
  /** Undefined for the lab of the block. */
  topic?: Topic;
  steps: readonly Step[];
}

function stepOf(
  kind: Step['kind'],
  ids: readonly string[],
  isEnough: (id: string) => boolean,
): Step {
  const done = ids.filter(isEnough).length;
  return {kind, ids, done, isDone: done === ids.length};
}

/** The way through a topic: try, read, repair, practice and remember. */
export function stepsOf(topic: Topic, {reviews}: Progress): Step[] {
  const isTried = (id: string) => reviews[id] !== undefined;
  // A wrong answer sends an item back to box 0, and opens its step again.
  const isKnown = (id: string) => (reviews[id]?.box ?? 0) > 0;
  return [
    stepOf('probe', topic.probe, isTried),
    stepOf('note', [topic.id], isKnown),
    stepOf('lab', [topic.lab], isKnown),
    stepOf('practice', [...topic.probe, ...topic.practice], isKnown),
    stepOf('cards', topic.cards, isKnown),
  ];
}

export function stopsOf(
  blocks: readonly Block[],
  topics: readonly Topic[],
  progress: Progress,
): Stop[] {
  return blocks.flatMap(block => [
    ...block.topics.flatMap((id): Stop[] => {
      const topic = topics.find(item => item.id === id);
      return topic ? [{id, block, topic, steps: stepsOf(topic, progress)}] : [];
    }),
    {
      id: block.lab,
      block,
      steps: [
        stepOf('lab', [block.lab], id => (progress.reviews[id]?.box ?? 0) > 0),
      ],
    },
  ]);
}

export function isStopDone({steps}: Stop): boolean {
  return steps.every(({isDone}) => isDone);
}

/** The first place with something to do, or the last one. */
export function currentStop(stops: readonly Stop[]): Stop | undefined {
  return stops.find(stop => !isStopDone(stop)) ?? stops.at(-1);
}
