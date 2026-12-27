import {DDB_1} from './ddb_1.ts';
import {IAM_1} from './iam_1.ts';
import {IAM_2} from './iam_2.ts';
import {IAM_3} from './iam_3.ts';
import type {Lab} from './lab.ts';
import {ORG_1} from './org_1.ts';
import {RDS_1} from './rds_1.ts';
import {S3_1} from './s3_1.ts';
import {SHOP_1} from './shop_1.ts';
import {SHOP_2} from './shop_2.ts';
import {STORAGE_1} from './storage_1.ts';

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
];
