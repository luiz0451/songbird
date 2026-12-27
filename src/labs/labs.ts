import {IAM_1} from './iam_1.ts';
import {IAM_2} from './iam_2.ts';
import type {Lab} from './lab.ts';
import {SHOP_1} from './shop_1.ts';
import {SHOP_2} from './shop_2.ts';

/** In the order to do them. A new lab is one more line here. */
export const LABS: readonly Lab[] = [SHOP_1, IAM_1, SHOP_2, IAM_2];
