import type {BorderCharacters} from '@opentui/core';

/** The outline of a box: each row from left to right. */
export interface Frame {
  top: readonly [left: string, across: string, right: string];
  bottom: readonly [left: string, across: string, right: string];
  side: string;
}

/**
 * Every glyph of the interface, by what it means. A screen asks for the name,
 * so another set changes all of them at once.
 */
export interface Symbols {
  icons: Record<
    | 'role'
    | 'bucket'
    | 'queue'
    | 'vpc'
    | 'subnet'
    | 'instance'
    | 'service'
    | 'file'
    | 'missing'
    | 'everything',
    string
  >;
  frames: Record<'plain' | 'bucket' | 'queue' | 'subnet' | 'missing', Frame>;
  /** Indexed by the sum of up 1, down 2, left 4 and right 8. */
  lines: string;
  spinner: readonly string[];
  pass: string;
  fail: string;
  pending: string;
  fresh: string;
  prompt: string;
  ellipsis: string;
  /** Before a name that is already somewhere else in the diagram. */
  again: string;
  previous: string;
  move: string;
  choose: string;
  turn: string;
  /** Between two keys of the footer. */
  between: string;
  progress: {done: string; left: string};
  message: {there: string; none: string};
  heads: {pass: string; stop: string};
  branch: {next: string; last: string};
  /** The line that separates areas. */
  wire: string;
  /** Block characters: the scroll bar and the big title. */
  hasBlocks: boolean;
}

export type SymbolSet = 'nerd' | 'ascii';

export const SYMBOLS: Record<SymbolSet, Symbols> = {
  // The icons are from Font Awesome, inside every Nerd Font.
  nerd: {
    icons: {
      role: '\uf2c1',
      bucket: '\uf171',
      queue: '\uf01c',
      vpc: '\uf132',
      subnet: '\uf00a',
      instance: '\uf233',
      service: '\uf013',
      file: '\uf016',
      missing: '\uf059',
      everything: '\uf069',
    },
    frames: {
      plain: {top: ['╭', '─', '╮'], bottom: ['╰', '─', '╯'], side: '│'},
      // Open on top, with a solid base: something to put things in.
      bucket: {top: ['┌', '╌', '┐'], bottom: ['┕', '━', '┙'], side: '│'},
      // A pipe.
      queue: {top: ['╒', '═', '╕'], bottom: ['╘', '═', '╛'], side: '│'},
      subnet: {top: ['┌', '─', '┐'], bottom: ['└', '─', '┘'], side: '│'},
      missing: {top: ['╭', '┄', '╮'], bottom: ['╰', '┄', '╯'], side: '┆'},
    },
    lines: ' │││─╯╮┤─╰╭├─┴┬┼',
    spinner: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
    pass: '\uf00c',
    fail: '\uf00d',
    pending: '◌',
    fresh: '●',
    prompt: '❯',
    ellipsis: '…',
    again: '↩',
    previous: '↑',
    move: '↑ ↓ ← →',
    choose: '↑ ↓',
    turn: '← →',
    between: '·',
    progress: {done: '━', left: '┄'},
    message: {there: '▮', none: '▯'},
    heads: {pass: '▶', stop: '✕'},
    branch: {next: '├─', last: '└─'},
    wire: '─',
    hasBlocks: true,
  },
  ascii: {
    icons: {
      role: '@',
      bucket: 'U',
      queue: '=',
      vpc: '%',
      subnet: ':',
      instance: '&',
      service: '$',
      file: '-',
      missing: '?',
      everything: '*',
    },
    frames: {
      plain: {top: ['+', '-', '+'], bottom: ['+', '-', '+'], side: '|'},
      bucket: {top: ['+', ' ', '+'], bottom: ['+', '=', '+'], side: '|'},
      queue: {top: ['+', '=', '+'], bottom: ['+', '=', '+'], side: '|'},
      subnet: {top: ['+', '-', '+'], bottom: ['+', '-', '+'], side: '|'},
      missing: {top: ['+', '.', '+'], bottom: ['+', '.', '+'], side: ':'},
    },
    lines: ' |||-+++-+++-+++',
    spinner: ['|', '/', '-', '\\'],
    pass: 'v',
    fail: 'x',
    pending: 'o',
    fresh: '*',
    prompt: '>',
    ellipsis: '...',
    again: '<',
    previous: 'up',
    move: 'arrows',
    choose: 'up/down',
    turn: 'left/right',
    between: '|',
    progress: {done: '=', left: '.'},
    message: {there: '#', none: '.'},
    heads: {pass: '>', stop: 'x'},
    branch: {next: '|-', last: '`-'},
    wire: '-',
    // OpenTUI has no other way to draw them.
    hasBlocks: false,
  },
};

/** Only the wire of an area is drawn. OpenTUI asks for the whole frame. */
export function wireOf({wire}: Symbols): BorderCharacters {
  return {
    topLeft: wire,
    topRight: wire,
    bottomLeft: wire,
    bottomRight: wire,
    horizontal: wire,
    vertical: ' ',
    topT: wire,
    bottomT: wire,
    leftT: ' ',
    rightT: ' ',
    cross: wire,
  };
}

export function frameOf({frames}: Symbols): BorderCharacters {
  const {top, bottom, side} = frames.plain;
  return {
    topLeft: top[0],
    topRight: top[2],
    bottomLeft: bottom[0],
    bottomRight: bottom[2],
    horizontal: top[1],
    vertical: side,
    topT: top[1],
    bottomT: bottom[1],
    leftT: side,
    rightT: side,
    cross: side,
  };
}
