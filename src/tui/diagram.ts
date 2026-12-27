import {shortArn, typeOf, type Link, type Resource} from '../infra/infra.ts';
import type {Token} from './highlight.ts';
import {
  describe,
  EVERYTHING,
  MISSING,
  type BoxStyle,
} from './resource_views.ts';
import type {Symbols} from './symbols.ts';
import type {Role} from './theme.ts';

/** Rows of an arrow: what it does, the line, and the target as configured. */
const LANE = 3;
const MIN_LABEL = 8;
/** From the side of a box to what is inside. */
const PADDING = 2;
/** How much of the width a box may take before its children wrap. */
const BOX_SHARE = 0.6;

const LINK_COLORS: Record<Link['kind'], Role> = {
  allow: 'info',
  deny: 'wrong',
  flow: 'right',
};

const UP = 1;
const DOWN = 2;
const LEFT = 4;
const RIGHT = 8;

interface Box {
  key: string;
  title: string;
  name: string;
  style: BoxStyle;
  body: Token[][];
  fresh: boolean;
  /** The boxes drawn inside this one. */
  children: Box[];
  /** The box that this one is drawn inside of. */
  outer?: Box;
  level: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Arrow {
  from: Box;
  to: Box;
  link: Link;
  lane: number;
}

class Canvas {
  private readonly glyphs: string;
  private readonly cells: Token[][] = [];
  private readonly lines = new Map<string, number>();

  /** Takes `Symbols.lines`. */
  constructor(glyphs: string) {
    this.glyphs = glyphs;
  }

  put(x: number, y: number, text: string, role: Role): void {
    for (const [offset, char] of Array.from(text).entries()) {
      this.row(y)[x + offset] = {text: char, role};
    }
  }

  /** Lines that meet become a corner or a crossing. */
  line(x: number, y: number, directions: number, role: Role): void {
    const key = `${x},${y}`;
    const all = (this.lines.get(key) ?? 0) | directions;
    this.lines.set(key, all);
    this.put(x, y, this.glyphs.charAt(all), role);
  }

  /** Neighbors of the same color become one token. */
  toLines(): Token[][] {
    return this.cells.map(row => {
      const tokens: Token[] = [];
      for (const cell of Array.from(
        row,
        (found): Token => found ?? {text: ' ', role: 'text'},
      )) {
        const last = tokens.at(-1);
        if (last?.role === cell.role) last.text += cell.text;
        else tokens.push({...cell});
      }
      return tokens;
    });
  }

