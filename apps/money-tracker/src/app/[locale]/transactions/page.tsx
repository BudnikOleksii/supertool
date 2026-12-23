import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { bulkDeleteTransactions } from '@supertool/app-shell/src/server-actions/bulk-delete';
import { deleteTransaction } from '@supertool/app-shell/src/server-actions/transaction-delete';
import { exportTransactions } from '@supertool/app-shell/src/server-actions/transactions-export';
import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { resolveDefaultPeriod } from '@supertool/entities/src/period/api/resolve-default-period';
import {
  getMaxPeriod,
  getMonthDateRange,
  parsePeriod,
} from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { buildTransactionsRedirectQuery } from '@supertool/entities/src/transaction/model/build-transactions-redirect-query';
import { BulkDeleteProvider } from '@supertool/features/src/bulk-delete/ui/BulkDeleteProvider';
import { TransactionSelectCheckbox } from '@supertool/features/src/bulk-delete/ui/TransactionSelectCheckbox';
import { MonthNavigator } from '@supertool/features/src/period-select/ui/MonthNavigator';
import { TransactionRowActions } from '@supertool/features/src/transaction-delete/ui/TransactionRowActions';
import { ExportMenu } from '@supertool/features/src/transactions-export/ui/ExportMenu';
import { buildTransactionsSuspenseKey } from '@supertool/features/src/transactions-list/model/build-transactions-suspense-key';
import { checkHasActiveFilters } from '@supertool/features/src/transactions-list/model/check-has-active-filters';
import type { TransactionsSearchParams } from '@supertool/features/src/transactions-list/model/parse-transactions-search-params';
import { parseTransactionsSearchParams } from '@supertool/features/src/transactions-list/model/parse-transactions-search-params';
import type {
  RenderRowActions,
  RenderSelect,
  RenderSelectionArea,
} from '@supertool/features/src/transactions-list/ui/transaction-list-slots';
import { TransactionFilters } from '@supertool/features/src/transactions-list/ui/TransactionFilters';
import { TransactionListServer } from '@supertool/features/src/transactions-list/ui/TransactionListServer';
import { TransactionListSkeleton } from '@supertool/features/src/transactions-list/ui/TransactionListSkeleton';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { resolveOnboardedProfile } from '../../../utils/resolve-onboarded-profile';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const transactionListFallback = <TransactionListSkeleton />;

const renderSelectionArea: RenderSelectionArea = ({ visibleIdList, children }) => (
  <BulkDeleteProvider
    bulkDeleteAction={bulkDeleteTransactions}
    visibleIdList={visibleIdList}
    view={{ kind: 'byDate' }}
  >
    {children}
  </BulkDeleteProvider>
);

const renderSelect: RenderSelect = ({ id }) => <TransactionSelectCheckbox id={id} />;

const prepareRenderRowActions =
  ({ period, page, ...view }: TransactionsSearchParams): RenderRowActions =>
  (rowActionsParams) => (
    <TransactionRowActions
      {...rowActionsParams}
      deleteAction={deleteTransaction}
      period={period}
      page={page}
      view={view}
    />
  );

const TransactionsPage: FC<Props> = async (props) => {
  const [{ locale }, searchParams] = await Promise.all([props.params, props.searchParams]);

  setRequestLocale(locale);

  await resolveOnboardedProfile(locale);

  const [{ backendApi }, translate] = await Promise.all([
    getServerPorts(),
    getTranslations(I18N_NAMESPACE.transactionsPage),
  ]);
  const period = await resolveDefaultPeriod(
    backendApi.transactions,
    normalizeSearchParam(searchParams[PERIOD_SEARCH_PARAM]),
    locale,
  );
  const params = parseTransactionsSearchParams(searchParams, period);
  const { dateFrom, dateTo } = getMonthDateRange(parsePeriod(params.period));
  const categoryListResult = await fetchCategoryList(backendApi.categories, locale);
  const categoryList =
    categoryListResult.status === 'success' ? categoryListResult.categoryList : [];

  return (
    <section className={styles.container}>
      <header className={styles.header}>
        <Typography variant="title-l">{translate('title')}</Typography>
        <div className={styles.controls}>
          <MonthNavigator period={params.period} maxPeriod={getMaxPeriod()} />
          <ExportMenu
            exportAction={exportTransactions}
            filters={{
              dateFrom,
              dateTo,
              sortBy: params.sortBy,
              sortOrder: params.sortOrder,
              ...(params.type === undefined ? {} : { type: params.type }),
              ...(params.categoryId === undefined ? {} : { categoryId: params.categoryId }),
            }}
          />
          <Button
            component={Link}
            href={{
              pathname: ROUTES.transactionsNew,
              query: buildTransactionsRedirectQuery(FIRST_PAGE, params),
            }}
          >
            {translate('addTransaction')}
          </Button>
        </div>
      </header>
      <TransactionFilters categoryList={categoryList} params={params} />
      <Suspense key={buildTransactionsSuspenseKey(params)} fallback={transactionListFallback}>
        <TransactionListServer
          transactionsApi={backendApi.transactions}
          period={params.period}
          page={params.page}
          locale={locale}
          type={params.type}
          categoryId={params.categoryId}
          search={params.search}
          sortBy={params.sortBy}
          sortOrder={params.sortOrder}
          hasActiveFilters={checkHasActiveFilters(params)}
          renderSelectionArea={renderSelectionArea}
          renderSelect={renderSelect}
          renderRowActions={prepareRenderRowActions(params)}
        />
      </Suspense>
    </section>
  );
};

export default TransactionsPage;
