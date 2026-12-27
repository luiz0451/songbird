/** What is known about one lab, question or flashcard, by its id. */
export interface Review {
  /** Place in `INTERVAL_DAYS`. It grows with each right answer in its time. */
  box: number;
  /** ISO 8601. */
  seenAt: string;
}

export interface Score {
  right: number;
  total: number;
}

export function percent({right, total}: Score): number {
  return total ? Math.round((100 * right) / total) : 0;
}

export interface ExamResult extends Score {
  finishedAt: string;
}

export interface Progress {
  version: 1;
  reviews: Readonly<Record<string, Review>>;
  exams: readonly ExamResult[];
}

export class ProgressFormatError extends Error {
  override name = 'ProgressFormatError';
}

export const NO_PROGRESS: Progress = {version: 1, reviews: {}, exams: []};

/** Days until something comes back. A wrong answer comes back right away. */
const INTERVAL_DAYS = [0, 1, 3, 7, 14, 30] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

export function dueAt({box, seenAt}: Review): Date {
  const days = INTERVAL_DAYS[box] ?? INTERVAL_DAYS[INTERVAL_DAYS.length - 1];
  return new Date(Date.parse(seenAt) + (days ?? 0) * DAY_MS);
}

export type Standing = 'new' | 'due' | 'learned';

export function standingOf(
  {reviews}: Progress,
  id: string,
  now: Date,
): Standing {
  const review = reviews[id];
  if (!review) return 'new';
  return dueAt(review) <= now ? 'due' : 'learned';
}

export function recordAnswer(
  progress: Progress,
  id: string,
  isRight: boolean,
  now: Date,
): Progress {
  const last = progress.reviews[id];
  // Right again before its time says little about memory, so nothing changes.
  if (isRight && standingOf(progress, id, now) === 'learned') return progress;
  const box = isRight
    ? Math.min((last?.box ?? 0) + 1, INTERVAL_DAYS.length - 1)
    : 0;
  return {
    ...progress,
    reviews: {...progress.reviews, [id]: {box, seenAt: now.toISOString()}},
  };
}

/** What to study now: the most overdue first, then what is new. */
export function studyQueue<Item extends {id: string}>(
  items: readonly Item[],
  progress: Progress,
  now: Date,
): Item[] {
  const dueTime = ({id}: Item) => {
    const review = progress.reviews[id];
    return review ? dueAt(review).getTime() : Infinity;
  };
  return items
    .filter(({id}) => standingOf(progress, id, now) !== 'learned')
    .toSorted((one, other) => {
      const [first, second] = [dueTime(one), dueTime(other)];
      return first === second ? 0 : first - second;
    });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isReview(value: unknown): value is Review {
  return isRecord(value) && isCount(value['box']) && isDate(value['seenAt']);
}

function isExam(value: unknown): value is ExamResult {
  return (
    isRecord(value) &&
    isDate(value['finishedAt']) &&
    isCount(value['right']) &&
    isCount(value['total'])
  );
}

function isProgress(value: unknown): value is Progress {
  return (
    isRecord(value) &&
    value['version'] === 1 &&
    isRecord(value['reviews']) &&
    Object.values(value['reviews']).every(isReview) &&
    Array.isArray(value['exams']) &&
    value['exams'].every(isExam)
  );
}

export function parseProgress(text: string): Progress {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw new ProgressFormatError('It is not JSON.', {cause: error});
  }
  if (!isProgress(value)) {
    throw new ProgressFormatError('It is not in the format of this version.');
  }
  return value;
}
