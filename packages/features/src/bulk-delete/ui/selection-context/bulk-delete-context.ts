import { createStrictContext } from '@supertool/lib/src/strict-context/create-strict-context';

interface BulkDeleteContextValue {
  selectedIdSet: ReadonlySet<string>;
  isSubmitting: boolean;
  onToggleSelection: (id: string) => void;
}

export const [BulkDeleteContext, useBulkDeleteContext] =
  createStrictContext<BulkDeleteContextValue>('BulkDeleteContext');
