import type {Role} from './theme.ts';

export interface Token {
  text: string;
  role: Role;
}

type Rule = readonly [pattern: RegExp, role: Role | 'json'];

const JSON_RULES: readonly Rule[] = [
  [/"(?:[^"\\]|\\.)*"(?=\s*:)/y, 'accent'],
  [/"(?:[^"\\]|\\.)*"/y, 'right'],
  [/(?:-?\d[\d.eE+-]*|true|false|null)\b/y, 'value'],
  [/[{}[\],:]+/y, 'muted'],
];
const COMMAND_RULES: readonly Rule[] = [
  [/(?<=^\s*)aws(?!\S)/y, 'value'],
  [/(?<=^\s*aws\s+(?:[\w-]+\s+)?)[a-z][\w-]*/y, 'name'],
  [/(?<=\s)--?[\w-]+/y, 'accent'],
  // A policy: colored inside the quotes too.
  [/'\s*[{[][^']*'?/y, 'json'],
  [/'[^']*'?|"(?:[^"\\]|\\.)*"?/y, 'right'],
];

function tokenize(text: string, rules: readonly Rule[]): Token[] {
  const tokens: Token[] = [];
  let plain = '';
  let place = 0;
  const flush = () => {
    if (plain) tokens.push({text: plain, role: 'text'});
    plain = '';
  };
  while (place < text.length) {
    let found: [string, Rule[1]] | undefined;
    for (const [pattern, role] of rules) {
      pattern.lastIndex = place;
      const match = pattern.exec(text)?.[0];
      if (match) {
        found = [match, role];
        break;
      }
    }
    if (found) {
      flush();
      const [match, role] = found;
      if (role === 'json') tokens.push(...tokenize(match, JSON_RULES));
      else tokens.push({text: match, role});
      place += match.length;
    } else {
      plain += text.charAt(place);
      place += 1;
    }
  }
  flush();
  return tokens;
}

export function highlightCommand(command: string): Token[] {
  return tokenize(command, COMMAND_RULES);
}

/** Colors JSON. Any other answer, such as a table, stays as it came. */
export function highlightAnswer(answer: string): Token[] {
  return /^\s*[{[]/.test(answer)
    ? tokenize(answer, JSON_RULES)
    : [{text: answer, role: 'text'}];
}
