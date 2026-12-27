import {RGBA} from '@opentui/core';
import type {Theme} from './theme.ts';

/**
 * In pixels: two for each row of the terminal. The last three rows are free
 * between the poles, for the title.
 */
export const SCENE_HEIGHT = 20;
/** The fastest move, the wings, changes once in each frame. */
export const FRAME_MS = 125;

const SECOND_MS = 1000;
const TURN_MS = 3 * SECOND_MS;
/** From one flight to the next. Each time it is another bird. */
const FLIGHT_EVERY_MS = 14 * SECOND_MS;
const FLIGHT_MS = 7 * SECOND_MS;
/** How long it is in sight, on the way out and on the way back. */
const IN_SIGHT_MS = 1.2 * SECOND_MS;

const WIRE_TOP = 5;
const SAG = 3;
const BIRD_ROOM = 11;
const LIGHT_ROOM = 6;

/** They look to the right. h head, e eye, n beak, b body, w wing. */
const POSES = {
  sit: ['..hh..', 'w.hehn', 'wwbbb.', '..bb..'],
  bow: ['......', 'w.hh..', 'wwhehn', '..bb..'],
  sing: ['..hh.n', 'w.heh.', 'wwbbbn', '..bb..'],
  up: ['.w.hh.', '.wwheh', 'bbbbb.', '......'],
  down: ['...hh.', '...heh', 'bbbbb.', '.ww...'],
} as const;
type Pose = keyof typeof POSES;

const NOTE = ['.m.', '.mm', '.m.', 'mm.'];
const POLE_TOP = ['i...i', 'ppppp', '..p..'];
const POLE_WIDTH = 5;
const POLE_MIDDLE = 2;

/** What each letter of a bird becomes, so that the flock has several. */
const FLOCK = [
  {h: 'o', b: 'y', w: 'g'},
  {h: 'S', b: 'W', w: 's'},
  {h: 'R', b: 'r', w: 'D'},
  {h: 'L', b: 'G', w: 'D'},
] as const;

export function sceneColors(theme: Theme): Partial<Record<string, RGBA>> {
  return {
    o: RGBA.fromHex('#f0853c'),
    y: RGBA.fromHex('#f5d04c'),
    g: RGBA.fromHex('#968c3c'),
    S: RGBA.fromHex('#4f8fc9'),
    s: RGBA.fromHex('#3a6a9a'),
    W: RGBA.fromHex('#c9a184'),
    R: RGBA.fromHex('#d9534a'),
    r: RGBA.fromHex('#c97b6a'),
    D: RGBA.fromHex('#7d6a5c'),
    L: RGBA.fromHex('#5f9e5a'),
    G: RGBA.fromHex('#9cbf6a'),
    e: RGBA.fromHex('#20282b'),
    n: RGBA.fromHex('#8b9ca2'),
    '-': theme.muted,
    p: theme.border,
    i: theme.info,
    m: theme.name,
    '0': theme.border,
    '1': theme.accent,
    '2': theme.value,
    '3': theme.wrong,
    '4': theme.right,
  };
}

/** Looks random, but the same numbers give the same share, from 0 to 1. */
function chance(...seeds: readonly number[]): number {
  let hash = 7;
  for (const seed of seeds) {
    hash = Math.imul(hash ^ (seed + 0x9e37), 0x5bd1e995);
    hash ^= hash >>> 15;
  }
  return (hash >>> 0) / 2 ** 32;
}

function spriteOf(
  pose: Pose,
  colors: (typeof FLOCK)[number],
  looksLeft: boolean,
): string[] {
  return POSES[pose].map(row => {
    const letters = row
      .split('')
      .map(letter =>
        letter === 'h' || letter === 'b' || letter === 'w'
          ? colors[letter]
          : letter,
      );
    return (looksLeft ? letters.toReversed() : letters).join('');
  });
}

/** What a bird on the wire does, `turnMs` after its turn began. */
function moveOf(
  action: number,
  turnMs: number,
): {pose: Pose; lift: number; sings?: boolean} {
  const isFirstHalf = turnMs % 500 < 250;
  if (action > 0.8 && turnMs < 2 * SECOND_MS) {
    return {pose: turnMs % 1000 < 600 ? 'sing' : 'sit', lift: 0, sings: true};
  }
  if (turnMs < SECOND_MS) {
    if (action < 0.2) return {pose: 'sit', lift: isFirstHalf ? 1 : 0};
    if (action < 0.4) return {pose: isFirstHalf ? 'bow' : 'sit', lift: 0};
    if (action < 0.5) {
      return {pose: turnMs % 250 < FRAME_MS ? 'up' : 'down', lift: 1};
    }
  }
  return {pose: 'sit', lift: 0};
}

