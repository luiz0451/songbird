import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setTimeout} from 'node:timers/promises';
import {createTestRenderer} from '@opentui/core/testing';
import {createAws} from '../floci/aws.ts';
import type {Resource} from '../infra/infra.ts';
import type {Lab} from '../labs/lab.ts';
import {LabSession} from '../labs/session.ts';
import {createApp} from './app.ts';
import {createLabScreen} from './lab_screen.ts';
import {createUi} from './screen.ts';
import type {SymbolSet} from './symbols.ts';
import {themeFor} from './theme.ts';

async function open(
  options: Partial<Lab> = {},
  width = 110,
  symbols: SymbolSet = 'nerd',
) {
  const lab: Lab = {
    id: 'lab-1',
    domain: 'secure',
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
  const ui = createUi(terminal.renderer, themeFor('dark', symbols));
  const app = createApp(ui, () => calls.push('quit'));
  const account = createLabScreen(ui, session, {
    confirm: app.confirm,
    env: {PATH: process.env['PATH'], GREETING: 'hello'},
    leave: () => calls.push('leave'),
  });
  app.show(account);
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
  /** The terminal holds the escape key for a moment. */
  const hides = async (text: string) => {
    const deadline = Date.now() + 3000;
    for (;;) {
      await terminal.flush();
      const frame = terminal.captureCharFrame();
      if (!frame.includes(text)) return frame;
      assert.ok(Date.now() < deadline, `Still "${text}" in: ${frame}`);
      await setTimeout(20);
    }
  };
  return {...terminal, account, calls, shows, hides};
}

test('c checks and shows each result with a symbol', async () => {
  await using screen = await open();
  await screen.shows('◌ Reads');
  screen.mockInput.pressKey('c');
  const frame = await screen.shows('\uf00d Cannot write');
  assert.match(frame, /\uf00c Reads/);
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

test('esc leaves the lab, and quitting it unsolved asks first', async () => {
  await using screen = await open();
  screen.mockInput.pressKey('c', {ctrl: true});
  await screen.shows('Quit?');
  assert.deepEqual(screen.calls, []);
  // Who insists does not have to read.
  screen.mockInput.pressKey('c', {ctrl: true});
  assert.deepEqual(screen.calls, ['quit']);
  screen.mockInput.pressEscape();
  await screen.hides('Quit?');
  screen.mockInput.pressEscape();
  await setTimeout(100);
  assert.deepEqual(screen.calls, ['quit', 'leave']);
});

test('restarting asks first, because it undoes the repair', async () => {
  let setups = 0;
  await using screen = await open({
    setup: async () => {
      setups += 1;
    },
  });
  screen.mockInput.pressKey('r');
  await screen.shows('Restart the lab?');
  assert.equal(setups, 1);
  screen.mockInput.pressEnter();
  assert.doesNotMatch(await screen.shows('Ready'), /Restart the lab/);
  assert.equal(setups, 2);
});

test('a question mark in the command line is only text', async () => {
  await using screen = await open();
  screen.mockInput.pressKey('t');
  await screen.mockInput.typeText('echo q?');
  assert.doesNotMatch(await screen.shows('echo q?'), /Keys/);
});

test('the account stays beside the brief and the command line', async () => {
  await using screen = await open({startCommand: 'aws iam get-role'});
  screen.account.update([ORDERS]);
  const frame = await screen.shows('orders queue');
  assert.match(frame, /Fix the permission/);
  // Ready to read before the person opens it.
  assert.match(frame, /aws iam get-role/);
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
  await screen.shows('\uf00c done');
});

test('esc goes back to the lab and keeps the output', async () => {
  await using screen = await open();
  screen.mockInput.pressKey('t');
  await run(screen, 'echo q$((40+2))');
  await screen.shows('q42');
  screen.mockInput.pressEscape();
  await screen.shows('c check');
  screen.mockInput.pressKey('c');
  assert.match(await screen.shows('\uf00d Cannot write'), /q42/);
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
  assert.match(await shows('❯ aws iam get-role '), /❯ aws iam get-role {3,}/);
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

const ORDERS: Resource = {
  arn: 'arn:aws:sqs:us-east-1:1:orders',
  kind: 'queue',
  name: 'orders',
  waiting: 0,
  inFlight: 0,
  links: [
    {
      kind: 'flow',
      label: 'after 3 receives',
      to: 'arn:aws:sqs:us-east-1:1:orders-dead',
    },
  ],
};

test('lists any resource and marks only what changed', async () => {
  await using screen = await open();
  screen.account.update([ORDERS]);
  const frame = await screen.shows('orders queue  0 waiting');
  assert.match(frame, /└─ after 3 receives ─▶ orders-dead/);
  assert.doesNotMatch(frame, /● orders/);
  const busy = {...ORDERS, waiting: 1};
  screen.account.update([busy]);
  await screen.shows('● orders queue  1 waiting');
  for (let read = 0; read < 3; read += 1) screen.account.update([busy]);
  assert.doesNotMatch(await screen.shows('1 waiting'), /● orders/);
});

test('d opens the diagram over the lab, and esc goes back', async () => {
  await using screen = await open();
  screen.account.update([ORDERS]);
  await screen.shows('orders queue');
  screen.mockInput.pressKey('d');
  const frame = await screen.shows('Diagram of your account');
  assert.match(frame, /│ orders +├─+▶┆ orders-dead/);
  assert.doesNotMatch(frame, /Checks/);
  screen.mockInput.pressEscape();
  assert.doesNotMatch(await screen.shows('Checks'), /Diagram of/);
});

test('the arrows reach the end of a diagram that does not fit', async () => {
  for (const [symbols, end] of [
    ['nerd', 'orders-dead ┆'],
    ['ascii', 'orders-dead :'],
  ] as const) {
    await using screen = await open({}, 44, symbols);
    screen.account.update([ORDERS]);
    screen.mockInput.pressKey('d');
    assert.ok(!(await screen.shows('Diagram of')).includes(end));
    for (let step = 0; step < 10; step += 1) {
      screen.mockInput.pressArrow('right');
    }
    await screen.shows(end);
  }
});

test('the ascii symbols are only ascii, in every view', async () => {
  await using screen = await open({}, 110, 'ascii');
  screen.account.update([ORDERS]);
  const onlyAscii = /^[\n\x20-\x7e]*$/;
  assert.match(await screen.shows('orders queue'), onlyAscii);
  screen.mockInput.pressKey('c');
  assert.match(await screen.shows('x Cannot write'), onlyAscii);
  screen.mockInput.pressKey('t');
  await run(screen, 'echo done$((1+1))');
  assert.match(await screen.shows('done2'), onlyAscii);
  screen.mockInput.pressEscape();
  await screen.shows('c check');
  screen.mockInput.pressKey('d');
  assert.match(await screen.shows('Diagram of'), onlyAscii);
});

test('says when the account cannot be read', async () => {
  await using screen = await open();
  screen.account.update(undefined);
  await screen.shows('Floci does not answer');
});

test('a narrow terminal shows the account or the commands, not both', async () => {
  await using screen = await open({}, 60);
  screen.account.update([ORDERS]);
  await screen.shows('orders queue');
  screen.mockInput.pressKey('t');
  assert.doesNotMatch(await screen.shows('AWS CLI on Floci'), /orders queue/);
  screen.mockInput.pressEscape();
  await screen.shows('orders queue');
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
  assert.match(frame, /esc home/);
  assert.doesNotMatch(frame, /Line 39/);
  screen.mockInput.pressKey('END');
  await screen.shows('Line 39');
});
