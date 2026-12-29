import type { FC, ReactNode } from 'react';

import { DEFAULT_PAGE_SIZE } from '@supertool/config/src/api-limits/pagination';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { fetchRecurringTransactions } from '@supertool/entities/src/recurring-transaction/api/fetch-recurring-transactions';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import type { RecurringTransactionsSearchParams } from '../model/parse-recurring-transactions-search-params';
import type {
  RenderRowActions,
  RenderSelect,
  RenderSelectionArea,
} from './recurring-transaction-list-slots';

import { buildRecurringListQuery } from '../model/build-recurring-list-query';
import { RecurringTransactionCard } from './recurring-transaction-list-server/RecurringTransactionCard';
import { RecurringTransactionMessage } from './recurring-transaction-list-server/RecurringTransactionMessage';
import styles from './RecurringTransactionListServer.module.scss';

const EMPTY_COUNT = 0;

interface RedirectWhenPageOutOfRangeParams {
  params: RecurringTransactionsSearchParams;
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
    href: {
      pathname: ROUTES.transactionsRecurring,
      query: buildRecurringListQuery({ ...params, page: lastPage }),
    },
    locale,
  });
};

export type RenderPagination = (params: {
  page: number;
  limit: number;
  total: number;
}) => ReactNode;

interface Props {
  recurringTransactionsApi: RecurringTransactionsApi;
  params: RecurringTransactionsSearchParams;
  locale: string;
  renderPagination: RenderPagination;
  renderSelectionArea: RenderSelectionArea;
  renderSelect: RenderSelect;
  renderRowActions: RenderRowActions;
}

export const RecurringTransactionListServer: FC<Props> = async ({
  recurringTransactionsApi,
  params,
  locale,
  renderPagination,
  renderSelectionArea,
  renderSelect,
  renderRowActions,
}) => {
  const result = await fetchRecurringTransactions(
    recurringTransactionsApi,
    { ...params, limit: DEFAULT_PAGE_SIZE },
    locale,
  );

  if (result.status === 'error') {
    return <RecurringTransactionMessage copyKey="error" />;
  }

  const { data: recurringTransactionList, meta } = result.recurringTransactions;

  if (meta.total === EMPTY_COUNT) {
    return (
      <RecurringTransactionMessage copyKey={params.status === undefined ? 'empty' : 'noMatches'} />
    );
  }

  redirectWhenPageOutOfRange({ params, total: meta.total, locale });

  return renderSelectionArea({
    visibleIdList: recurringTransactionList.map(({ id }) => id),
    children: (
      <>
        <ul className={styles.list}>
          {recurringTransactionList.map((recurringTransaction) => (
            <RecurringTransactionCard
              key={recurringTransaction.id}
              recurringTransaction={recurringTransaction}
              listQuery={buildRecurringListQuery(params)}
              locale={locale}
              renderSelect={renderSelect}
              renderRowActions={renderRowActions}
            />
          ))}
        </ul>
        {renderPagination(meta)}
      </>
    ),
  });
};
