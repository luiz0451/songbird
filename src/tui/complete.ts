import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const run = promisify(execFile);

export interface Completion {
  /** The command, completed as far as there is no doubt. */
  command: string;
  /** The part before the word that the options complete. */
  before: string;
  /** What may come next, when there is more than one way. */
  options: readonly string[];
}

function commonStart(words: readonly string[]): string {
  let [start = ''] = words;
  for (const word of words) {
    while (!word.startsWith(start)) start = start.slice(0, -1);
  }
  return start;
}

export function applyOptions(
  command: string,
  options: readonly string[],
): Completion {
  const word = /\S*$/.exec(command)?.[0] ?? '';
  const before = command.slice(0, command.length - word.length);
  const start = commonStart(options);
  // The completer may answer with words that do not continue this one.
  if (!start.startsWith(word)) return {command, before, options};
  return options.length === 1
    ? {command: `${before}${start} `, before, options: []}
    : {command: before + start, before, options};
}

/**
 * Asks the completer of the AWS CLI, which also knows the names of the
 * resources that exist on the endpoint of `env`.
 */
export async function complete(
  command: string,
  env: NodeJS.ProcessEnv,
): Promise<Completion> {
  if (!/^\s*aws\s/.test(command)) return {command, before: '', options: []};
  const {stdout} = await run('aws_completer', {
    env: {...env, COMP_LINE: command, COMP_POINT: String(command.length)},
  });
  return applyOptions(command, stdout.split('\n').filter(Boolean));
}