/** One frame: a letter for each pixel, and a dot where there is none. */
export function wireScene(timeMs: number, width: number): string[] {
  const pixels = Array.from({length: SCENE_HEIGHT}, () =>
    Array.from({length: width}, () => '.'),
  );
  const put = (x: number, y: number, letter: string) => {
    const row = pixels[y];
    if (row && x >= 0 && x < width && letter !== '.') row[x] = letter;
  };
  const stamp = (x: number, y: number, sprite: readonly string[]) => {
    for (const [down, row] of sprite.entries()) {
      for (const [across, letter] of row.split('').entries()) {
        put(Math.round(x) + across, Math.round(y) + down, letter);
      }
    }
  };

  const seconds = timeMs / SECOND_MS;
  const left = POLE_MIDDLE + 2;
  const right = width - 1 - left;
  const sag = SAG + 0.7 * Math.sin(seconds * 0.9);
  const lean = 0.06 * Math.sin(seconds * 0.55);
  const wireAt = (x: number) => {
    const share = Math.min(1, Math.max(0, (x - left) / (right - left)));
    const bent = share + lean * Math.sin(Math.PI * share);
    return Math.round(WIRE_TOP + sag * 4 * bent * (1 - bent));
  };

  for (const x of [0, width - POLE_WIDTH]) {
    stamp(x, WIRE_TOP - 1, POLE_TOP);
    for (let y = WIRE_TOP + 2; y < SCENE_HEIGHT; y += 1) {
      put(x + POLE_MIDDLE, y, 'p');
    }
  }
  for (let x = left; x <= right; x += 1) put(x, wireAt(x), '-');

  const lights = Math.floor((right - left) / LIGHT_ROOM);
  for (let light = 0; light < lights; light += 1) {
    const x = Math.round(left + ((light + 0.5) * (right - left)) / lights);
    const isLit = chance(light, Math.floor(seconds / 2 + light / 3)) > 0.2;
    put(x, wireAt(x) + 1, '-');
    put(x, wireAt(x) + 2, isLit ? String((light % 4) + 1) : '0');
  }

  const count = Math.min(FLOCK.length, Math.floor((right - left) / BIRD_ROOM));
  const flight = Math.floor(timeMs / FLIGHT_EVERY_MS);
  const flownMs = timeMs - (flight + 0.5) * FLIGHT_EVERY_MS;
  for (const [bird, colors] of FLOCK.slice(0, count).entries()) {
    const home = left + ((bird + 0.5) * (right - left)) / count - 3;
    // Small steps along the wire, never as far as the next bird.
    const x = Math.round(home + 1.5 * Math.sin(seconds * 0.2 + bird * 2));
    // On the higher side of its feet, so that it does not hide the wire.
    const y = Math.min(wireAt(x + 2), wireAt(x + 3)) - POSES.sit.length;

    if (flight % count === bird && flownMs >= 0) {
      const isBack = flownMs > FLIGHT_MS / 2;
      const away = (isBack ? FLIGHT_MS - flownMs : flownMs) / IN_SIGHT_MS;
      if (away > 1) continue;
      const goesLeft = bird >= count / 2;
      const pose = Math.floor(timeMs / FRAME_MS) % 2 ? 'up' : 'down';
      stamp(
        x + (goesLeft ? -12 : 12) * away,
        y - 12 * away,
        spriteOf(pose, colors, goesLeft !== isBack),
      );
      continue;
    }

    const ownMs = timeMs + bird * 700;
    const turn = Math.floor(ownMs / TURN_MS);
    const turnMs = ownMs % TURN_MS;
    const looksLeft = chance(bird, turn, 1) < 0.5;
    const {pose, lift, sings} = moveOf(chance(bird, turn, 2), turnMs);
    stamp(x, y - lift, spriteOf(pose, colors, looksLeft));
    if (sings) {
      const rise = Math.floor(turnMs / SECOND_MS);
      stamp(looksLeft ? x - 4 : x + 7, y - 2 - rise, NOTE);
    }
  }
  return pixels.map(row => row.join(''));
}
