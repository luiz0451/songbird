/** The four domains of the SAA-C03 exam guide, with their share of the score. */
export const DOMAINS = {
  secure: {name: 'Design Secure Architectures', weight: 30},
  resilient: {name: 'Design Resilient Architectures', weight: 26},
  performing: {name: 'Design High-Performing Architectures', weight: 24},
  cost: {name: 'Design Cost-Optimized Architectures', weight: 20},
} as const;

export type Domain = keyof typeof DOMAINS;

export const DOMAIN_IDS: readonly Domain[] = [
  'secure',
  'resilient',
  'performing',
  'cost',
];

/** Where the AWS documentation says it, word for word. */
export interface Source {
  url: string;
  quote: string;
}

export interface Option {
  text: string;
  isCorrect: boolean;
  /** Why it is right or wrong here. Shown after the answer. */
  why: string;
}

export interface Question {
  /** Never changes: the progress of the person is kept under it. */
  id: string;
  domain: Domain;
  text: string;
  options: readonly Option[];
  source: Source;
}

/** One decision of the exam, studied in the system where it shows up. */
export interface Topic {
  /** Never changes: that the note was read is kept under it. */
  id: string;
  /** Task statements of the exam guide. */
  tasks: readonly string[];
  title: string;
  /** Markdown: the whole system first, then the piece to choose. */
  note: string;
  sources: readonly Source[];
  /** Questions to try before reading. */
  probe: readonly string[];
  lab: string;
  /** More questions, for after the lab. */
  practice: readonly string[];
  cards: readonly string[];
}

/** Topics that belong together, and the lab that joins them at the end. */
export interface Block {
  title: string;
  /** Ids, in the order of the study. */
  topics: readonly string[];
  lab: string;
}

export interface Flashcard {
  /** Never changes: the progress of the person is kept under it. */
  id: string;
  domain: Domain;
  front: string;
  back: string;
  source: Source;
}
