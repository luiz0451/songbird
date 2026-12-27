import {
  bg,
  bold,
  fg,
  RGBA,
  type BoxOptions,
  type ScrollBoxOptions,
  type TerminalColors,
  type TextChunk,
  type ThemeMode,
} from '@opentui/core';
import {mix, readable} from './contrast.ts';
import {barOf, SYMBOLS, type Symbols, type SymbolSet} from './symbols.ts';

/** Colors by role, and the symbols. */
export interface Theme {
  /** Areas differ by their background, not by a frame around them. */
  background: RGBA;
  panel: RGBA;
  /** A panel on top of others: where the person types. */
  element: RGBA;
  /** The bar of a panel without the focus. */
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
  /** Text on a badge or on the chosen row. */
  onBadge: RGBA;
  symbols: Symbols;
}

/** The colors that text can have. */
export type Role = Exclude<
  keyof Theme,
  'background' | 'panel' | 'element' | 'border' | 'onBadge' | 'symbols'
>;

/**
 * The saffron finch: yellow for the body, orange for the forehead, over a
 * background of dusk, or of straw in a light terminal.
 */
const THEMES: Record<ThemeMode, Omit<Theme, 'symbols'>> = {
  dark: {
    background: RGBA.fromHex('#0c1316'),
    panel: RGBA.fromHex('#131d21'),
    element: RGBA.fromHex('#1b282d'),
    border: RGBA.fromHex('#41555c'),
    text: RGBA.fromHex('#e9ede4'),
    muted: RGBA.fromHex('#8b9ca2'),
    accent: RGBA.fromHex('#f5d04c'),
    info: RGBA.fromHex('#6fbbe6'),
    name: RGBA.fromHex('#b8a1f2'),
    value: RGBA.fromHex('#f0985a'),
    right: RGBA.fromHex('#8ccf7e'),
    wrong: RGBA.fromHex('#f27d83'),
    onBadge: RGBA.fromHex('#0c1316'),
  },
  light: {
    background: RGBA.fromHex('#fcfaf3'),
    panel: RGBA.fromHex('#f5f1e5'),
    element: RGBA.fromHex('#ece6d6'),
    border: RGBA.fromHex('#bfb69f'),
    text: RGBA.fromHex('#1f292c'),
    muted: RGBA.fromHex('#566165'),
    accent: RGBA.fromHex('#7a5a00'),
    info: RGBA.fromHex('#155f82'),
    name: RGBA.fromHex('#6547a3'),
    value: RGBA.fromHex('#a03f12'),
    right: RGBA.fromHex('#28663a'),
    wrong: RGBA.fromHex('#ab2935'),
    onBadge: RGBA.fromHex('#fcfaf3'),
  },
};

export function themeFor(mode: ThemeMode | null, set: SymbolSet): Theme {
  return {...THEMES[mode ?? 'dark'], symbols: SYMBOLS[set]};
}

type MainColors = Pick<
  TerminalColors,
  'defaultBackground' | 'defaultForeground' | 'palette'
>;

/**
 * The colors of the terminal, corrected only where they cannot be read.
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
  const panel = mix(background, foreground, 0.05);
  const element = mix(background, foreground, 0.1);
  const areas = [background, panel, element];
  const color = (hex: string) => readable(RGBA.fromHex(hex), areas);
  return {
    // By reference, so that a transparent terminal stays transparent.
    background: RGBA.defaultBackground(background),
    panel,
    element,
    border: mix(background, foreground, 0.3),
    text: readable(foreground, areas),
    muted: readable(mix(background, foreground, 0.55), areas),
    accent: color(yellow),
    info: color(blue),
    name: color(magenta),
    value: color(cyan),
    right: color(green),
    wrong: color(red),
    onBadge: background,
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

export function badge(theme: Theme, role: Role, label: string): TextChunk {
  return bold(bg(theme[role])(fg(theme.onBadge)(` ${label} `)));
}

/** An area with its own background. */
export function areaStyle(theme: Theme): BoxOptions {
  return {backgroundColor: theme.panel, paddingX: 2, paddingY: 1};
}

/** An area with a bar that shows the focus. */
export function panelStyle(theme: Theme): BoxOptions {
  return {
    backgroundColor: theme.panel,
    border: ['left'],
    borderColor: theme.border,
    customBorderChars: barOf(theme.symbols),
    paddingLeft: 2,
    paddingRight: 1,
    paddingY: 1,
  };
}
