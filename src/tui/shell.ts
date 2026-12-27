import {
  spawn,
  spawnSync,
  type ChildProcessByStdio,
  type SpawnOptionsWithStdioTuple,
  type StdioNull,
  type StdioPipe,
} from 'node:child_process';
import type {Readable} from 'node:stream';

export type Command = ChildProcessByStdio<null, Readable, Readable>;

const IS_WINDOWS = process.platform === 'win32';

/**
 * Windows has no `sh`, and the commands of the labs are written for it. The
 * installed program is made with Bun, which has a shell of that kind inside.
 */
export function runCommand(command: string, env: NodeJS.ProcessEnv): Command {
  const options: SpawnOptionsWithStdioTuple<StdioNull, StdioPipe, StdioPipe> = {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  };
  if (!IS_WINDOWS) {
    return spawn('/bin/sh', ['-c', command], {...options, detached: true});
  }
  // A .env file in the folder could bring back real credentials.
  return spawn(process.execPath, ['--no-env-file', 'exec', command], {
    ...options,
    env: {...env, BUN_BE_BUN: '1'},
    windowsHide: true,
  });
}

/** Stops everything it started: one command may start several programs. */
export function stopCommand({pid}: Command): void {
  if (!pid) return;
  if (IS_WINDOWS) {
    spawnSync('taskkill', ['/pid', String(pid), '/t', '/f']);
    return;
  }
  try {
    process.kill(-pid);
  } catch (error) {
    // It ended by itself and Node has not said so yet. macOS answers EPERM.
    const code = error instanceof Error && 'code' in error && error.code;
    if (code !== 'ESRCH' && code !== 'EPERM') throw error;
  }
}
