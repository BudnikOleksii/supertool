import type { TransactionImportRefusalReason } from '@supertool/config/src/api-limits/transaction-import';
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

export interface ImportActionError {
  status: 'error';
  code: ImportErrorKey;
  rowErrorList?: string[] | undefined;
  rowErrorCount?: number | undefined;
  missingColumnList?: string[] | undefined;
}

export type PreviewTransactionImportState =
  | { status: 'success'; preview: TransactionImportPreviewResponseDto }
  | ImportActionError;

export type ExecuteTransactionImportState =
  | { status: 'success'; report: TransactionImportResponseDto }
  | ImportActionError;
