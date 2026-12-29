'use client';

import type { FC, ReactNode } from 'react';

import { useTranslations } from 'next-intl';
import { useCallback, useMemo } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';

import type { BulkDeleteResult } from '../../model/bulk-delete-result';
import type { BarMessage } from './use-bar-message';
import type { BulkDeleteItemKind } from './use-item-translations';

import { BulkDeleteContext } from '../selection-context/bulk-delete-context';
import { BulkDeleteActionBar } from './BulkDeleteActionBar';
import { BulkDeleteConfirmDialog } from './BulkDeleteConfirmDialog';
import { BulkDeleteMessage } from './BulkDeleteMessage';
import { useBulkDelete } from './use-bulk-delete';
import { useItemTranslations } from './use-item-translations';
import { useTransactionSelection } from './use-transaction-selection';

const EMPTY_SELECTION = 0;

interface Props {
  itemKind: BulkDeleteItemKind;
  visibleIdList: string[];
  requestDelete: (idList: string[]) => Promise<BulkDeleteResult>;
  message: BarMessage | null;
  onOverCap: () => void;
  onPartialFailure: (deletedCount: number, failedCount: number) => void;
  onClearMessage: () => void;
  onStaleRows: () => void;
  onShownPage: (page: number) => void;
  children: ReactNode;
}

export const BulkDeleteArea: FC<Props> = ({
  itemKind,
  visibleIdList,
  requestDelete,
  message,
  onOverCap,
  onPartialFailure,
  onClearMessage,
  onStaleRows,
  onShownPage,
  children,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.bulkDelete);
  const translateItem = useItemTranslations(itemKind);
  const selectRowLabel = translateItem('selectRow');

  const selection = useTransactionSelection({ visibleIdList, onOverCap });

  const { dialogIdList, isPending, dialogMessage, handleOpen, handleClose, handleConfirm } =
    useBulkDelete({
      requestDelete,
      selectedIdSet: selection.selectedIdSet,
      onClearSelection: selection.handleClearSelection,
      onPartialFailure,
      onBeforeOpen: onClearMessage,
      onStaleRows,
      onShownPage,
    });

  const handleClear = useCallback(() => {
    onClearMessage();
    selection.handleClearSelection();
  }, [onClearMessage, selection]);

  const contextValue = useMemo(
    () => ({
      selectedIdSet: selection.selectedIdSet,
      isSubmitting: isPending,
      selectRowLabel,
      onToggleSelection: selection.handleToggleSelection,
    }),
    [selection.selectedIdSet, isPending, selectRowLabel, selection.handleToggleSelection],
  );

  const selectedCount = selection.selectedIdSet.size;

  return (
    <BulkDeleteContext value={contextValue}>
      {children}

      {message !== null && <BulkDeleteMessage itemKind={itemKind} message={message} />}

      {selectedCount > EMPTY_SELECTION && (
        <BulkDeleteActionBar
          selectedCountLabel={translate('selectedCount', { count: selectedCount })}
          selectAllLabel={translate(
            selection.areAllVisibleSelected ? 'deselectAllVisible' : 'selectAllVisible',
          )}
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
        itemKind={itemKind}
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
