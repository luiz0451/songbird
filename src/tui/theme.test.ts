import assert from 'node:assert/strict';
import {test} from 'node:test';
import {RGBA} from '@opentui/core';
import {contrast, lightness, READABLE} from './contrast.ts';
import {terminalTheme, themeFor, type Role, type Theme} from './theme.ts';

const ROLES: readonly Role[] = [
  'text',
  'muted',
  'accent',
  'info',
  'name',
  'value',
  'right',
  'wrong',
];

function unreadable(theme: Theme): string[] {
  return ROLES.filter(
    role => contrast(theme[role], theme.background) < READABLE,
  );
}

/** What terminals answer: from black to white. */
const DRACULA =
  '#21222c #ff5555 #50fa7b #f1fa8c #bd93f9 #ff79c6 #8be9fd #f8f8f2'.split(' ');
const SOLARIZED =
  '#073642 #dc322f #859900 #b58900 #268bd2 #d33682 #2aa198 #eee8d5'.split(' ');

test('contrast goes from 1 to 21', () => {
  const [black, white] = [RGBA.fromHex('#000000'), RGBA.fromHex('#ffffff')];
  assert.equal(contrast(white, white), 1);
  assert.equal(Math.round(contrast(black, white)), 21);
});

for (const mode of ['dark', 'light'] as const) {
  test(`every color of the ${mode} theme is readable`, () => {
    assert.deepEqual(unreadable(themeFor(mode, 'nerd')), []);
  });
}

test('the terminal theme takes the hues of the terminal, at one lightness', () => {
  const theme = terminalTheme(
    {
      defaultBackground: '#282a36',
      defaultForeground: '#f8f8f2',
      palette: DRACULA,
    },
    'nerd',
  );
  assert.ok(theme);
  const {accent, info, name, value, right, wrong} = theme;
  const levels = [accent, info, name, value, right, wrong].map(lightness);
  assert.ok(Math.max(...levels) - Math.min(...levels) < 0.02);
  assert.ok(wrong.r > wrong.g && wrong.r > wrong.b);
  assert.ok(right.g > right.r && right.g > right.b);
  assert.deepEqual(theme.text.toInts(), [248, 248, 242, 255]);
  assert.deepEqual(unreadable(theme), []);
});

test('the terminal theme corrects the colors that are not', () => {
  for (const [background, text] of [
    ['#fdf6e3', '#657b83'],
    ['#002b36', '#839496'],
  ] as const) {
    const theme = terminalTheme(
      {
        defaultBackground: background,
        defaultForeground: text,
        palette: SOLARIZED,
      },
      'nerd',
    );
    assert.ok(theme);
    assert.deepEqual(unreadable(theme), []);
  }
});

test('the terminal draws its own background', () => {
  const theme = terminalTheme(
    {
      defaultBackground: '#282a36',
      defaultForeground: '#f8f8f2',
      palette: DRACULA,
    },
    'nerd',
  );
  for (const {background} of [theme, themeFor('light', 'nerd')].filter(
    item => item !== undefined,
  )) {
    assert.equal(background.intent, 'default');
  }
});

test('there is no terminal theme when the terminal does not answer', () => {
  assert.equal(
    terminalTheme(
      {defaultBackground: null, defaultForeground: '#ffffff', palette: DRACULA},
      'nerd',
    ),
    undefined,
  );
  assert.equal(
    terminalTheme(
      {defaultBackground: '#000000', defaultForeground: '#ffffff', palette: []},
      'nerd',
    ),
    undefined,
  );
});
