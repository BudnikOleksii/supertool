import type { CategoryDeleteRefusalReason } from '@supertool/config/src/api-limits/category';
import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';

export type DeleteCategoryState =
  | { status: 'idle' }
  | { status: 'success' }
  | { status: 'error'; code: AppErrorCode | CategoryDeleteRefusalReason; message?: string };
