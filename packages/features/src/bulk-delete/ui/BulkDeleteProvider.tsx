'use client';

import type { FC, ReactNode } from 'react';

import type { BulkDeleteTransactionsAction } from '../api/create-bulk-delete-transactions-action';
import type { BulkDeleteView } from '../model/bulk-delete-result';

import { PagedBulkDeleteArea } from './bulk-delete-area/PagedBulkDeleteArea';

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
}) => (
  <PagedBulkDeleteArea
    itemKind="transaction"
    visibleIdList={visibleIdList}
    page={view.page}
    requestDelete={(idList) => bulkDeleteAction({ idList, view })}
  >
    {children}
  </PagedBulkDeleteArea>
);
