import type {Block} from './content.ts';

/** The order of the study. */
export const BLOCKS: readonly Block[] = [
  {
    title: 'Access and accounts',
    topics: [
      'private-paths',
      'cross-account-access',
      'organizations-guardrails',
      'federated-identities',
    ],
    lab: 'join-access',
  },
  {
    title: 'Data',
    topics: [
      's3-classes-lifecycle',
      'block-file-object',
      'relational-databases',
      'key-value-and-cache',
      'recover-from-disaster',
    ],
    lab: 'join-data',
  },
  {
    title: 'Applications',
    topics: [
      'decouple-with-messages',
      'functions-and-containers',
      'scale-and-purchase-servers',
      'load-balancers-and-dns',
      'close-to-the-customer',
    ],
    lab: 'join-application',
  },
  {
    title: 'Security, networks and cost',
    topics: [
      'filter-the-traffic',
      'detect-and-audit',
      'keys-and-secrets',
      'connect-networks',
      'streams-and-data-lake',
      'watch-the-bill',
      'move-to-aws',
    ],
    lab: 'join-operations',
  },
];
