import {parseArgs} from 'node:util';
import about from '../package.json' with {type: 'json'};
import {createCliRenderer} from '@opentui/core';
import {FLASHCARDS} from './content/flashcards.ts';
import {QUESTIONS} from './content/questions.ts';
import {BLOCKS} from './content/blocks.ts';
import {TOPICS} from './content/topics.ts';
import {createAws, labAccountId, localAwsEnv} from './floci/aws.ts';
import {FlociStartError, startFloci} from './floci/start.ts';
import {watchInfra} from './infra/watch.ts';
import {LABS} from './labs/labs.ts';
import {LabSession} from './labs/session.ts';
import {
  loadProgress,
  progressPath,
  saveProgress,
} from './storage/progress_file.ts';
import {createUi} from './tui/screen.ts';
import {startStudyApp} from './tui/study_app.ts';
import {terminalTheme, themeFor} from './tui/theme.ts';

const TERMINAL_REPLY_MS = 300;
/** Only a terminal that does not answer takes this long. */
const PALETTE_REPLY_MS = 1000;

const {values: flags} = parseArgs({
  options: {
    ascii: {type: 'boolean'},
    'songbird-colors': {type: 'boolean'},
    version: {type: 'boolean'},
  },
});
if (flags.version) {
  console.log(about.version);
  process.exit();
}
const symbolSet = flags.ascii ? 'ascii' : 'nerd';
const path = progressPath(process.env);
// Before the interface opens, so that a broken file can be told in plain text.
const progress = loadProgress(path);
try {
  startFloci(process.env);
} catch (error) {
  if (!(error instanceof FlociStartError)) throw error;
  console.error(error.message);
  process.exit(1);
}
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

const sessions: LabSession[] = [];

const app = startStudyApp(createUi(renderer, theme), {
  blocks: BLOCKS,
  topics: TOPICS,
  labs: LABS,
  questions: QUESTIONS,
  flashcards: FLASHCARDS,
  progress,
  save: next => {
    saveProgress(path, next);
  },
  startLab: lab => {
    const aws = createAws(labAccountId(LABS.indexOf(lab)));
    const session = new LabSession(lab, aws);
    sessions.push(session);
    return {
      session,
      env: localAwsEnv(aws, process.env),
      watchAccount: (onRead, signal) => watchInfra(aws, onRead, signal),
    };
  },
  now: () => new Date(),
  random: Math.random,
  quit: () => {
    app.close();
    renderer.destroy();
    void Promise.all(sessions.map(session => session.close()));
  },
});
