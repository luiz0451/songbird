import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setTimeout} from 'node:timers/promises';
import {createTestRenderer} from '@opentui/core/testing';
import {createHomeScreen} from './home_screen.ts';
import {createUi} from './screen.ts';
import {themeFor, type Theme} from './theme.ts';

async function draw(theme: Theme, height = 40, width = 110) {
  await using terminal = await createTestRenderer({width, height});
  const screen = createHomeScreen(createUi(terminal.renderer, theme), {
    entries: [{group: 'Labs', title: 'One', detail: []}],
    selected: 0,
    onSelect: () => {},
    status: [],
  });
  terminal.renderer.root.add(screen.view);
  await terminal.flush();
  screen.close?.();
  const spans = terminal.captureSpans().lines.flatMap(line => line.spans);
  return {
    frame: terminal.captureCharFrame(),
    /** Backgrounds other than the one of the screen. */
    painted: spans.filter(({bg}) => bg.a > 0 && !bg.equals(theme.background))
      .length,
    hasColor: (hex: string) =>
      spans.some(
        ({text, fg}) =>
          /[▀▄█]/.test(text) &&
          Buffer.from(fg.toInts().slice(0, 3)).toString('hex') === hex,
      ),
  };
}

/** What each row of the title has, and the subtitle. */
const TITLE = [
  /█▀▀ █▀█ █▄ █/,
  /▄▄█ █▄█ █ ▀█/,
  /your hands-on practice for AWS certifications/,
];

test('the title hangs between the poles', async () => {
  for (const mode of ['dark', 'light'] as const) {
    const {frame, hasColor} = await draw(themeFor(mode, 'nerd'));
    assert.ok(hasColor('4f8fc9'), `No birds in ${mode}`);
    const rows = frame.split('\n');
    const top = rows.findIndex(row => TITLE[0]?.test(row));
    for (const [index, title] of TITLE.entries()) {
      const row = rows[top + index] ?? '';
      assert.match(row, title);
      assert.match(row.trim(), /^▀ .* ▀$/);
    }
    assert.doesNotMatch(rows[top + TITLE.length] ?? '', /[▀█]/);
  }
});

test('no blocks with ascii, and no title without room', async () => {
  const ascii = await draw(themeFor('dark', 'ascii'));
  assert.doesNotMatch(ascii.frame, /[^\n -~]/);
  const low = await draw(themeFor('dark', 'nerd'), 10);
  assert.doesNotMatch(low.frame, /█/);
  assert.match(low.frame, /One/);
});

test('the birds give way to the title and the list', async () => {
  for (const [height, width] of [
    [16, 110],
    [40, 60],
  ] as const) {
    const small = await draw(themeFor('dark', 'nerd'), height, width);
    assert.ok(!small.hasColor('4f8fc9'), `${width}x${height}`);
    for (const title of TITLE) assert.match(small.frame, title);
    assert.match(small.frame, /One/);
  }
});

test('the birds move until the screen closes', async () => {
  await using terminal = await createTestRenderer({width: 110, height: 40});
  const screen = createHomeScreen(
    createUi(terminal.renderer, themeFor('dark', 'nerd')),
    {entries: [], selected: 0, onSelect: () => {}, status: []},
  );
  terminal.renderer.root.add(screen.view);
  const frameAfter = async (wait: number) => {
    await setTimeout(wait);
    await terminal.flush();
    return JSON.stringify(terminal.captureSpans().lines);
  };
  const first = await frameAfter(0);
  assert.notEqual(await frameAfter(1500), first);
  screen.close?.();
  const last = await frameAfter(0);
  assert.equal(await frameAfter(1500), last);
});

test('the chosen row has a mark, and nothing is painted', async () => {
  const {frame, painted} = await draw(themeFor('dark', 'ascii'));
  assert.match(frame, /> One/);
  assert.equal(painted, 0);
});
