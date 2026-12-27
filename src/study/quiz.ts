import type {Question} from '../content/content.ts';
import {correctCount} from './exam.ts';

export interface Answer {
  question: Question;
  chosen: ReadonlySet<number>;
}

/** A walk through some questions, with what was chosen in each one. */
export class Quiz {
  readonly answers: readonly Answer[];
  private place = 0;

  constructor(answers: readonly Answer[]) {
    if (!answers.length) throw new RangeError('A quiz needs a question.');
    this.answers = answers.map(answer => ({...answer}));
  }

  static of(questions: readonly Question[]): Quiz {
    return new Quiz(
      questions.map(question => ({question, chosen: new Set<number>()})),
    );
  }

  get index(): number {
    return this.place;
  }

  get current(): Answer {
    const answer = this.answers[this.place];
    if (!answer) throw new RangeError(`No question ${this.place}`);
    return answer;
  }

  get isLast(): boolean {
    return this.place === this.answers.length - 1;
  }

  /** As many as the question asks for. */
  get isComplete(): boolean {
    const {question, chosen} = this.current;
    return chosen.size === correctCount(question);
  }

  get unanswered(): number {
    return this.answers.filter(({chosen}) => !chosen.size).length;
  }

  move(step: 1 | -1): void {
    const last = this.answers.length - 1;
    this.place = Math.min(Math.max(this.place + step, 0), last);
  }

  /** With one right option, a choice replaces the other. */
  toggle(option: number): void {
    const {question, chosen} = this.current;
    if (!question.options[option]) return;
    const limit = correctCount(question);
    const next = new Set(limit === 1 ? [] : chosen);
    if (chosen.has(option)) next.delete(option);
    else if (next.size < limit) next.add(option);
    this.current.chosen = next;
  }
}
