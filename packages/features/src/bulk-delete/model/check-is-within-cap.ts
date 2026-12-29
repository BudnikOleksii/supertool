import {
  MAX_BULK_DELETE_IDS,
  MIN_BULK_DELETE_IDS,
} from '@supertool/config/src/api-limits/transaction-bulk';

export const checkIsWithinCap = (idList: string[]): boolean =>
  idList.length >= MIN_BULK_DELETE_IDS && idList.length <= MAX_BULK_DELETE_IDS;
