import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setTimeout} from 'node:timers/promises';
import {createTestRenderer} from '@opentui/core/testing';
import {createAws} from '../floci/aws.ts';
import {queueUrl} from '../labs/kit.ts';
import type {Lab} from '../labs/lab.ts';
import {LabSession} from '../labs/session.ts';
import {putStack} from '../labs/stack.ts';
import {createLabScreen} from './lab_screen.ts';
import {createApp} from './app.ts';
import {createUi} from './screen.ts';
import {themeFor} from './theme.ts';

const TEMPLATE = `Resources:
  Orders:
    Type: AWS::SQS::Queue
    Properties:
      QueueName: orders`;

async function open(accountId: string, template?: string) {
  const aws = createAws(accountId);
  const lab: Lab = {
    id: 'lab-1',
    domain: 'secure',
    title: 'Title',
    brief: 'Fix it.',
    startCommand: '',
    hint: '',
    lesson: '',
    docUrl: '',
    checks: [],
    setup: async () => {
      if (template) await putStack(aws, template);
    },
    ...(template && {template}),
  };
  const session = new LabSession(lab, aws);
  const terminal = await createTestRenderer({width: 100, height: 24});
  const ui = createUi(terminal.renderer, themeFor('dark', 'ascii'));
  const app = createApp(ui, () => {});
  app.show(
    createLabScreen(ui, session, {
      confirm: app.confirm,
      env: {},
      leave: () => {},
    }),
  );
  await session.prepare();
  const shows = async (text: string) => {
    const deadline = Date.now() + 5000;
    for (;;) {
      await terminal.flush();
      const frame = terminal.captureCharFrame();
      if (frame.includes(text)) return frame;
      assert.ok(Date.now() < deadline, `No "${text}" in: ${frame}`);
      await setTimeout(20);
    }
  };
  return {...terminal, aws, session, shows};
}

test('a lab with no template does not offer the editor', async () => {
  await using screen = await open('300000000011');
  assert.doesNotMatch(await screen.shows('t aws cli'), /e template/);
  screen.mockInput.pressKey('e');
  assert.match(await screen.shows('Fix it.'), /esc home/);
});

test('e edits the template and ctrl+s deploys it', async () => {
  await using screen = await open('300000000012', TEMPLATE);
  const {mockInput, shows, session, aws} = screen;
  await shows('e template');
  mockInput.pressKey('e');
  assert.match(await shows('CloudFormation template'), /5 +QueueName: orders/);
  mockInput.pressKey('s', {ctrl: true});
  await shows('Nothing to deploy');
  for (let line = 0; line < 4; line += 1) mockInput.pressArrow('down');
  mockInput.pressKey('END');
  mockInput.pressEnter();
  // The new line starts under the one before.
  await mockInput.typeText('VisibilityTimeout: 7?q');
  await shows('7?q');
  assert.ok(session.template === TEMPLATE);
  mockInput.pressBackspace();
  mockInput.pressBackspace();
  mockInput.pressKey('s', {ctrl: true});
  await shows('Deployed.');
  assert.equal(session.template, `${TEMPLATE}\n      VisibilityTimeout: 7`);
  await queueUrl(aws, 'orders');
});

test('a template that fails says why, and esc keeps the text', async () => {
  await using screen = await open('300000000013', TEMPLATE);
  const {mockInput, shows, session} = screen;
  mockInput.pressKey('e');
  await shows('CloudFormation template');
  await mockInput.typeText('A: !Ref Nope');
  mockInput.pressEnter();
  mockInput.pressKey('s', {ctrl: true});
  await shows('Not in the template: Nope');
  mockInput.pressEscape();
  await shows('e template');
  mockInput.pressKey('e');
  await shows('A: !Ref Nope');
  await session.prepare();
  assert.equal(session.template, TEMPLATE);
});
