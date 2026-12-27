import {CDN_1} from './cdn_1.ts';
import {COST_1} from './cost_1.ts';
import {DDB_1} from './ddb_1.ts';
import {DETECT_1} from './detect_1.ts';
import {DMS_1} from './dms_1.ts';
import {DNS_1} from './dns_1.ts';
import {DR_1} from './dr_1.ts';
import {IAM_1} from './iam_1.ts';
import {IAM_2} from './iam_2.ts';
import {IAM_3} from './iam_3.ts';
import {JOIN_ACCESS} from './join_access.ts';
import {JOIN_APPLICATION} from './join_application.ts';
import {JOIN_DATA} from './join_data.ts';
import {JOIN_OPERATIONS} from './join_operations.ts';
import {KMS_1} from './kms_1.ts';
import type {Lab} from './lab.ts';
import {LAMBDA_1} from './lambda_1.ts';
import {MSG_1} from './msg_1.ts';
import {NET_1} from './net_1.ts';
import {NET_2} from './net_2.ts';
import {ORG_1} from './org_1.ts';
import {RDS_1} from './rds_1.ts';
import {S3_1} from './s3_1.ts';
import {SCALING_1} from './scaling_1.ts';
import {SHOP_1} from './shop_1.ts';
import {SHOP_2} from './shop_2.ts';
import {STORAGE_1} from './storage_1.ts';
import {STREAM_1} from './stream_1.ts';

/**
 * In the order to do them. A new lab goes at the end, because the place of a
 * lab gives it its account.
 */
export const LABS: readonly Lab[] = [
  SHOP_1,
  IAM_1,
  SHOP_2,
  IAM_2,
  ORG_1,
  IAM_3,
  S3_1,
  STORAGE_1,
  RDS_1,
  DDB_1,
  DR_1,
  MSG_1,
  LAMBDA_1,
  SCALING_1,
  DNS_1,
  CDN_1,
  NET_1,
  DETECT_1,
  KMS_1,
  NET_2,
  STREAM_1,
  COST_1,
  DMS_1,
  JOIN_ACCESS,
  JOIN_DATA,
  JOIN_APPLICATION,
  JOIN_OPERATIONS,
];
