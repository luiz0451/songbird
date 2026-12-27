import type {Resource, SubnetResource} from '../infra/infra.ts';
import type {Token} from './highlight.ts';
import type {Symbols} from './symbols.ts';
import type {Role} from './theme.ts';

export interface BoxStyle {
  icon: keyof Symbols['icons'];
  color: Role;
  frame: keyof Symbols['frames'];
}

/** How one kind of resource looks. */
interface ResourceView<Item> extends BoxStyle {
  /** The same in a few words, for one line. */
  summary(item: Item, symbols: Symbols): string;
  /** What goes under the name, one list of tokens for each row. */
  body(item: Item, symbols: Symbols): Token[][];
}

const MAX_KEYS = 3;
/** The end of a long key says more than its prefix. */
const MAX_KEY = 24;
const QUEUE_CELLS = 8;

function shortKey(key: string, ellipsis: string): string {
  return key.length > MAX_KEY
    ? ellipsis + key.slice(ellipsis.length - MAX_KEY)
    : key;
}

function routeText({
  destination,
  target,
}: SubnetResource['routes'][number]): string {
  return `${destination} to ${target}`;
}

/** A new kind of resource does not compile until it has a view here. */
const VIEWS: {
  [Kind in Resource['kind']]: ResourceView<Extract<Resource, {kind: Kind}>>;
} = {
  role: {
    icon: 'role',
    color: 'name',
    frame: 'plain',
    summary: () => '',
    body: () => [],
  },
  bucket: {
    icon: 'bucket',
    color: 'right',
    frame: 'bucket',
    summary: ({keys}, {ellipsis}) =>
      keys.length > MAX_KEYS
        ? `${keys.length} objects`
        : keys.map(key => shortKey(key, ellipsis)).join(', ') || 'empty',
    body: ({keys}, {icons, ellipsis}) => {
      const rows: Token[][] = keys.slice(0, MAX_KEYS).map(key => [
        {text: `${icons.file} `, role: 'right'},
        {
          text: shortKey(key, ellipsis),
          role: 'muted',
        },
      ]);
      const more = keys.length - MAX_KEYS;
      if (more > 0) rows.push([{text: `+${more} more`, role: 'muted'}]);
      return rows.length ? rows : [[{text: 'empty', role: 'muted'}]];
    },
  },
  // One cell for each message.
  queue: {
    icon: 'queue',
    color: 'info',
    frame: 'queue',
    summary: ({waiting, inFlight}) =>
      `${waiting} waiting${inFlight ? `, ${inFlight} in flight` : ''}`,
    body: ({waiting, inFlight}, {message}) => {
      const full = Math.min(waiting, QUEUE_CELLS);
      const taken = Math.min(inFlight, QUEUE_CELLS - full);
      return [
        [
          {text: message.there.repeat(full), role: 'info'},
          {text: message.there.repeat(taken), role: 'value'},
          {
            text: message.none.repeat(QUEUE_CELLS - full - taken),
            role: 'muted',
          },
        ],
        [{text: `${waiting} waiting`, role: 'muted'}],
        ...(inFlight
          ? [[{text: `${inFlight} in flight`, role: 'value' as const}]]
          : []),
      ];
    },
  },
  vpc: {
    icon: 'vpc',
    color: 'info',
    frame: 'plain',
    summary: ({cidr}) => cidr,
    body: ({cidr}) => [[{text: cidr, role: 'muted'}]],
  },
  subnet: {
    icon: 'subnet',
    color: 'muted',
    frame: 'subnet',
    summary: ({cidr, zone, routes}) =>
      [cidr, zone, ...routes.map(routeText)].join(', '),
    body: ({cidr, zone, routes, paths}) => [
      [{text: `${cidr} ${zone}`, role: 'muted'}],
      ...routes.map((route): Token[] => [
        {text: routeText(route), role: 'value'},
      ]),
      ...paths.map(({to, via}): Token[] => [
        {text: `${to} via `, role: 'muted'},
        {text: via, role: via.endsWith('endpoint') ? 'right' : 'muted'},
      ]),
    ],
  },
  instance: {
    icon: 'instance',
    color: 'right',
    frame: 'plain',
    summary: ({state, securityGroups}) => [state, ...securityGroups].join(', '),
    body: ({state, securityGroups}) => [
      [{text: state, role: state === 'running' ? 'right' : 'muted'}],
      ...securityGroups.map((group): Token[] => [
        {text: `group ${group}`, role: 'muted'},
      ]),
    ],
  },
  service: {
    icon: 'service',
    color: 'info',
    frame: 'plain',
    summary: ({facts}) => facts.join(', '),
    body: ({facts}) => facts.map(fact => [{text: fact, role: 'muted'}]),
  },
};

/** Where an arrow points when nothing in the account matches. */
export const MISSING: BoxStyle = {
  icon: 'missing',
  color: 'wrong',
  frame: 'missing',
};

export const EVERYTHING: BoxStyle = {
  icon: 'everything',
  color: 'value',
  frame: 'plain',
};

interface Look {
  style: BoxStyle;
  summary: string;
  body: Token[][];
}

function look<Item>(
  view: ResourceView<Item>,
  item: Item,
  symbols: Symbols,
): Look {
  return {
    style: view,
    summary: view.summary(item, symbols),
    body: view.body(item, symbols),
  };
}

export function describe(item: Resource, symbols: Symbols): Look {
  switch (item.kind) {
    case 'role':
      return look(VIEWS.role, item, symbols);
    case 'bucket':
      return look(VIEWS.bucket, item, symbols);
    case 'queue':
      return look(VIEWS.queue, item, symbols);
    case 'vpc':
      return look(VIEWS.vpc, item, symbols);
    case 'subnet':
      return look(VIEWS.subnet, item, symbols);
    case 'instance':
      return look(VIEWS.instance, item, symbols);
    case 'service':
      return look(VIEWS.service, item, symbols);
    default:
      return item satisfies never;
  }
}
