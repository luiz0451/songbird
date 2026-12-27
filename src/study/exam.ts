import {
  DOMAIN_IDS,
  DOMAINS,
  type Domain,
  type Question,
} from '../content/content.ts';
import type {Score} from './progress.ts';

/** The real exam: 65 questions in 130 minutes. */
export const EXAM_SIZE = 65;
export const MINUTES_PER_QUESTION = 2;

/** A number from 0, inclusive, to 1, exclusive, as `Math.random` gives. */
export type Random = () => number;

export function shuffle<Item>(items: readonly Item[], random: Random): Item[] {
  return items
    .map(item => ({item, order: random()}))
    .toSorted((one, other) => one.order - other.order)
    .map(({item}) => item);
}

/** So that nobody learns the place of the right option. */
export function shuffleOptions(question: Question, random: Random): Question {
  return {...question, options: shuffle(question.options, random)};
}

/**
 * Picks questions in the proportion of the exam. When a domain has too few,
 * the others fill its place.
 */
export function pickExam(
  questions: readonly Question[],
  size: number,
  random: Random,
): Question[] {
  const pool = shuffle(questions, random);
  const picked = new Set(
    DOMAIN_IDS.flatMap(domain =>
      pool
        .filter(question => question.domain === domain)
        .slice(0, Math.floor((size * DOMAINS[domain].weight) / 100)),
    ),
  );
  for (const question of pool) {
    if (picked.size >= size) break;
    picked.add(question);
  }
  return shuffle([...picked], random);
}

export function correctCount({options}: Question): number {
  return options.filter(({isCorrect}) => isCorrect).length;
}

/** All the right options and no other. The exam has no partial credit. */
export function isRight(
  {options}: Question,
  chosen: ReadonlySet<number>,
): boolean {
  return options.every(({isCorrect}, index) => isCorrect === chosen.has(index));
}

export interface ExamGrade extends Score {
  domains: ReadonlyArray<Score & {domain: Domain}>;
}

export function gradeExam(
  answers: ReadonlyArray<{question: Question; chosen: ReadonlySet<number>}>,
): ExamGrade {
  const score = (domain?: Domain): Score => {
    const asked = answers.filter(
      ({question}) => !domain || question.domain === domain,
    );
    return {
      right: asked.filter(({question, chosen}) => isRight(question, chosen))
        .length,
      total: asked.length,
    };
  };
  return {
    ...score(),
    domains: DOMAIN_IDS.map(domain => ({domain, ...score(domain)})).filter(
      ({total}) => total > 0,
    ),
  };
}
