'use client';

import type { FC, ReactNode } from 'react';

import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import type { RecurringTransactionStatus } from '@supertool/core/src/api-contract/types.gen';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { usePathname, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';

import type { BulkDeleteRecurringTransactionsAction } from '../api/create-bulk-delete-recurring-transactions-action';
import type { BulkDeleteResult, RecurringBulkDeleteResult } from '../model/bulk-delete-result';

import { BulkDeleteArea } from './bulk-delete-area/BulkDeleteArea';
import { useBarMessage } from './bulk-delete-area/use-bar-message';
import { useRecurringBulkDeleteNoticeContext } from './notice-context/recurring-bulk-delete-notice-context';

const buildUnknownError = (): RecurringBulkDeleteResult => ({
  status: 'error',
  code: UNKNOWN_ERROR_CODE,
});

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
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { barMessage, notifyOverCap, clearBarMessage } = useBarMessage();
  const { onPartialFailure, onClearNotice } = useRecurringBulkDeleteNoticeContext();

  const openPage = (nextPage: number): void => {
    const next = new URLSearchParams(searchParams.toString());

    if (nextPage > FIRST_PAGE) {
      next.set(PAGE_SEARCH_PARAM, String(nextPage));
    } else {
      next.delete(PAGE_SEARCH_PARAM);
    }

    router.replace({ pathname, query: Object.fromEntries(next) });
    router.refresh();
  };

  const requestDelete = async (idList: string[]): Promise<BulkDeleteResult> => {
    const result = await bulkDeleteAction({
      idList,
      view: { status, page, locale },
    }).catch(buildUnknownError);

    if (result.status === 'success' && result.page !== page) {
      openPage(result.page);
    }

    return result;
  };

  const handleClearMessage = useCallback(() => {
    clearBarMessage();
    onClearNotice();
  }, [clearBarMessage, onClearNotice]);

  return (
    <BulkDeleteArea
      itemKind="recurringTransaction"
      visibleIdList={visibleIdList}
      requestDelete={requestDelete}
      message={barMessage}
      onOverCap={notifyOverCap}
      onPartialFailure={onPartialFailure}
      onClearMessage={handleClearMessage}
      onStaleRows={() => {
        router.refresh();
      }}
    >
      {children}
    </BulkDeleteArea>
  );
};
