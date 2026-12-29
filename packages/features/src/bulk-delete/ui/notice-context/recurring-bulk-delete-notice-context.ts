import { createStrictContext } from '@supertool/lib/src/strict-context/create-strict-context';

interface RecurringBulkDeleteNoticeContextValue {
  onPartialFailure: (deletedCount: number, failedCount: number) => void;
  onClearNotice: () => void;
}

export const [RecurringBulkDeleteNoticeContext, useRecurringBulkDeleteNoticeContext] =
  createStrictContext<RecurringBulkDeleteNoticeContextValue>('RecurringBulkDeleteNoticeContext');
