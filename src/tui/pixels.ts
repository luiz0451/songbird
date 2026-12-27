import {bg, fg, StyledText, type RGBA} from '@opentui/core';

/**
 * Half blocks make two square pixels of each cell. A letter without a color is
 * transparent.
 */
export function drawPixels(
  pixels: readonly string[],
  colors: Partial<Record<string, RGBA>>,
): StyledText {
  const chunks = [];
  for (let row = 0; row < pixels.length; row += 2) {
    if (row) chunks.push(fg('transparent')('\n'));
    const below = pixels[row + 1] ?? '';
    for (const [column, pixel] of (pixels[row] ?? '').split('').entries()) {
      const top = colors[pixel];
      const bottom = colors[below[column] ?? ''];
      if (top && bottom) chunks.push(bg(bottom)(fg(top)('▀')));
      else if (top) chunks.push(fg(top)('▀'));
      else if (bottom) chunks.push(fg(bottom)('▄'));
      else chunks.push(fg('transparent')(' '));
    }
  }
  return new StyledText(chunks);
}
