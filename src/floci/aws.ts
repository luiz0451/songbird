import {devNull} from 'node:os';
import {IAMClient} from '@aws-sdk/client-iam';
import {S3Client} from '@aws-sdk/client-s3';
import {EC2Client} from '@aws-sdk/client-ec2';
import {SQSClient} from '@aws-sdk/client-sqs';
import {AssumeRoleCommand, STSClient} from '@aws-sdk/client-sts';

const FLOCI_URL = 'http://127.0.0.1:4566';
const REGION = 'us-east-1';
const SECRET = 'test';

/** Accounts that start with 0 belong to the person. Tests use others. */
export function labAccountId(index: number): string {
  return String(index + 1).padStart(12, '0');
}

export interface Aws {
  accountId: string;
  iam: IAMClient;
  s3: S3Client;
  sqs: SQSClient;
  ec2: EC2Client;
  /** Clients with the permissions of the role, not of the administrator. */
  as(roleName: string): Promise<Pick<Aws, 's3' | 'sqs'>>;
}

/**
 * Clients of the emulator. The endpoint and the credentials are always given,
 * so the SDK never falls back to the real account of this machine.
 */
export function createAws(accountId: string): Aws {
  const config = {
    endpoint: FLOCI_URL,
    region: REGION,
    // Floci reads a 12-digit access key as the account id.
    credentials: {accessKeyId: accountId, secretAccessKey: SECRET},
  };
  const sts = new STSClient(config);

  return {
    accountId,
    iam: new IAMClient(config),
    s3: new S3Client({...config, forcePathStyle: true}),
    sqs: new SQSClient(config),
    ec2: new EC2Client(config),
    async as(roleName) {
      const {Credentials: session} = await sts.send(
        new AssumeRoleCommand({
          RoleArn: `arn:aws:iam::${accountId}:role/${roleName}`,
          RoleSessionName: 'songbird',
        }),
      );
      if (!session?.AccessKeyId || !session.SecretAccessKey) {
        throw new Error(`No credentials for the role ${roleName}`);
      }
      const roleConfig = {
        ...config,
        credentials: {
          accessKeyId: session.AccessKeyId,
          secretAccessKey: session.SecretAccessKey,
          ...(session.SessionToken && {sessionToken: session.SessionToken}),
        },
      };
      return {
        s3: new S3Client({...roleConfig, forcePathStyle: true}),
        sqs: new SQSClient(roleConfig),
      };
    },
  };
}

/** Nothing listens here, so whatever tries to leave the machine fails. */
const NOWHERE = 'http://127.0.0.1:9';

/**
 * Environment for commands where the AWS CLI talks to the emulator. The
 * endpoint is not enough: version 1 of the CLI ignores it for SQS and calls the
 * real AWS. So the way out is closed, and the real credentials are hidden.
 */
export function localAwsEnv(
  {accountId}: Pick<Aws, 'accountId'>,
  machine: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv {
  return {
    ...Object.fromEntries(
      Object.entries(machine).filter(([name]) => !/^AWS_|_PROXY$/i.test(name)),
    ),
    AWS_ENDPOINT_URL: FLOCI_URL,
    AWS_DEFAULT_REGION: REGION,
    AWS_ACCESS_KEY_ID: accountId,
    AWS_SECRET_ACCESS_KEY: SECRET,
    // Keeps the output of the CLI in the terminal instead of in `less`.
    AWS_PAGER: '',
    AWS_CONFIG_FILE: devNull,
    AWS_SHARED_CREDENTIALS_FILE: devNull,
    HTTPS_PROXY: NOWHERE,
    HTTP_PROXY: NOWHERE,
    NO_PROXY: '127.0.0.1,localhost',
  };
}
