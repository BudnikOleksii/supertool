import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const TRANSACTION_IMPORT_MAX_ROWS = 3000;

const BYTES_PER_KIBIBYTE = 1024;
const KIBIBYTES_PER_MEBIBYTE = 1024;

const TRANSACTION_IMPORT_MAX_FILE_SIZE_MEBIBYTES = 5;

export const TRANSACTION_IMPORT_MAX_FILE_SIZE_BYTES =
  TRANSACTION_IMPORT_MAX_FILE_SIZE_MEBIBYTES * KIBIBYTES_PER_MEBIBYTE * BYTES_PER_KIBIBYTE;

export const TRANSACTION_IMPORT_REFUSAL_REASON = {
  noTransactions: 'NO_TRANSACTIONS',
  invalidJson: 'INVALID_JSON',
  notAList: 'NOT_A_LIST',
  invalidCsv: 'INVALID_CSV',
  missingColumns: 'MISSING_COLUMNS',
  tooManyRows: 'TOO_MANY_ROWS',
} as const;

export type TransactionImportRefusalReason = ObjectValuesUnion<
  typeof TRANSACTION_IMPORT_REFUSAL_REASON
>;

export const TRANSACTION_IMPORT_ROW_ERROR_REASON = {
  invalidDate: 'INVALID_DATE',
  invalidCategory: 'INVALID_CATEGORY',
  invalidType: 'INVALID_TYPE',
  invalidAmount: 'INVALID_AMOUNT',
  invalidCurrency: 'INVALID_CURRENCY',
  invalidSubcategory: 'INVALID_SUBCATEGORY',
  notAnObject: 'NOT_AN_OBJECT',
} as const;

export type TransactionImportRowErrorReason = ObjectValuesUnion<
  typeof TRANSACTION_IMPORT_ROW_ERROR_REASON
>;
