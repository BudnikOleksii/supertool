import type { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { ErrorCode } from '@supertool/core/src/app-error/error-codes';

export type ExportErrorCode = ErrorCode | typeof UNKNOWN_ERROR_CODE;

export type ExportResult =
  | {
      status: 'success';
      content: string;
      fileName: string;
      mimeType: string;
      isTruncated: boolean;
    }
  | { status: 'error'; code: ExportErrorCode };
