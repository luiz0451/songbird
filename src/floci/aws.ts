import {devNull} from 'node:os';
import {BudgetsClient} from '@aws-sdk/client-budgets';
import {CloudFormationClient} from '@aws-sdk/client-cloudformation';
import {CloudFrontClient} from '@aws-sdk/client-cloudfront';
import {DatabaseMigrationServiceClient} from '@aws-sdk/client-database-migration-service';
import {DynamoDBClient} from '@aws-sdk/client-dynamodb';
import {EC2Client} from '@aws-sdk/client-ec2';
import {EFSClient} from '@aws-sdk/client-efs';
import {EventBridgeClient} from '@aws-sdk/client-eventbridge';
import {IAMClient} from '@aws-sdk/client-iam';
import {KinesisClient} from '@aws-sdk/client-kinesis';
import {KMSClient} from '@aws-sdk/client-kms';
import {LambdaClient} from '@aws-sdk/client-lambda';
import {OrganizationsClient} from '@aws-sdk/client-organizations';
import {RDSClient} from '@aws-sdk/client-rds';
import {Route53Client} from '@aws-sdk/client-route-53';
import {AutoScalingClient} from '@aws-sdk/client-auto-scaling';
import {SNSClient} from '@aws-sdk/client-sns';
import {S3Client} from '@aws-sdk/client-s3';
import {SQSClient} from '@aws-sdk/client-sqs';
import {AssumeRoleCommand, STSClient} from '@aws-sdk/client-sts';

const FLOCI_URL = 'http://127.0.0.1:4566';
const REGION = 'us-east-1';
const SECRET = 'test';

/** Accounts that start with 0 belong to the person. Tests use others. */
export function labAccountId(index: number): string {
  return String(index + 1).padStart(12, '0');
}

/** Clients with the permissions of a role, not of the administrator. */
export interface RoleSession {
  s3: S3Client;
  sqs: SQSClient;
  /** From one role to the next, in this account or in another one. */
  assume(roleArn: string, externalId?: string): Promise<RoleSession>;
}

export interface Aws extends RoleSession {
  accountId: string;
  budgets: BudgetsClient;
  cloudformation: CloudFormationClient;
  cloudfront: CloudFrontClient;
  dms: DatabaseMigrationServiceClient;
  dynamodb: DynamoDBClient;
  ec2: EC2Client;
  efs: EFSClient;
  events: EventBridgeClient;
  iam: IAMClient;
  kinesis: KinesisClient;
  kms: KMSClient;
  lambda: LambdaClient;
  organizations: OrganizationsClient;
  rds: RDSClient;
  route53: Route53Client;
  scaling: AutoScalingClient;
  sns: SNSClient;
  /** Assumes a role of this account. */
  as(roleName: string): Promise<RoleSession>;
}

type Credentials = Readonly<
  Record<'accessKeyId' | 'secretAccessKey', string> & {sessionToken?: string}
>;

function configOf(credentials: Credentials) {
  return {endpoint: FLOCI_URL, region: REGION, credentials};
}

function sessionOf(credentials: Credentials): RoleSession {
  const config = configOf(credentials);
  const sts = new STSClient(config);
  return {
    s3: new S3Client({
      ...config,
      forcePathStyle: true,
      // For a bucket of another Region.
      followRegionRedirects: true,
    }),
    sqs: new SQSClient(config),
    async assume(RoleArn, ExternalId) {
      const {Credentials: given} = await sts.send(
        new AssumeRoleCommand({
          RoleArn,
          ExternalId,
          RoleSessionName: 'songbird',
        }),
      );
      if (!given?.AccessKeyId || !given.SecretAccessKey) {
        throw new Error(`No credentials for the role ${RoleArn}`);
      }
      return sessionOf({
        accessKeyId: given.AccessKeyId,
        secretAccessKey: given.SecretAccessKey,
        ...(given.SessionToken && {sessionToken: given.SessionToken}),
      });
    },
  };
}

/**
 * Clients of the emulator. The endpoint and the credentials are always given,
 * so the SDK never falls back to the real account of this machine.
 */
export function createAws(accountId: string): Aws {
  // Floci reads a 12-digit access key as the account id.
  const credentials = {accessKeyId: accountId, secretAccessKey: SECRET};
  const config = configOf(credentials);
  const administrator = sessionOf(credentials);
  return {
    ...administrator,
    accountId,
    budgets: new BudgetsClient(config),
    cloudformation: new CloudFormationClient(config),
    cloudfront: new CloudFrontClient(config),
    dms: new DatabaseMigrationServiceClient(config),
    dynamodb: new DynamoDBClient(config),
    ec2: new EC2Client(config),
    efs: new EFSClient(config),
    events: new EventBridgeClient(config),
    iam: new IAMClient(config),
    kinesis: new KinesisClient(config),
    kms: new KMSClient(config),
    lambda: new LambdaClient(config),
    organizations: new OrganizationsClient(config),
    rds: new RDSClient(config),
    route53: new Route53Client(config),
    scaling: new AutoScalingClient(config),
    sns: new SNSClient(config),
    as: roleName =>
      administrator.assume(`arn:aws:iam::${accountId}:role/${roleName}`),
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
