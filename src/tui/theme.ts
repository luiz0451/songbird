import {
  bg,
  bold,
  fg,
  RGBA,
  type ScrollBoxOptions,
  type TextChunk,
  type ThemeMode,
} from '@opentui/core';
import {SYMBOLS, type Symbols, type SymbolSet} from './symbols.ts';

/**
 * Colors by role, and the symbols. The background is always the one of the terminal, except in
 * a badge, which brings its own pair.
 */
export interface Theme {
  text: RGBA;
  muted: RGBA;
  /** What the person can act on: keys, flags, focus. */
  accent: RGBA;
  /** Names of AWS services and operations. */
  name: RGBA;
  /** Values that deserve a look. */
  value: RGBA;
  right: RGBA;
  wrong: RGBA;
  /** Text on a badge. */
  onBadge: RGBA;
  symbols: Symbols;
}

export type Role = Exclude<keyof Theme, 'onBadge' | 'symbols'>;

const THEMES: Record<ThemeMode, Omit<Theme, 'symbols'>> = {
  dark: {
    text: RGBA.defaultForeground(),
    muted: RGBA.fromHex('#8d95aa'),
    accent: RGBA.fromHex('#7cc7ff'),
    name: RGBA.fromHex('#c8a8ff'),
    value: RGBA.fromHex('#ffc777'),
    right: RGBA.fromHex('#9fdf7c'),
    wrong: RGBA.fromHex('#ff8791'),
    onBadge: RGBA.fromHex('#15171e'),
  },
  light: {
    text: RGBA.defaultForeground(),
    muted: RGBA.fromHex('#5b6275'),
    accent: RGBA.fromHex('#0b5fb0'),
    name: RGBA.fromHex('#6a3cc0'),
    value: RGBA.fromHex('#8a5300'),
    right: RGBA.fromHex('#1c7320'),
    wrong: RGBA.fromHex('#b3261e'),
    onBadge: RGBA.fromHex('#ffffff'),
  },
};

export function themeFor(mode: ThemeMode | null, set: SymbolSet): Theme {
  return {...THEMES[mode ?? 'dark'], symbols: SYMBOLS[set]};
}

/** A thin scroll bar that does not touch the text. */
export function scrollStyle(theme: Theme): Partial<ScrollBoxOptions> {
  const hidden = theme.symbols.hasScrollbar ? {} : {visible: false};
  return {
    horizontalScrollbarOptions: hidden,
    contentOptions: {gap: 1, paddingRight: 1},
    verticalScrollbarOptions: {
      ...hidden,
      width: 1,
      trackOptions: {
        width: 1,
        foregroundColor: theme.muted,
        backgroundColor: 'transparent',
      },
    },
  };
}

export function badge(theme: Theme, role: Role, label: string): TextChunk {
  return bold(bg(theme[role])(fg(theme.onBadge)(` ${label} `)));
}
