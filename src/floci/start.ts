import {spawnSync} from 'node:child_process';
import compose from '../../compose.json' with {type: 'json'};

export class FlociStartError extends Error {}

/**
 * Starts Floci, or finds it running. It gets the socket of Docker because it
 * runs the EC2 instances as containers. The configuration goes through stdin:
 * inside the installed program there is no file for Docker to read.
 */
export function startFloci(env: NodeJS.ProcessEnv): void {
  const {error, status} = spawnSync(
    'docker',
    ['compose', '-f', '-', 'up', '-d', '--wait'],
    {
      env,
      input: JSON.stringify(compose),
      stdio: ['pipe', 'inherit', 'inherit'],
    },
  );
  if (error && 'code' in error && error.code === 'ENOENT') {
    throw new FlociStartError(
      'Songbird needs Docker: https://docs.docker.com/get-started/get-docker/',
      {cause: error},
    );
  }
  if (error) throw error;
  if (status !== 0) {
    throw new FlociStartError('Docker did not start Floci. Is Docker open?');
  }
}
