import type { BulkDeleteFailureDto } from '@supertool/core/src/api-contract/types.gen';
import type { AppErrorCode } from '@supertool/core/src/app-error/app-error';

export type BulkDeleteView = { kind: 'byDate' } | { kind: 'byCategory'; categoryId: string };

export type BulkDeleteResult =
  | { status: 'success'; deletedCount: number; failedList: BulkDeleteFailureDto[] }
  | { status: 'error'; code: AppErrorCode; message?: string };
