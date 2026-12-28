import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { buildRecurringListQuery } from '@supertool/features/src/recurring-transactions-list/model/build-recurring-list-query';
import type { RecurringTransactionsSearchParams } from '@supertool/features/src/recurring-transactions-list/model/parse-recurring-transactions-search-params';
import { RecurringStatusFilter } from '@supertool/features/src/recurring-transactions-list/ui/RecurringStatusFilter';
import type { RenderPagination } from '@supertool/features/src/recurring-transactions-list/ui/RecurringTransactionListServer';
import { RecurringTransactionListServer } from '@supertool/features/src/recurring-transactions-list/ui/RecurringTransactionListServer';
import { TransactionListSkeleton } from '@supertool/features/src/transactions-list/ui/TransactionListSkeleton';
import { TransactionPagination } from '@supertool/features/src/transactions-list/ui/TransactionPagination';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './RecurringTransactionsScreen.module.scss';

interface Props {
  recurringTransactionsApi: RecurringTransactionsApi;
  params: RecurringTransactionsSearchParams;
  locale: string;
}

const listFallback = <TransactionListSkeleton />;

const renderPagination: RenderPagination = ({ page, limit, total }) => (
  <TransactionPagination page={page} limit={limit} total={total} />
);

export const RecurringTransactionsScreen: FC<Props> = ({
  recurringTransactionsApi,
  params,
  locale,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recurringTransactionsSurface}.list`);

  return (
    <section className={styles.container}>
      <header className={styles.header}>
        <Typography variant="title-l" tag="h1">
          {translate('title')}
        </Typography>
        <Button
          component={Link}
          href={{
            pathname: ROUTES.transactionsRecurringNew,
            query: buildRecurringListQuery(params),
          }}
        >
          {translate('addRecurringTransaction')}
        </Button>
      </header>
      <RecurringStatusFilter status={params.status} />
      <Suspense key={`${params.status ?? ''}-${params.page}`} fallback={listFallback}>
        <RecurringTransactionListServer
          recurringTransactionsApi={recurringTransactionsApi}
          params={params}
          locale={locale}
          renderPagination={renderPagination}
        />
      </Suspense>
    </section>
  );
};
