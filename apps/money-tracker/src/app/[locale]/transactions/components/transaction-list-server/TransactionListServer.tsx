import type { FC, ReactElement } from 'react';

import { DEFAULT_PAGE_SIZE, FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type {
  SortOrder,
  TransactionSortBy,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { getMonthDateRange, parsePeriod } from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { fetchTransactions } from '@supertool/entities/src/transaction/api/fetch-transactions';
import type { TransactionViewParams } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { BulkDeleteProvider } from '@supertool/features/src/bulk-delete/ui/BulkDeleteProvider';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import type { RenderRowActions } from '../transaction-card/TransactionCard';

import { TransactionEmptyState } from '../transaction-empty-state/TransactionEmptyState';
import { TransactionError } from '../transaction-error/TransactionError';
import { TransactionList } from '../transaction-list/TransactionList';
import { TransactionPagination } from '../transaction-pagination/TransactionPagination';

const EMPTY_COUNT = 0;

interface RedirectWhenPageOutOfRangeParams {
  page: number;
  total: number;
  period: string;
  view: TransactionViewParams;
  locale: string;
}

const redirectWhenPageOutOfRange = ({
  page,
  total,
  period,
  view,
  locale,
}: RedirectWhenPageOutOfRangeParams): void => {
  const lastPage = Math.ceil(total / DEFAULT_PAGE_SIZE);

  if (page <= lastPage) {
    return;
  }

  redirect({
    href: {
      pathname: ROUTES.transactions,
      query: { [PERIOD_SEARCH_PARAM]: period, ...buildTransactionsRedirectQuery(lastPage, view) },
    },
    locale,
  });
};

interface EmptyStateParams {
  period: string;
  search?: string | undefined;
  hasActiveFilters: boolean;
  view: TransactionViewParams;
}

const renderEmptyTransactionState = ({
  period,
  search,
  hasActiveFilters,
  view,
}: EmptyStateParams): ReactElement => {
  if (search !== undefined) {
    return (
      <TransactionEmptyState
        variant="noSearchMatches"
        period={period}
        clearQuery={{
          [PERIOD_SEARCH_PARAM]: period,
          ...buildTransactionsRedirectQuery(FIRST_PAGE, view),
        }}
      />
    );
  }

  return (
    <TransactionEmptyState
      variant={hasActiveFilters ? 'noMatches' : 'emptyMonth'}
      period={period}
    />
  );
};

interface Props {
  transactionsApi: TransactionsApi;
  period: string;
  page: number;
  locale: string;
  type?: TransactionType | undefined;
  categoryId?: string | undefined;
  search?: string | undefined;
  sortBy: TransactionSortBy;
  sortOrder: SortOrder;
  hasActiveFilters: boolean;
  renderRowActions: RenderRowActions;
}

export const TransactionListServer: FC<Props> = async ({
  transactionsApi,
  period,
  page,
  locale,
  type,
  categoryId,
  search,
  sortBy,
  sortOrder,
  hasActiveFilters,
  renderRowActions,
}) => {
  const { dateFrom, dateTo } = getMonthDateRange(parsePeriod(period));

  const result = await fetchTransactions(
    transactionsApi,
    {
      dateFrom,
      dateTo,
      page,
      limit: DEFAULT_PAGE_SIZE,
      type,
      categoryId,
      search,
      sortBy,
      sortOrder,
    },
    locale,
  );

  if (result.status === 'error') {
    return <TransactionError />;
  }

  const transactionList = result.transactions.data;
  const { meta } = result.transactions;

  if (meta.total === EMPTY_COUNT) {
    return renderEmptyTransactionState({
      period,
      search,
      hasActiveFilters,
      view: { type, categoryId, sortBy, sortOrder },
    });
  }

  redirectWhenPageOutOfRange({
    page,
    total: meta.total,
    period,
    view: { type, categoryId, search, sortBy, sortOrder },
    locale,
  });

  return (
    <BulkDeleteProvider
      visibleIdList={transactionList.map((transaction) => transaction.id)}
      view={{ kind: 'byDate' }}
    >
      <TransactionList
        transactionList={transactionList}
        locale={locale}
        sortBy={sortBy}
        renderRowActions={renderRowActions}
      />
      <TransactionPagination page={meta.page} limit={meta.limit} total={meta.total} />
    </BulkDeleteProvider>
  );
};
