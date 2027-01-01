import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import { getListDateRange } from '@supertool/entities/src/period/model/list-period';
import { getMaxPeriod } from '@supertool/entities/src/period/model/period';
import type { BulkDeleteTransactionsAction } from '@supertool/features/src/bulk-delete/api/create-bulk-delete-transactions-action';
import { BulkDeleteNotice } from '@supertool/features/src/bulk-delete/ui/BulkDeleteNotice';
import { BulkDeleteProvider } from '@supertool/features/src/bulk-delete/ui/BulkDeleteProvider';
import { TransactionSelectCheckbox } from '@supertool/features/src/bulk-delete/ui/TransactionSelectCheckbox';
import { ListPeriodControl } from '@supertool/features/src/period-select/ui/ListPeriodControl';
import type { DeleteTransactionAction } from '@supertool/features/src/transaction-delete/api/create-delete-transaction-action';
import { TransactionRowActions } from '@supertool/features/src/transaction-delete/ui/TransactionRowActions';
import type { ExportTransactionsAction } from '@supertool/features/src/transactions-export/api/create-export-transactions-action';
import { ExportMenu } from '@supertool/features/src/transactions-export/ui/ExportMenu';
import { buildListQuery } from '@supertool/features/src/transactions-list/model/build-list-query';
import { buildTransactionsSuspenseKey } from '@supertool/features/src/transactions-list/model/build-transactions-suspense-key';
import type { TransactionsSearchParams } from '@supertool/features/src/transactions-list/model/parse-transactions-search-params';
import type {
  RenderRowActions,
  RenderSelect,
  RenderSelectionArea,
} from '@supertool/features/src/transactions-list/ui/transaction-list-slots';
import { TransactionFilters } from '@supertool/features/src/transactions-list/ui/TransactionFilters';
import { TransactionListServer } from '@supertool/features/src/transactions-list/ui/TransactionListServer';
import { TransactionListSkeleton } from '@supertool/features/src/transactions-list/ui/TransactionListSkeleton';
import { LatestQueryProvider } from '@supertool/lib/src/i18n-navigation/LatestQueryProvider';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './TransactionsScreen.module.scss';

interface Props {
  transactionsApi: TransactionsApi;
  categoryListResult: FetchCategoryListResult;
  params: TransactionsSearchParams;
  locale: string;
  bulkDeleteTransactionsAction: BulkDeleteTransactionsAction;
  deleteTransactionAction: DeleteTransactionAction;
  exportTransactionsAction: ExportTransactionsAction;
}

const transactionListFallback = <TransactionListSkeleton />;

interface PrepareRenderSelectionAreaParams {
  bulkDeleteAction: BulkDeleteTransactionsAction;
  params: TransactionsSearchParams;
  locale: string;
}

const prepareRenderSelectionArea =
  ({
    bulkDeleteAction,
    params: { period, isAllMonths, page, type, categoryId, search },
    locale,
  }: PrepareRenderSelectionAreaParams): RenderSelectionArea =>
  ({ visibleIdList, children }) => (
    <BulkDeleteProvider
      bulkDeleteAction={bulkDeleteAction}
      visibleIdList={visibleIdList}
      view={{ kind: 'byDate', period, isAllMonths, page, locale, type, categoryId, search }}
    >
      {children}
    </BulkDeleteProvider>
  );

const renderSelect: RenderSelect = ({ id }) => <TransactionSelectCheckbox id={id} />;

const prepareRenderRowActions =
  (
    deleteAction: DeleteTransactionAction,
    { period, isAllMonths, page, ...view }: TransactionsSearchParams,
  ): RenderRowActions =>
  (rowActionsParams) => (
    <TransactionRowActions
      {...rowActionsParams}
      deleteAction={deleteAction}
      period={period}
      isAllMonths={isAllMonths}
      page={page}
      view={view}
    />
  );

export const TransactionsScreen: FC<Props> = ({
  transactionsApi,
  categoryListResult,
  params,
  locale,
  bulkDeleteTransactionsAction,
  deleteTransactionAction,
  exportTransactionsAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.transactionsSurface}.list`);
  const formParams = params.isAllMonths
    ? { ...params, isAllMonths: false, page: FIRST_PAGE }
    : params;
  const categoryList =
    categoryListResult.status === 'success' ? categoryListResult.categoryList : [];

  return (
    <LatestQueryProvider>
      <section className={styles.container}>
        <header className={styles.header}>
          <Typography variant="title-l" tag="h1">
            {translate('title')}
          </Typography>
          <div className={styles.controls}>
            <ListPeriodControl period={params.period} maxPeriod={getMaxPeriod()} />
            <ExportMenu
              exportAction={exportTransactionsAction}
              filters={{
                ...getListDateRange(params),
                sortBy: params.sortBy,
                sortOrder: params.sortOrder,
                ...(params.type === undefined ? {} : { type: params.type }),
                ...(params.categoryId === undefined ? {} : { categoryId: params.categoryId }),
                ...(params.search === undefined ? {} : { search: params.search }),
              }}
            />
            <Button
              component={Link}
              href={{
                pathname: ROUTES.transactionsNew,
                query: buildListQuery(formParams),
              }}
            >
              {translate('addTransaction')}
            </Button>
          </div>
        </header>
        <TransactionFilters categoryList={categoryList} params={params} />
        <BulkDeleteNotice
          key={buildTransactionsSuspenseKey({ ...params, page: FIRST_PAGE })}
          itemKind="transaction"
        >
          <Suspense key={buildTransactionsSuspenseKey(params)} fallback={transactionListFallback}>
            <TransactionListServer
              transactionsApi={transactionsApi}
              params={params}
              locale={locale}
              renderSelectionArea={prepareRenderSelectionArea({
                bulkDeleteAction: bulkDeleteTransactionsAction,
                params,
                locale,
              })}
              renderSelect={renderSelect}
              renderRowActions={prepareRenderRowActions(deleteTransactionAction, params)}
            />
          </Suspense>
        </BulkDeleteNotice>
      </section>
    </LatestQueryProvider>
  );
};
