import type { RecurringTransactionRefusalReason } from '@supertool/config/src/api-limits/recurring-transaction';
import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';

export type RecurringTransactionFormState =
  | { status: 'idle' }
  | { status: 'success' }
  | { status: 'error'; code: AppErrorCode | RecurringTransactionRefusalReason; message?: string };
