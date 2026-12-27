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

/** Something that exists in the account. */
export type Resource = RoleResource | BucketResource | QueueResource;

/** `arn:aws:s3:::reports/*` is `reports/*`. */
export function shortArn(arn: string): string {
  return arn.startsWith('arn:') ? arn.split(':').slice(5).join(':') : arn;
}
