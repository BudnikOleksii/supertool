import type {
  BulkDeleteFailureDto,
  RecurringTransactionStatus,
} from '@supertool/core/src/api-contract/types.gen';
import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';

export type BulkDeleteView = { kind: 'byDate' } | { kind: 'byCategory'; categoryId: string };

export interface RecurringBulkDeleteView {
  status?: RecurringTransactionStatus | undefined;
  page: number;
  locale: string;
}

interface BulkDeleteSuccess {
  status: 'success';
  deletedCount: number;
  failedList: BulkDeleteFailureDto[];
}

interface BulkDeleteFailure {
  status: 'error';
  code: AppErrorCode;
  message?: string;
}

export type BulkDeleteResult = BulkDeleteSuccess | BulkDeleteFailure;

export type RecurringBulkDeleteResult = (BulkDeleteSuccess & { page: number }) | BulkDeleteFailure;
