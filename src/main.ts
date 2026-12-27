import {createCliRenderer} from '@opentui/core';
import {createAws, localAwsEnv} from './floci/aws.ts';
import {IAM_1} from './labs/iam_1.ts';
import {LabSession} from './labs/session.ts';
import {showLabScreen} from './tui/lab_screen.ts';
import {themeFor} from './tui/theme.ts';

const TERMINAL_REPLY_MS = 300;

const aws = createAws();
const session = new LabSession(IAM_1, aws);
const renderer = await createCliRenderer({exitOnCtrlC: false});
const mode = await renderer.waitForThemeMode(TERMINAL_REPLY_MS);

showLabScreen(renderer, session, themeFor(mode), {
  env: localAwsEnv(aws, process.env),
  quit: () => {
    renderer.destroy();
  },
});
await session.prepare();
