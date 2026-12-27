import type {Path} from './path.ts';

/** What the configuration says, which is not a proof that it works. */
export interface Link {
  kind: 'allow' | 'deny' | 'flow';
  label: string;
  /** An ARN, or a pattern of ARNs, exactly as it was configured. */
  to: string;
}

interface Base {
  arn: string;
  name: string;
  links: readonly Link[];
  /** The ARN of the resource that this one is inside. */
  parent?: string;
}

export interface RoleResource extends Base {
  kind: 'role';
}

export interface BucketResource extends Base {
  kind: 'bucket';
  keys: readonly string[];
}

export interface QueueResource extends Base {
  kind: 'queue';
  waiting: number;
  inFlight: number;
}

export interface VpcResource extends Base {
  kind: 'vpc';
  cidr: string;
}

export interface SubnetResource extends Base {
  kind: 'subnet';
  cidr: string;
  zone: string;
  /** Without the local one, which every route table has. */
  routes: ReadonlyArray<{destination: string; target: string}>;
  /** Where its traffic goes with the endpoints counted in. */
  paths: readonly Path[];
}

export interface InstanceResource extends Base {
  kind: 'instance';
  state: string;
  securityGroups: readonly string[];
}

/** Something that exists in the account. */
export type Resource =
  | RoleResource
  | BucketResource
  | QueueResource
  | VpcResource
  | SubnetResource
  | InstanceResource;

/** `arn:aws:s3:::reports/*` is `reports/*`. */
export function shortArn(arn: string): string {
  return arn.startsWith('arn:') ? arn.split(':').slice(5).join(':') : arn;
}
