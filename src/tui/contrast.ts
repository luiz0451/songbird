import {RGBA} from '@opentui/core';

/** The least that WCAG AA asks for text. */
export const READABLE = 4.5;

const STEPS = 20;

function luminance({r, g, b}: RGBA): number {
  const [red = 0, green = 0, blue = 0] = [r, g, b].map(value =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** From 1, the same color, to 21, black on white. */
export function contrast(one: RGBA, other: RGBA): number {
  const [dark = 0, light = 0] = [luminance(one), luminance(other)].toSorted(
    (a, b) => a - b,
  );
  return (light + 0.05) / (dark + 0.05);
}

/** `share` goes from 0, all `from`, to 1, all `to`. */
export function mix(from: RGBA, to: RGBA, share: number): RGBA {
  const blend = (a: number, b: number) => a + (b - a) * share;
  return RGBA.fromValues(
    blend(from.r, to.r),
    blend(from.g, to.g),
    blend(from.b, to.b),
  );
}

/** The closest color to `color` that can be read on every area. */
export function readable(color: RGBA, areas: readonly RGBA[]): RGBA {
  const worst = (candidate: RGBA) =>
    Math.min(...areas.map(area => contrast(candidate, area)));
  const [black, white] = [RGBA.fromHex('#000000'), RGBA.fromHex('#ffffff')];
  const end = worst(white) > worst(black) ? white : black;
  for (let step = 0; step < STEPS; step += 1) {
    const candidate = mix(color, end, step / STEPS);
    if (worst(candidate) >= READABLE) return candidate;
  }
  return end;
}
