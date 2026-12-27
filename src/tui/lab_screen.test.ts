import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setTimeout} from 'node:timers/promises';
import {createTestRenderer} from '@opentui/core/testing';
import {createAws} from '../floci/aws.ts';
import type {Lab} from '../labs/lab.ts';
import {LabSession} from '../labs/session.ts';
import {showLabScreen} from './lab_screen.ts';
import {themeFor} from './theme.ts';

async function open(options: Partial<Lab> = {}, width = 110) {
  const lab: Lab = {
    id: 'lab-1',
    title: 'Title',
    brief: 'Fix the **permission**.',
    startCommand: '',
    hint: 'Look at Resource.',
    lesson: 'Objects take a slash.',
    docUrl: 'https://docs.aws.amazon.com/x',
    checks: [
      {name: 'Reads', passes: async () => true},
      {name: 'Cannot write', passes: async () => false},
    ],
    setup: async () => {},
    ...options,
  };
  const session = new LabSession(lab, createAws('300000000001'));
  const terminal = await createTestRenderer({
    width,
    height: 24,
    exitOnCtrlC: false,
  });
  const calls: string[] = [];
  showLabScreen(terminal.renderer, session, themeFor('dark'), {
    env: {PATH: process.env['PATH'], GREETING: 'hello'},
    quit: () => calls.push('quit'),
  });
  await session.prepare();
  // By time, not by frame: a real command answers when it wants.
  const shows = async (text: string) => {
    const deadline = Date.now() + 3000;
    for (;;) {
      await terminal.flush();
      const frame = terminal.captureCharFrame();
      if (frame.includes(text)) return frame;
      assert.ok(Date.now() < deadline, `No "${text}" in: ${frame}`);
      await setTimeout(20);
    }
  };
  return {...terminal, calls, shows};
}

test('c checks and shows each result with a symbol', async () => {
  await using screen = await open();
  await screen.shows('◌ Reads');
  screen.mockInput.pressKey('c');
  const frame = await screen.shows('✘ Cannot write');
  assert.match(frame, /✔ Reads/);
  assert.match(frame, /1\/2/);
  assert.match(frame, /Not yet/);
});

test('teaches the rule only when every check passes', async () => {
  await using screen = await open({
    checks: [{name: 'Reads', passes: async () => true}],
  });
  screen.mockInput.pressKey('c');
  const frame = await screen.shows('Solved');
  assert.match(frame, /Objects take a slash/);
});

test('shows the lesson when the command line leaves little room', async () => {
  const brief = Array.from({length: 40}, (_, line) => `Line ${line}.`);
  await using screen = await open({
    brief: brief.join('\n\n'),
    checks: [{name: 'Reads', passes: async () => true}],
  });
  screen.mockInput.pressKey('t');
  await screen.shows('esc back to the lab');
  screen.mockInput.pressEscape();
  await screen.shows('c check');
  screen.mockInput.pressKey('c');
  await screen.shows('Solved');
});

test('h shows the hint', async () => {
  await using screen = await open();
  assert.doesNotMatch(await screen.shows('Ready'), /Look at Resource/);
  screen.mockInput.pressKey('h');
  await screen.shows('Look at Resource');
});

test('says what to do when Floci is down', async () => {
  const error = Object.assign(new Error(''), {code: 'ECONNREFUSED'});
  await using screen = await open({setup: () => Promise.reject(error)});
  await screen.shows('Floci did not answer');
});

test('q and ctrl+c quit', async () => {
  await using screen = await open();
  screen.mockInput.pressKey('q');
  screen.mockInput.pressKey('c', {ctrl: true});
  await screen.flush();
  assert.deepEqual(screen.calls, ['quit', 'quit']);
});

async function run(
  {mockInput}: Awaited<ReturnType<typeof open>>,
  command: string,
): Promise<void> {
  await mockInput.typeText(command);
  mockInput.pressEnter();
}

test('t opens a command line under the brief', async () => {
  await using screen = await open({startCommand: 'aws iam get-role'});
  screen.mockInput.pressKey('t');
  const frame = await screen.shows('aws iam get-role');
  assert.match(frame, /Fix the permission/);
  assert.match(frame, /◌ Reads/);
  await run(screen, 'echo "$GREETING q$((40+2))"');
  await screen.shows('hello q42');
  assert.deepEqual(screen.calls, []);
});

