'use client';

import type { FC, ReactNode } from 'react';

import { useCallback } from 'react';

import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';

import type { BulkDeleteTransactionsAction } from '../api/create-bulk-delete-transactions-action';
import type { BulkDeleteView } from '../model/bulk-delete-result';

import { BulkDeleteArea } from './bulk-delete-area/BulkDeleteArea';
import { useBarMessage } from './bulk-delete-area/use-bar-message';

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
  const { refresh: handleStaleRows } = useRouter();
  const { barMessage, notifyOverCap, notifyPartialFailure, clearBarMessage } = useBarMessage();

  const requestDelete = useCallback(
    (idList: string[]) => bulkDeleteAction({ idList, view }),
    [bulkDeleteAction, view],
  );

  return (
    <BulkDeleteArea
      itemKind="transaction"
      visibleIdList={visibleIdList}
      requestDelete={requestDelete}
      message={barMessage}
      onOverCap={notifyOverCap}
      onPartialFailure={notifyPartialFailure}
      onClearMessage={clearBarMessage}
      onStaleRows={handleStaleRows}
    >
      {children}
    </BulkDeleteArea>
  );
};
