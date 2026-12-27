import {parseArgs} from 'node:util';
import {createCliRenderer} from '@opentui/core';
import {createAws, labAccountId, localAwsEnv} from './floci/aws.ts';
import {watchInfra} from './infra/watch.ts';
import {IAM_1} from './labs/iam_1.ts';
import {LabSession} from './labs/session.ts';
import {createApp} from './tui/app.ts';
import {createLabScreen} from './tui/lab_screen.ts';
import {createUi} from './tui/screen.ts';
import {terminalTheme, themeFor} from './tui/theme.ts';

const TERMINAL_REPLY_MS = 300;
/** Only a terminal that does not answer takes this long. */
const PALETTE_REPLY_MS = 1000;

const {values: flags} = parseArgs({
  options: {
    ascii: {type: 'boolean'},
    'songbird-colors': {type: 'boolean'},
  },
});
const symbolSet = flags.ascii ? 'ascii' : 'nerd';
const aws = createAws(labAccountId(0));
const session = new LabSession(IAM_1, aws);
const renderer = await createCliRenderer({exitOnCtrlC: false});
const terminalColors = flags['songbird-colors']
  ? undefined
  : terminalTheme(
      await renderer.getPalette({timeout: PALETTE_REPLY_MS, size: 16}),
      symbolSet,
    );
const theme =
  terminalColors ??
  themeFor(await renderer.waitForThemeMode(TERMINAL_REPLY_MS), symbolSet);

const stop = new AbortController();
const ui = createUi(renderer, theme);
const quit = () => {
  stop.abort();
  renderer.destroy();
  void session.close();
};
const app = createApp(ui, quit);
const account = createLabScreen(ui, session, {
  env: localAwsEnv(aws, process.env),
  confirm: app.confirm,
  leave: quit,
});
app.show(account);
await session.open();
await watchInfra(
  aws,
  infra => {
    account.update(infra);
  },
  stop.signal,
);
