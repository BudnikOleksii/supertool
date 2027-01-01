import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';

export interface SavedTransaction {
  amountText: string;
  categoryLabel: string;
  date: string;
}

export type TransactionFormState =
  | { status: 'idle' }
  | { status: 'success' }
  | { status: 'saved'; transaction: SavedTransaction }
  | { status: 'error'; code: AppErrorCode; message?: string };
