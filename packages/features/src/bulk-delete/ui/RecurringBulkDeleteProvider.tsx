'use client';

import type { FC, ReactNode } from 'react';

import { useLocale } from 'next-intl';

import type { RecurringTransactionStatus } from '@supertool/core/src/api-contract/types.gen';

import type { BulkDeleteRecurringTransactionsAction } from '../api/create-bulk-delete-recurring-transactions-action';

import { PagedBulkDeleteArea } from './bulk-delete-area/PagedBulkDeleteArea';

interface Props {
  bulkDeleteAction: BulkDeleteRecurringTransactionsAction;
  visibleIdList: string[];
  status: RecurringTransactionStatus | undefined;
  page: number;
  children: ReactNode;
}

export const RecurringBulkDeleteProvider: FC<Props> = ({
  bulkDeleteAction,
  visibleIdList,
  status,
  page,
  children,
}) => {
  const locale = useLocale();

  return (
    <PagedBulkDeleteArea
      itemKind="recurringTransaction"
      visibleIdList={visibleIdList}
      page={page}
      requestDelete={(idList) => bulkDeleteAction({ idList, view: { status, page, locale } })}
    >
      {children}
    </PagedBulkDeleteArea>
  );
};
