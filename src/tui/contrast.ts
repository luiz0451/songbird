import {RGBA} from '@opentui/core';

/** The least that WCAG AA asks for text. */
export const READABLE = 4.5;

const STEPS = 20;

function linear(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function gamma(value: number): number {
  return value <= 0.0031308
    ? value * 12.92
    : 1.055 * value ** (1 / 2.4) - 0.055;
}

function luminance({r, g, b}: RGBA): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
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

/** The closest color to `color` that can be read on the background. */
export function readable(color: RGBA, background: RGBA): RGBA {
  const [black, white] = [RGBA.fromHex('#000000'), RGBA.fromHex('#ffffff')];
  const end =
    contrast(white, background) > contrast(black, background) ? white : black;
  for (let step = 0; step < STEPS; step += 1) {
    const candidate = mix(color, end, step / STEPS);
    if (contrast(candidate, background) >= READABLE) return candidate;
  }
  return end;
}

/** https://bottosson.github.io/posts/oklab */
function toOklab({r, g, b}: RGBA): [l: number, a: number, b: number] {
  const [red, green, blue] = [linear(r), linear(g), linear(b)];
  const long = Math.cbrt(
    0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue,
  );
  const medium = Math.cbrt(
    0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue,
  );
  const short = Math.cbrt(
    0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue,
  );
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ];
}

function linearFromOklab(l: number, a: number, b: number): number[] {
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

/** As the eye sees it, from 0 to 1: yellow and blue can be compared. */
export function lightness(color: RGBA): number {
  return toOklab(color)[0];
}

/** The same hue at another lightness, paler when the screen cannot show it. */
export function atLightness(color: RGBA, target: number): RGBA {
  const [, a, b] = toOklab(color);
  for (let step = STEPS; step > 0; step -= 1) {
    const share = step / STEPS;
    const channels = linearFromOklab(target, a * share, b * share);
    if (channels.every(value => value >= 0 && value <= 1)) {
      const [red = 0, green = 0, blue = 0] = channels.map(gamma);
      return RGBA.fromValues(red, green, blue);
    }
  }
  const gray = gamma(target ** 3);
  return RGBA.fromValues(gray, gray, gray);
}
