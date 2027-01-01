import type {
  BulkDeleteFailureDto,
  RecurringTransactionStatus,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';
import type { ListPeriod } from '@supertool/entities/src/period/model/list-period';

interface ListPlace {
  page: number;
  locale: string;
}

interface ByDateView extends ListPlace, ListPeriod {
  kind: 'byDate';
  type?: TransactionType | undefined;
  categoryId?: string | undefined;
  search?: string | undefined;
}

interface ByCategoryView extends ListPlace {
  kind: 'byCategory';
  period: string;
  categoryId: string;
}

export type BulkDeleteView = ByDateView | ByCategoryView;

export interface RecurringBulkDeleteView extends ListPlace {
  status?: RecurringTransactionStatus | undefined;
}

interface BulkDeleteSuccess {
  status: 'success';
  deletedCount: number;
  failedList: BulkDeleteFailureDto[];
  page: number;
}

interface BulkDeleteFailure {
  status: 'error';
  code: AppErrorCode;
  message?: string;
}

export type BulkDeleteResult = BulkDeleteSuccess | BulkDeleteFailure;
