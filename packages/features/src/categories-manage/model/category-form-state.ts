import type { CategoryMonthlyLimitRefusalReason } from '@supertool/config/src/api-limits/category';
import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';

export type CategoryFormState =
  | { status: 'idle' }
  | { status: 'success' }
  | { status: 'error'; code: AppErrorCode | CategoryMonthlyLimitRefusalReason; message?: string };