test('shows what a command writes to stderr and that it failed', async () => {
  await using screen = await open();
  screen.mockInput.pressKey('t');
  await run(screen, 'echo denied >&2; exit 3');
  assert.match(await screen.shows('exit code 3'), /^.*denied/m);
});

test('says that a silent command worked', async () => {
  await using screen = await open();
  screen.mockInput.pressKey('t');
  await run(screen, 'true');
  await screen.shows('✔ done');
});

test('esc goes back to the lab and keeps the output', async () => {
  await using screen = await open();
  screen.mockInput.pressKey('t');
  await run(screen, 'echo q$((40+2))');
  await screen.shows('q42');
  screen.mockInput.pressEscape();
  await screen.shows('c check');
  screen.mockInput.pressKey('c');
  assert.match(await screen.shows('✘ Cannot write'), /q42/);
});

test('up brings the last command back', async () => {
  await using screen = await open();
  screen.mockInput.pressKey('t');
  await run(screen, 'echo q$((40+2))');
  await screen.shows('q42');
  screen.mockInput.pressArrow('up');
  await run(screen, '9');
  await screen.shows('q429');
});

test('tab completes the command and lists the ways to go', async () => {
  await using screen = await open();
  screen.mockInput.pressKey('t');
  await screen.mockInput.typeText('aws iam get-role');
  screen.mockInput.pressTab();
  await screen.shows('get-role-policy');
  await screen.mockInput.typeText('-pol');
  screen.mockInput.pressTab();
  await screen.shows('aws iam get-role-policy ');
});

/** Opens the list of `get-role`, `get-role-policy`, `get-role-template-version`. */
async function openOptions() {
  const screen = await open();
  screen.mockInput.pressKey('t');
  await screen.mockInput.typeText('aws iam get-role');
  screen.mockInput.pressTab();
  await screen.shows('get-role-template-version');
  return screen;
}

test('tab goes around the options, and shift+tab goes back', async () => {
  await using screen = await openOptions();
  const {mockInput, shows} = screen;
  mockInput.pressTab();
  mockInput.pressTab();
  await shows('❯ aws iam get-role-policy');
  mockInput.pressTab();
  await shows('❯ aws iam get-role-template-version');
  mockInput.pressTab();
  assert.match(await shows('❯ aws iam get-role '), /❯ aws iam get-role +│/);
  mockInput.pressTab({shift: true});
  await shows('❯ aws iam get-role-template-version');
});

test('enter takes the option without running the command', async () => {
  await using screen = await openOptions();
  screen.mockInput.pressTab();
  screen.mockInput.pressTab();
  await screen.shows('❯ aws iam get-role-policy');
  screen.mockInput.pressEnter();
  await screen.mockInput.typeText('--x');
  const frame = await screen.shows('❯ aws iam get-role-policy --x');
  assert.doesNotMatch(frame, /get-role-template-version/);
});

test('esc gives up the options before it leaves the command line', async () => {
  await using screen = await openOptions();
  screen.mockInput.pressTab();
  screen.mockInput.pressTab();
  await screen.shows('❯ aws iam get-role-policy');
  screen.mockInput.pressEscape();
  await screen.shows('❯ aws iam get-role ');
  assert.doesNotMatch(await screen.shows('esc'), /get-role-template-version/);
  screen.mockInput.pressEscape();
  await screen.shows('c check');
});

test('ctrl+c stops the running command', async () => {
  await using screen = await open();
  screen.mockInput.pressKey('t');
  await run(screen, 'echo start$((1+1)); sleep 30; echo never');
  await screen.shows('start2');
  screen.mockInput.pressKey('c', {ctrl: true});
  await screen.shows('stopped');
});

test('joins a pasted command that the documentation breaks in lines', async () => {
  await using screen = await open();
  screen.mockInput.pressKey('t');
  await screen.mockInput.pasteBracketedText('echo q$((40+2)) \\\n    --end');
  screen.mockInput.pressEnter();
  await screen.shows('q42 --end');
});

test('long text scrolls instead of covering the checks', async () => {
  const brief = Array.from({length: 40}, (_, line) => `Line ${line}.`);
  await using screen = await open({brief: brief.join('\n\n')}, 60);
  const frame = await screen.shows('◌ Cannot write');
  assert.match(frame, /^ *◌ Reads *$/m);
  assert.match(frame, /^ *◌ Cannot write *$/m);
  assert.match(frame, /q quit/);
  assert.doesNotMatch(frame, /Line 39/);
  screen.mockInput.pressKey('END');
  await screen.shows('Line 39');
});
