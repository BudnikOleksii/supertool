import type { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { ErrorCode } from '@supertool/core/src/app-error/error-codes';

export type ExportErrorKey = ErrorCode | typeof UNKNOWN_ERROR_CODE;

export type ExportTransactionsState =
  | { status: 'success'; content: string; fileName: string; mimeType: string }
  | { status: 'error'; code: ExportErrorKey };
