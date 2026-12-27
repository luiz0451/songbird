import {
  RGBA,
  type BoxOptions,
  type ScrollBoxOptions,
  type TerminalColors,
  type ThemeMode,
} from '@opentui/core';
import {atLightness, lightness, mix, readable} from './contrast.ts';
import {SYMBOLS, wireOf, type Symbols, type SymbolSet} from './symbols.ts';

/** Colors by role, and the symbols. */
export interface Theme {
  background: RGBA;
  /** The wire of an area without the focus. */
  border: RGBA;
  text: RGBA;
  muted: RGBA;
  /** Where the person is: the chosen row, the panel with the focus. */
  accent: RGBA;
  /** Flags, links and data that flows. */
  info: RGBA;
  /** Names of AWS services and operations. */
  name: RGBA;
  /** Values that deserve a look. */
  value: RGBA;
  right: RGBA;
  wrong: RGBA;
  symbols: Symbols;
}

/** The colors that text can have. */
export type Role = Exclude<keyof Theme, 'background' | 'border' | 'symbols'>;

/**
 * The saffron finch, for a terminal that does not tell its colors. They share
 * one lightness, so that none is louder than the others.
 */
const THEMES: Record<ThemeMode, Omit<Theme, 'symbols'>> = {
  dark: {
    background: RGBA.fromHex('#0c1316'),
    border: RGBA.fromHex('#41555c'),
    text: RGBA.fromHex('#e9ede4'),
    muted: RGBA.fromHex('#8b9ca2'),
    accent: RGBA.fromHex('#d2ad18'),
    info: RGBA.fromHex('#6fbbe6'),
    name: RGBA.fromHex('#b8a1f2'),
    value: RGBA.fromHex('#f1995b'),
    right: RGBA.fromHex('#82c575'),
    wrong: RGBA.fromHex('#ff888e'),
  },
  light: {
    background: RGBA.fromHex('#fcfaf3'),
    border: RGBA.fromHex('#bfb69f'),
    text: RGBA.fromHex('#1f292c'),
    muted: RGBA.fromHex('#566165'),
    accent: RGBA.fromHex('#7b5b01'),
    info: RGBA.fromHex('#21688b'),
    name: RGBA.fromHex('#694ba7'),
    value: RGBA.fromHex('#9f3e10'),
    right: RGBA.fromHex('#327043'),
    wrong: RGBA.fromHex('#aa2834'),
  },
};

export function themeFor(mode: ThemeMode | null, set: SymbolSet): Theme {
  const theme = THEMES[mode ?? 'dark'];
  return {
    ...theme,
    background: RGBA.defaultBackground(theme.background),
    symbols: SYMBOLS[set],
  };
}

type MainColors = Pick<
  TerminalColors,
  'defaultBackground' | 'defaultForeground' | 'palette'
>;

/** For the colors, on a dark and on a light background. */
const LIGHTNESS = {onDark: 0.77, onLight: 0.5};

/**
 * The hues of the terminal, at one lightness that can be read on its background.
 * Undefined when the terminal does not tell them.
 */
export function terminalTheme(
  {defaultBackground, defaultForeground, palette}: MainColors,
  set: SymbolSet,
): Theme | undefined {
  // In the order of every terminal, after black.
  const [, red, green, yellow, blue, magenta, cyan] = palette;
  if (!defaultBackground || !defaultForeground) return undefined;
  if (!red || !green || !yellow || !blue || !magenta || !cyan) return undefined;
  const background = RGBA.fromHex(defaultBackground);
  const foreground = RGBA.fromHex(defaultForeground);
  const isDark = lightness(background) < lightness(foreground);
  const level = isDark ? LIGHTNESS.onDark : LIGHTNESS.onLight;
  const color = (hex: string) =>
    readable(atLightness(RGBA.fromHex(hex), level), background);
  return {
    // By reference, so that a transparent terminal stays transparent.
    background: RGBA.defaultBackground(background),
    border: mix(background, foreground, 0.3),
    text: readable(foreground, background),
    muted: readable(mix(background, foreground, 0.55), background),
    accent: color(yellow),
    info: color(blue),
    name: color(magenta),
    value: color(cyan),
    right: color(green),
    wrong: color(red),
    symbols: SYMBOLS[set],
  };
}

/** A thin scroll bar that does not touch the text. */
export function scrollStyle(theme: Theme): Partial<ScrollBoxOptions> {
  const hidden = theme.symbols.hasBlocks ? {} : {visible: false};
  return {
    horizontalScrollbarOptions: {
      ...hidden,
      trackOptions: {
        foregroundColor: theme.border,
        backgroundColor: 'transparent',
      },
    },
    contentOptions: {gap: 1, paddingRight: 1},
    verticalScrollbarOptions: {
      ...hidden,
      width: 1,
      trackOptions: {
        width: 1,
        foregroundColor: theme.border,
        backgroundColor: 'transparent',
      },
    },
  };
}

/** An area hangs from a wire with its title. The color shows the focus. */
export function wireStyle(theme: Theme, title?: string): BoxOptions {
  return {
    border: ['top'],
    borderColor: theme.border,
    customBorderChars: wireOf(theme.symbols),
    title: title && ` ${title} `,
    titleColor: theme.text,
  };
}
