import type { ErrorCode } from './error-codes';

export const UNKNOWN_ERROR_CODE = 'UNKNOWN';

export type AppErrorCode = ErrorCode | typeof UNKNOWN_ERROR_CODE;

export interface AppErrorParams {
  code: AppErrorCode;
  message: string;
  statusCode?: number | undefined;
  details?: unknown;
  cause?: unknown;
}

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly statusCode: number | undefined;
  readonly details: unknown;

  constructor({ code, message, statusCode, details, cause }: AppErrorParams) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}
