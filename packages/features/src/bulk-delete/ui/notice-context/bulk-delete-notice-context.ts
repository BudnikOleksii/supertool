import { createStrictContext } from '@supertool/lib/src/strict-context/create-strict-context';

interface BulkDeleteNoticeContextValue {
  onPartialFailure: (deletedCount: number, failedCount: number) => void;
  onClearNotice: () => void;
}

export const [BulkDeleteNoticeContext, useBulkDeleteNoticeContext] =
  createStrictContext<BulkDeleteNoticeContextValue>('BulkDeleteNoticeContext');