  private row(y: number): Token[] {
    while (this.cells.length <= y) this.cells.push([]);
    const row = this.cells[y];
    if (!row) throw new Error(`No row ${y}`);
    return row;
  }
}

function matches(pattern: string, arn: string): boolean {
  if (pattern.startsWith(`${arn}/`)) return true;
  const source = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replaceAll('*', '.*')
    .replaceAll('?', '.');
  return new RegExp(`^${source}$`).test(arn);
}

function shorten(text: string, limit: number, ellipsis: string): string {
  return text.length > limit
    ? text.slice(0, limit - ellipsis.length) + ellipsis
    : text;
}

/** The arrows and the columns only know the outermost boxes. */
function rootOf(box: Box): Box {
  return box.outer ? rootOf(box.outer) : box;
}

function lengthOf(row: readonly Token[]): number {
  return row.reduce((sum, {text}) => sum + text.length, 0);
}

function createBox(
  look: Pick<Box, 'key' | 'title' | 'name' | 'style' | 'body' | 'fresh'>,
  symbols: Symbols,
): Box {
  const {title, name, body, style, fresh} = look;
  const heading = `${fresh ? `${symbols.fresh} ` : ''}${symbols.icons[style.icon]} ${title}`;
  return {
    ...look,
    title: heading,
    children: [],
    level: 0,
    x: 0,
    y: 0,
    width: Math.max(heading.length + 1, name.length, ...body.map(lengthOf)) + 4,
    height: body.length + 3,
  };
}

/** Puts every box after the ones that point at it. */
function connect(
  infra: readonly Resource[],
  fresh: ReadonlySet<string>,
  symbols: Symbols,
): {boxes: Box[]; arrows: Arrow[]} {
  const boxes = new Map(
    infra.map(item => [
      item.arn,
      createBox(
        {
          key: item.arn,
          title: typeOf(item),
          name: item.name,
          fresh: fresh.has(item.arn),
          ...describe(item, symbols),
        },
        symbols,
      ),
    ]),
  );
  for (const {arn, parent = ''} of infra) {
    const [box, outer] = [boxes.get(arn), boxes.get(parent)];
    if (!box || !outer) continue;
    box.outer = outer;
    outer.children.push(box);
  }
  const arrows: Arrow[] = [];
  /** Between roots: a box moves with everything inside it. */
  const next = new Map<Box, Box[]>();

  const reaches = (from: Box, target: Box): boolean =>
    from === target || (next.get(from) ?? []).some(box => reaches(box, target));
  const pushAfter = (box: Box, level: number) => {
    box.level = Math.max(box.level, level);
    for (const after of next.get(box) ?? []) pushAfter(after, box.level + 1);
  };
  const extra = (
    key: string,
    title: string,
    name: string,
    style: BoxStyle,
  ): Box => {
    const box =
      boxes.get(key) ??
      createBox({key, title, name, style, body: [], fresh: false}, symbols);
    boxes.set(key, box);
    return box;
  };

  for (const {arn, links} of infra) {
    const from = boxes.get(arn);
    if (!from) continue;
    for (const link of links) {
      const found =
        link.to === '*' ? [] : infra.filter(item => matches(link.to, item.arn));
      const targets = found.flatMap(item => boxes.get(item.arn) ?? []);
      if (!targets.length) {
        targets.push(
          link.to === '*'
            ? extra('*', 'everything', '*', EVERYTHING)
            : extra(link.to, 'missing', shortArn(link.to), MISSING),
        );
      }
      for (const target of targets) {
        // An arrow back would cross the drawing. Name the box again instead.
        const to = reaches(rootOf(target), rootOf(from))
          ? extra(
              `${arn} ${target.key}`,
              'seen',
              `${symbols.again} ${target.name}`,
              target.style,
            )
          : target;
        next.set(rootOf(from), [...(next.get(rootOf(from)) ?? []), rootOf(to)]);
        pushAfter(rootOf(to), rootOf(from).level + 1);
        arrows.push({from, to, link, lane: 0});
      }
    }
  }

  // What nothing points at goes with the things that are pointed at.
  const joined = new Set(
    arrows.flatMap(({from, to}) => [rootOf(from), rootOf(to)]),
  );
  if (arrows.length) {
    for (const box of boxes.values()) if (!joined.has(box)) box.level = 1;
  }
  const roots = [...boxes.values()].filter(box => !box.outer);
  return {boxes: roots, arrows};
}

/**
 * Makes each box as large as its children, side by side while they fit in the
 * limit. Their places are still relative to the box.
 */
function fitChildren(box: Box, limit: number): void {
  let [x, y, rowHeight] = [PADDING, box.height - 1, 0];
  for (const child of box.children) {
    fitChildren(child, limit - PADDING * 2);
    if (x > PADDING && x + child.width + PADDING > limit) {
      [x, y, rowHeight] = [PADDING, y + rowHeight, 0];
    }
    child.x = x;
    child.y = y;
    x += child.width + 1;
    rowHeight = Math.max(rowHeight, child.height);
    box.width = Math.max(box.width, child.x + child.width + PADDING);
    box.height = y + rowHeight + 1;
  }
}

/** Turns the places of the children into places in the drawing. */
function settleChildren(box: Box): void {
  for (const child of box.children) {
    child.x += box.x;
    child.y += box.y;
    settleChildren(child);
  }
}

/** Several arrows to one box arrive one under the other. */
function assignLanes(arrows: readonly Arrow[]): void {
  const incoming = new Map<Box, number>();
  for (const arrow of arrows) {
    const lane = incoming.get(arrow.to) ?? 0;
    arrow.lane = lane;
    incoming.set(arrow.to, lane + 1);
    // A box with children grows below its own rows, so this holds for both.
    arrow.to.height = Math.max(arrow.to.height, (lane + 1) * LANE);
  }
}

function placeRows(columns: readonly Box[][], arrows: readonly Arrow[]): void {
  // From the right, so that a box can stand beside what it points at.
  for (const column of columns.toReversed()) {
    const order = (box: Box) => {
      const first = arrows.findIndex(({to}) => rootOf(to) === box);
      return first < 0 ? arrows.length : first;
    };
    column.sort((one, other) => order(one) - order(other));
    let free = 0;
    for (const box of column) {
      const targets = arrows.filter(({from}) => rootOf(from) === box);
      box.y = Math.max(
        free,
        Math.min(...targets.map(({to}) => rootOf(to).y), Infinity),
      );
      if (!Number.isFinite(box.y)) box.y = free;
      free = box.y + box.height;
    }
  }
}

function drawBox(canvas: Canvas, box: Box, symbols: Symbols): void {
  const {x, y, width, height, title, name, body, fresh} = box;
  const {top, bottom, side} = symbols.frames[box.style.frame];
  const color = fresh ? 'value' : box.style.color;
  const across = width - 2;
  canvas.put(x, y, top[0] + top[1].repeat(across) + top[2], color);
  canvas.put(x + 1, y, ` ${title} `, color);
  for (let row = 1; row < height - 1; row += 1) {
    canvas.put(x, y + row, side + ' '.repeat(across) + side, color);
  }
  canvas.put(x + 2, y + 1, name, 'text');
  for (const [index, tokens] of body.entries()) {
    let place = x + 2;
    for (const {text, role} of tokens) {
      canvas.put(place, y + 2 + index, text, role);
      place += text.length;
    }
  }
  const base = bottom[0] + bottom[1].repeat(across) + bottom[2];
  canvas.put(x, y + height - 1, base, color);
  for (const child of box.children) drawBox(canvas, child, symbols);
}

function drawArrow(
  canvas: Canvas,
  {from, to, link, lane}: Arrow,
  bus: number,
  label: number,
  {heads, ellipsis}: Symbols,
): void {
  const color = LINK_COLORS[link.kind];
  const start = rootOf(from).x + rootOf(from).width;
  const exit = from.y + 1;
  const row = to.y + 1 + lane * LANE;
  const end = rootOf(to).x - 1;
  for (let x = start; x < end; x += 1) {
    if (x < bus) canvas.line(x, exit, LEFT | RIGHT, color);
    else if (x > bus) canvas.line(x, row, LEFT | RIGHT, color);
  }
  if (row === exit) {
    canvas.line(bus, row, LEFT | RIGHT, color);
  } else {
    const [out, into] = row > exit ? [DOWN, UP] : [UP, DOWN];
    canvas.line(bus, exit, LEFT | out, color);
    const [top, last] = row > exit ? [exit, row] : [row, exit];
    for (let y = top + 1; y < last; y += 1) {
      canvas.line(bus, y, UP | DOWN, color);
    }
    canvas.line(bus, row, into | RIGHT, color);
  }
  canvas.put(end, row, link.kind === 'deny' ? heads.stop : heads.pass, color);

  const text = rootOf(to).x - 2 - label;
  canvas.put(text, row - 1, shorten(link.label, label, ellipsis), color);
  const target = shortArn(link.to);
  if (target !== to.name) {
    canvas.put(text, row + 1, shorten(target, label, ellipsis), 'muted');
  }
}

/**
 * Draws any resources as boxes joined by arrows, from left to right. Labels
 * give way first when the width is short. After that, it is wider than asked.
 */
export function drawDiagram(
  infra: readonly Resource[],
  width: number,
  fresh: ReadonlySet<string>,
  symbols: Symbols,
): Token[][] {
  const {boxes, arrows} = connect(infra, fresh, symbols);
  const columns: Box[][] = [];
  for (const box of boxes) (columns[box.level] ??= []).push(box);
  assignLanes(arrows);
  for (const box of boxes) fitChildren(box, Math.floor(width * BOX_SHARE));
  placeRows(columns, arrows);

  const widths = columns.map(column =>
    Math.max(...column.map(box => box.width)),
  );
  // One vertical track for each box that sends arrows to the next column.
  const senders = columns.map((_, level) => [
    ...new Set(
      arrows.map(({from}) => from).filter(box => rootOf(box).level === level),
    ),
  ]);
  const gaps = senders.slice(0, -1).map(({length}) => length * 2 + 3);
  const wanted = Math.max(
    0,
    ...arrows.map(({link, to}) =>
      Math.max(
        link.label.length,
        shortArn(link.to) === to.name ? 0 : shortArn(link.to).length,
      ),
    ),
  );
  const fixed = [...widths, ...gaps].reduce((sum, size) => sum + size, 0);
  const room = gaps.length
    ? Math.floor((width - fixed) / gaps.length)
    : width - fixed;
  const label = Math.min(wanted, Math.max(room, MIN_LABEL));

  let x = 0;
  for (const [level, column] of columns.entries()) {
    for (const box of column) {
      box.x = x;
      box.width = widths[level] ?? box.width;
      settleChildren(box);
    }
    x += (widths[level] ?? 0) + (gaps[level] ?? 0) + label;
  }

  const canvas = new Canvas(symbols.lines);
  // Arrows first: one that skips a column passes behind the boxes.
  for (const arrow of arrows) {
    const track = senders[rootOf(arrow.from).level]?.indexOf(arrow.from) ?? 0;
    const bus = rootOf(arrow.from).x + rootOf(arrow.from).width + 1 + track * 2;
    drawArrow(canvas, arrow, bus, label, symbols);
  }
  for (const box of boxes) drawBox(canvas, box, symbols);
  for (const {from, link} of arrows) {
    canvas.put(
      rootOf(from).x + rootOf(from).width - 1,
      from.y + 1,
      symbols.lines.charAt(UP | DOWN | RIGHT),
      LINK_COLORS[link.kind],
    );
  }
  return canvas.toLines();
}
