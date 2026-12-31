import type {
  TransactionImportRefusalReason,
  TransactionImportRowErrorReason,
} from '@supertool/config/src/api-limits/transaction-import';
import type {
  TransactionImportPreviewResponseDto,
  TransactionImportResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import type { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import type { ImportFileCheckErrorKey } from './check-import-file';

export type ImportErrorKey =
  | ErrorCode
  | typeof UNKNOWN_ERROR_CODE
  | ImportFileCheckErrorKey
  | TransactionImportRefusalReason;

interface KnownImportRowError {
  rowNumber: number;
  reason: TransactionImportRowErrorReason;
  message: string;
}

interface UnknownImportRowError {
  reason?: undefined;
  message: string;
}

export type ImportRowError = KnownImportRowError | UnknownImportRowError;

export interface ImportActionError {
  status: 'error';
  code: ImportErrorKey;
  rowErrorList?: ImportRowError[] | undefined;
  rowErrorCount?: number | undefined;
  missingColumnList?: string[] | undefined;
}

export type PreviewTransactionImportState =
  | { status: 'success'; preview: TransactionImportPreviewResponseDto }
  | ImportActionError;

export type ExecuteTransactionImportState =
  | { status: 'success'; report: TransactionImportResponseDto }
  | ImportActionError;
