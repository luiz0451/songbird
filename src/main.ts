import {parseArgs} from 'node:util';
import {createCliRenderer} from '@opentui/core';
import {createAws, localAwsEnv} from './floci/aws.ts';
import {watchInfra} from './infra/watch.ts';
import {IAM_1} from './labs/iam_1.ts';
import {LabSession} from './labs/session.ts';
import {showLabScreen} from './tui/lab_screen.ts';
import {themeFor} from './tui/theme.ts';

const TERMINAL_REPLY_MS = 300;

const {values: options} = parseArgs({options: {ascii: {type: 'boolean'}}});
const aws = createAws();
const session = new LabSession(IAM_1, aws);
const renderer = await createCliRenderer({exitOnCtrlC: false});
const mode = await renderer.waitForThemeMode(TERMINAL_REPLY_MS);

const stop = new AbortController();
const account = showLabScreen(
  renderer,
  session,
  themeFor(mode, options.ascii ? 'ascii' : 'nerd'),
  {
    env: localAwsEnv(aws, process.env),
    quit: () => {
      stop.abort();
      renderer.destroy();
    },
  },
);
await session.prepare();
await watchInfra(
  aws,
  infra => {
    account.update(infra);
  },
  stop.signal,
);
