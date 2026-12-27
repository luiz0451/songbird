import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {Link, Resource} from '../infra/infra.ts';
import {drawDiagram} from './diagram.ts';
import {SYMBOLS} from './symbols.ts';

const ICONS = SYMBOLS.nerd.icons;

const bucket = (name: string, ...keys: string[]): Resource => ({
  arn: `arn:aws:s3:::${name}`,
  kind: 'bucket',
  name,
  keys,
  links: [],
});
const role = (name: string, links: Link[]): Resource => ({
  arn: `arn:aws:iam::1:role/${name}`,
  kind: 'role',
  name,
  links,
});
const allow = (to: string, label = 's3:GetObject'): Link => ({
  kind: 'allow',
  label,
  to,
});

const queue = (name: string, to: string): Resource => ({
  arn: name,
  kind: 'queue',
  name,
  waiting: 2,
  inFlight: 1,
  links: [{kind: 'flow', label: 'x', to}],
});

function draw(infra: Resource[], width = 80): string[] {
  const lines = drawDiagram(infra, width, new Set(), SYMBOLS.nerd);
  return lines.map(line =>
    line
      .map(({text}) => text)
      .join('')
      .trimEnd(),
  );
}

test('an arrow joins the boxes, with what was configured on it', () => {
  assert.deepEqual(
    draw([
      role('reader', [allow('arn:aws:s3:::reports/*')]),
      bucket('reports', 'a.csv'),
    ]),
    [
      `╭ ${ICONS.role} role ─╮  s3:GetObject  ┌ ${ICONS.bucket} bucket ╌┐`,
      '│ reader  ├───────────────▶│ reports   │',
      `╰─────────╯  reports/*     │ ${ICONS.file} a.csv   │`,
      '                           ┕━━━━━━━━━━━┙',
    ],
  );
});

test('one role reaches several boxes', () => {
  const lines = draw([
    role('reader', [allow('arn:aws:s3:::a'), allow('arn:aws:s3:::b')]),
    bucket('a'),
    bucket('b'),
  ]);
  assert.equal(lines.filter(line => line.includes('▶│')).length, 2);
  assert.match(lines.join('\n'), /├─┬/);
  assert.match(lines.join('\n'), /╰─+▶│ b/);
});

test('a target that does not exist is a dashed box', () => {
  const picture = draw([role('reader', [allow('arn:aws:s3:::typo/*')])]);
  assert.match(picture.join('\n'), /╭ . missing ┄?/);
  assert.match(picture.join('\n'), /typo\/\*/);
});

test('a pattern reaches every resource it matches', () => {
  const picture = draw([
    role('reader', [allow('arn:aws:s3:::log-*')]),
    bucket('log-a'),
    bucket('log-b'),
    bucket('other'),
  ]).join('\n');
  assert.match(picture, /▶│ log-a/);
  assert.match(picture, /▶│ log-b/);
  assert.doesNotMatch(picture, /▶│ other/);
});

test('queues that point at each other still end', () => {
  const picture = draw([queue('a', 'b'), queue('b', 'a')]).join('\n');
  assert.match(picture, /▶│ b/);
  assert.match(picture, /↩ a/);
  assert.match(picture, /▮▮▮▯▯▯▯▯/);
});

test('shortens the labels to fit', () => {
  const infra = [
    role('reader', [allow('arn:aws:s3:::reports/*', 's3:GetObjectVersion')]),
    bucket('reports'),
  ];
  const lines = draw(infra, 39);
  assert.ok(lines.every(line => line.length <= 39));
  assert.match(lines.join('\n'), /…/);
});

test('a long object key does not stretch the box', () => {
  const lines = draw([bucket('logs', `${'folder/'.repeat(20)}end.csv`)]);
  assert.ok(lines.every(line => line.length <= 30));
  assert.match(lines.join('\n'), /….*end\.csv/);
});
