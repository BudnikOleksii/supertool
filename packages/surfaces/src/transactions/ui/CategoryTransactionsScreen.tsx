import type { FC } from 'react';

import { ChevronLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import {
  getMaxPeriod,
  getMonthDateRange,
  parsePeriod,
} from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import type { BulkDeleteTransactionsAction } from '@supertool/features/src/bulk-delete/api/create-bulk-delete-transactions-action';
import type { BulkDeleteView } from '@supertool/features/src/bulk-delete/model/bulk-delete-result';
import { BulkDeleteNotice } from '@supertool/features/src/bulk-delete/ui/BulkDeleteNotice';
import { BulkDeleteProvider } from '@supertool/features/src/bulk-delete/ui/BulkDeleteProvider';
import { TransactionSelectCheckbox } from '@supertool/features/src/bulk-delete/ui/TransactionSelectCheckbox';
import { MonthNavigator } from '@supertool/features/src/period-select/ui/MonthNavigator';
import type {
  RenderPagination,
  RenderSelect,
  RenderSelectionArea,
} from '@supertool/features/src/transactions-by-category/ui/CategoryDetailList';
import { CategoryDetailList } from '@supertool/features/src/transactions-by-category/ui/CategoryDetailList';
import { CategoryDetailSkeleton } from '@supertool/features/src/transactions-by-category/ui/CategoryDetailSkeleton';
import type { ExportTransactionsAction } from '@supertool/features/src/transactions-export/api/create-export-transactions-action';
import { ExportMenu } from '@supertool/features/src/transactions-export/ui/ExportMenu';
import { TransactionPagination } from '@supertool/features/src/transactions-list/ui/TransactionPagination';
import { LatestQueryProvider } from '@supertool/lib/src/i18n-navigation/LatestQueryProvider';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './CategoryTransactionsScreen.module.scss';

interface Props {
  transactionsApi: TransactionsApi;
  categoryListResult: FetchCategoryListResult;
  categoryId: string;
  period: string;
  page: number;
  locale: string;
  bulkDeleteTransactionsAction: BulkDeleteTransactionsAction;
  exportTransactionsAction: ExportTransactionsAction;
}

const detailFallback = <CategoryDetailSkeleton />;
const BACK_ICON_SIZE = 16;

const prepareRenderSelectionArea =
  (bulkDeleteAction: BulkDeleteTransactionsAction, view: BulkDeleteView): RenderSelectionArea =>
  ({ visibleIdList, children }) => (
    <BulkDeleteProvider
      bulkDeleteAction={bulkDeleteAction}
      visibleIdList={visibleIdList}
      view={view}
    >
      {children}
    </BulkDeleteProvider>
  );

const renderSelect: RenderSelect = ({ id }) => <TransactionSelectCheckbox id={id} />;

const renderPagination: RenderPagination = ({ page, limit, total }) => (
  <TransactionPagination page={page} limit={limit} total={total} />
);

export const CategoryTransactionsScreen: FC<Props> = ({
  transactionsApi,
  categoryListResult,
  categoryId,
  period,
  page,
  locale,
  bulkDeleteTransactionsAction,
  exportTransactionsAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.transactionsSurface}.category`);
  const { dateFrom, dateTo } = getMonthDateRange(parsePeriod(period));
  const category =
    categoryListResult.status === 'success'
      ? categoryListResult.categoryList.find((entry) => entry.id === categoryId)
      : undefined;

  return (
    <LatestQueryProvider>
      <section className={styles.container}>
        <header className={styles.header}>
          <div className={styles.heading}>
            <Link
              href={{
                pathname: ROUTES.transactionsByCategory,
                query: { [PERIOD_SEARCH_PARAM]: period },
              }}
              className={styles.backLink}
            >
              <ChevronLeft size={BACK_ICON_SIZE} aria-hidden />
              {translate('backToCategories')}
            </Link>
            <Typography variant="title-l" tag="h1">
              {category?.name ?? translate('title')}
            </Typography>
          </div>
          <div className={styles.controls}>
            <MonthNavigator period={period} maxPeriod={getMaxPeriod()} />
            <ExportMenu
              exportAction={exportTransactionsAction}
              filters={{ categoryId, dateFrom, dateTo }}
            />
          </div>
        </header>
        <BulkDeleteNotice key={`${categoryId}-${period}`} itemKind="transaction">
          <Suspense key={`${categoryId}-${period}-${page}`} fallback={detailFallback}>
            <CategoryDetailList
              transactionsApi={transactionsApi}
              dateFrom={dateFrom}
              dateTo={dateTo}
              period={period}
              categoryId={categoryId}
              page={page}
              locale={locale}
              renderSelectionArea={prepareRenderSelectionArea(bulkDeleteTransactionsAction, {
                kind: 'byCategory',
                period,
                categoryId,
                page,
                locale,
              })}
              renderSelect={renderSelect}
              renderPagination={renderPagination}
            />
          </Suspense>
        </BulkDeleteNotice>
      </section>
    </LatestQueryProvider>
  );
};
