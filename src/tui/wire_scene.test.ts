import assert from 'node:assert/strict';
import {test} from 'node:test';
import {SCENE_HEIGHT, wireScene} from './wire_scene.ts';

const MINUTE_MS = 60_000;
const WIDTH = 60;

function frames(width = WIDTH): string[][] {
  return Array.from({length: MINUTE_MS / 125}, (_, index) =>
    wireScene(index * 125, width),
  );
}

/** Every bird has one eye, and nothing else has. */
function eyes(frame: readonly string[]): number {
  return frame.join('').split('e').length - 1;
}

test('every frame fills the same room, at any width', () => {
  for (const width of [40, WIDTH, 77]) {
    for (const frame of frames(width)) {
      assert.equal(frame.length, SCENE_HEIGHT);
      assert.ok(frame.every(row => row.length === width));
    }
  }
});

test('the same time gives the same frame', () => {
  assert.deepEqual(wireScene(12_345, WIDTH), wireScene(12_345, WIDTH));
});

test('the wire goes from pole to pole without a gap, and sways', () => {
  // Before the first flight: a bird that leaves passes in front of the wire.
  const heights = frames()
    .slice(0, 50)
    .map(frame => {
      for (let column = 4; column < WIDTH - 4; column += 1) {
        assert.ok(frame.some(row => row[column] === '-'));
      }
      return frame.findLastIndex(row => row[WIDTH / 2] === '-');
    });
  assert.ok(new Set(heights).size > 1);
});

test('a bird leaves at times, and the others stay', () => {
  const counts = frames().map(eyes);
  const all = Math.max(...counts);
  assert.ok(all >= 4);
  assert.ok(counts.includes(all - 1));
  assert.ok(Math.min(...counts) >= all - 1);
});

test('little changes from one frame to the next', () => {
  const all = frames().map(frame => frame.join(''));
  let changed = 0;
  for (const [index, frame] of all.entries()) {
    const before = all[index - 1] ?? frame;
    changed += frame.split('').filter((at, i) => at !== before[i]).length;
  }
  const share = changed / (all.length * WIDTH * SCENE_HEIGHT);
  assert.ok(share < 0.03, `${share}`);
});
