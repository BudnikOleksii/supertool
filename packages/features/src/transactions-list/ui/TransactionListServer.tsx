import type { FC } from 'react';

import { DEFAULT_PAGE_SIZE } from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { getListDateRange } from '@supertool/entities/src/period/model/list-period';
import { fetchTransactions } from '@supertool/entities/src/transaction/api/fetch-transactions';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import type { TransactionsSearchParams } from '../model/parse-transactions-search-params';
import type { RenderRowActions, RenderSelect, RenderSelectionArea } from './transaction-list-slots';

import { buildListQuery } from '../model/build-list-query';
import { TransactionEmptyState } from './transaction-list-server/TransactionEmptyState';
import { TransactionError } from './transaction-list-server/TransactionError';
import { TransactionList } from './transaction-list-server/TransactionList';
import { TransactionPagination } from './TransactionPagination';

const EMPTY_COUNT = 0;

interface RedirectWhenPageOutOfRangeParams {
  params: TransactionsSearchParams;
  total: number;
  locale: string;
}

const redirectWhenPageOutOfRange = ({
  params,
  total,
  locale,
}: RedirectWhenPageOutOfRangeParams): void => {
  const lastPage = Math.ceil(total / DEFAULT_PAGE_SIZE);

  if (params.page <= lastPage) {
    return;
  }

  redirect({
    href: { pathname: ROUTES.transactions, query: buildListQuery({ ...params, page: lastPage }) },
    locale,
  });
};

interface Props {
  transactionsApi: TransactionsApi;
  params: TransactionsSearchParams;
  locale: string;
  renderSelectionArea: RenderSelectionArea;
  renderSelect: RenderSelect;
  renderRowActions: RenderRowActions;
}

export const TransactionListServer: FC<Props> = async ({
  transactionsApi,
  params,
  locale,
  renderSelectionArea,
  renderSelect,
  renderRowActions,
}) => {
  const { period, isAllMonths, ...query } = params;
  const result = await fetchTransactions(
    transactionsApi,
    { ...getListDateRange({ period, isAllMonths }), ...query, limit: DEFAULT_PAGE_SIZE },
    locale,
  );

  if (result.status === 'error') {
    return <TransactionError isAllMonths={isAllMonths} />;
  }

  const { data: transactionList, meta } = result.transactions;

  if (meta.total === EMPTY_COUNT) {
    return <TransactionEmptyState params={params} />;
  }

  redirectWhenPageOutOfRange({ params, total: meta.total, locale });

  return renderSelectionArea({
    visibleIdList: transactionList.map((transaction) => transaction.id),
    children: (
      <>
        <TransactionList
          transactionList={transactionList}
          locale={locale}
          sortBy={params.sortBy}
          isAllMonths={isAllMonths}
          renderSelect={renderSelect}
          renderRowActions={renderRowActions}
        />
        <TransactionPagination page={meta.page} limit={meta.limit} total={meta.total} />
      </>
    ),
  });
};
