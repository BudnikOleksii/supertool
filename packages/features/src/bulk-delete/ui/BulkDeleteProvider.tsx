'use client';

import type { FC, ReactNode } from 'react';

import { useTranslations } from 'next-intl';
import { useCallback, useMemo } from 'react';

import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';

import type { BulkDeleteTransactionsAction } from '../api/create-bulk-delete-transactions-action';
import type { BulkDeleteView } from '../model/bulk-delete-result';

import { BulkDeleteActionBar } from './bulk-delete-provider/BulkDeleteActionBar';
import { BulkDeleteConfirmDialog } from './bulk-delete-provider/BulkDeleteConfirmDialog';
import { useBarMessage } from './bulk-delete-provider/use-bar-message';
import { useBulkDelete } from './bulk-delete-provider/use-bulk-delete';
import { useTransactionSelection } from './bulk-delete-provider/use-transaction-selection';
import { BulkDeleteContext } from './selection-context/bulk-delete-context';

const EMPTY_SELECTION = 0;

interface Props {
  bulkDeleteAction: BulkDeleteTransactionsAction;
  visibleIdList: string[];
  view: BulkDeleteView;
  children: ReactNode;
}

export const BulkDeleteProvider: FC<Props> = ({
  bulkDeleteAction,
  visibleIdList,
  view,
  children,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.bulkDelete);
  const router = useRouter();
  const { barMessage, notifyOverCap, notifyPartialFailure, clearBarMessage } = useBarMessage();

  const selection = useTransactionSelection({ visibleIdList, onOverCap: notifyOverCap });

  const { dialogIdList, isPending, dialogMessage, handleOpen, handleClose, handleConfirm } =
    useBulkDelete({
      bulkDeleteAction,
      view,
      selectedIdSet: selection.selectedIdSet,
      onClearSelection: selection.handleClearSelection,
      onPartialFailure: notifyPartialFailure,
      onBeforeOpen: clearBarMessage,
      onStaleRows: router.refresh,
    });

  const handleClear = useCallback(() => {
    clearBarMessage();
    selection.handleClearSelection();
  }, [clearBarMessage, selection]);

  const contextValue = useMemo(
    () => ({
      selectedIdSet: selection.selectedIdSet,
      isSubmitting: isPending,
      onToggleSelection: selection.handleToggleSelection,
    }),
    [selection.selectedIdSet, isPending, selection.handleToggleSelection],
  );

  const selectedCount = selection.selectedIdSet.size;
  const selectAllLabel = selection.areAllVisibleSelected
    ? translate('deselectAllVisible')
    : translate('selectAllVisible');

  return (
    <BulkDeleteContext value={contextValue}>
      {children}

      {barMessage !== null && (
        <Alert variant="default">
          <AlertDescription>
            {barMessage.kind === 'partial'
              ? translate('partial', {
                  deleted: barMessage.deletedCount,
                  failed: barMessage.failedCount,
                })
              : translate('overCap', { cap: MAX_BULK_DELETE_IDS })}
          </AlertDescription>
        </Alert>
      )}

      {selectedCount > EMPTY_SELECTION && (
        <BulkDeleteActionBar
          selectedCountLabel={translate('selectedCount', { count: selectedCount })}
          selectAllLabel={selectAllLabel}
          clearLabel={translate('clearSelection')}
          deleteLabel={translate('deleteSelected')}
          areAllVisibleSelected={selection.areAllVisibleSelected}
          isSubmitting={isPending}
          onSelectAllVisible={selection.handleSelectAllVisible}
          onClear={handleClear}
          onDelete={handleOpen}
        />
      )}

      <BulkDeleteConfirmDialog
        open={dialogIdList !== null}
        count={dialogIdList?.length ?? EMPTY_SELECTION}
        isPending={isPending}
        message={dialogMessage}
        onOpenChange={(open) => {
          if (!open) {
            handleClose();
          }
        }}
        onConfirm={handleConfirm}
      />
    </BulkDeleteContext>
  );
};
