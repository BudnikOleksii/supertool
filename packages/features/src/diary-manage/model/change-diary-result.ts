import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';

export type ChangeDiaryResult =
  | { status: 'success'; isDayOver: boolean }
  | { status: 'error'; code: AppErrorCode; message?: string };
