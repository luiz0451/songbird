import {mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {dirname, join} from 'node:path';
import {
  NO_PROGRESS,
  parseProgress,
  ProgressFormatError,
  type Progress,
} from '../study/progress.ts';

/** Outside the repository, so that a new clone or a clean keeps it. */
export function progressPath(env: NodeJS.ProcessEnv): string {
  const data = env['XDG_DATA_HOME'] || join(homedir(), '.local', 'share');
  return join(data, 'songbird', 'progress.json');
}

/** A file that cannot be read stays as it is: it may be weeks of study. */
export function loadProgress(path: string): Progress {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    const isMissing =
      error instanceof Error && 'code' in error && error.code === 'ENOENT';
    if (isMissing) return NO_PROGRESS;
    throw error;
  }
  try {
    return parseProgress(text);
  } catch (error) {
    if (!(error instanceof ProgressFormatError)) throw error;
    throw new ProgressFormatError(
      `Cannot read ${path}. ${error.message} Fix or move the file.`,
      {cause: error},
    );
  }
}

/** The rename makes it all or nothing, even if the program dies here. */
export function saveProgress(path: string, progress: Progress): void {
  mkdirSync(dirname(path), {recursive: true});
  const draft = `${path}.${process.pid}.tmp`;
  writeFileSync(draft, `${JSON.stringify(progress, null, 2)}\n`);
  renameSync(draft, path);
}
