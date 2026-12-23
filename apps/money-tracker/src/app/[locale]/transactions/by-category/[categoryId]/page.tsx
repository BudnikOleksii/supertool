import type { FC } from 'react';

import { ChevronLeft } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { bulkDeleteTransactions } from '@supertool/app-shell/src/server-actions/bulk-delete';
import { exportTransactions } from '@supertool/app-shell/src/server-actions/transactions-export';
import { FIRST_PAGE, MAX_PAGE } from '@supertool/config/src/api-limits/pagination';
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
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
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
import { ExportMenu } from '@supertool/features/src/transactions-export/ui/ExportMenu';
import { TransactionPagination } from '@supertool/features/src/transactions-list/ui/TransactionPagination';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { resolveOnboardedProfile } from '../../../../../utils/resolve-onboarded-profile';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string; categoryId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const detailFallback = <CategoryDetailSkeleton />;
const BACK_ICON_SIZE = 16;

const prepareRenderSelectionArea =
  (categoryId: string): RenderSelectionArea =>
  ({ visibleIdList, children }) => (
    <BulkDeleteProvider
      bulkDeleteAction={bulkDeleteTransactions}
      visibleIdList={visibleIdList}
      view={{ kind: 'byCategory', categoryId }}
    >
      {children}
    </BulkDeleteProvider>
  );

const renderSelect: RenderSelect = ({ id }) => <TransactionSelectCheckbox id={id} />;

const renderPagination: RenderPagination = ({ page, limit, total }) => (
  <TransactionPagination page={page} limit={limit} total={total} />
);

const parsePage = (value: string | undefined): number => {
  const parsedPage = Number(value);

  if (!Number.isInteger(parsedPage) || parsedPage < FIRST_PAGE) {
    return FIRST_PAGE;
  }

  return Math.min(parsedPage, MAX_PAGE);
};

const TransactionsByCategoryDetailPage: FC<Props> = async (props) => {
  const [{ locale, categoryId }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ]);

  setRequestLocale(locale);

  await resolveOnboardedProfile(locale);

  const [{ backendApi }, translate] = await Promise.all([
    getServerPorts(),
    getTranslations(I18N_NAMESPACE.transactionsByCategoryPage),
  ]);
  const period = await resolveDefaultPeriod(
    backendApi.transactions,
    normalizeSearchParam(searchParams[PERIOD_SEARCH_PARAM]),
    locale,
  );
  const page = parsePage(normalizeSearchParam(searchParams[PAGE_SEARCH_PARAM]));
  const { dateFrom, dateTo } = getMonthDateRange(parsePeriod(period));

  const categoryListResult = await fetchCategoryList(backendApi.categories, locale);
  const category =
    categoryListResult.status === 'success'
      ? categoryListResult.categoryList.find((entry) => entry.id === categoryId)
      : undefined;

  return (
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
          <Typography variant="title-l">{category?.name ?? translate('title')}</Typography>
        </div>
        <div className={styles.controls}>
          <MonthNavigator period={period} maxPeriod={getMaxPeriod()} />
          <ExportMenu
            exportAction={exportTransactions}
            filters={{ categoryId, dateFrom, dateTo }}
          />
        </div>
      </header>
      <Suspense key={`${categoryId}-${period}-${page}`} fallback={detailFallback}>
        <CategoryDetailList
          transactionsApi={backendApi.transactions}
          dateFrom={dateFrom}
          dateTo={dateTo}
          period={period}
          categoryId={categoryId}
          page={page}
          locale={locale}
          renderSelectionArea={prepareRenderSelectionArea(categoryId)}
          renderSelect={renderSelect}
          renderPagination={renderPagination}
        />
      </Suspense>
    </section>
  );
};

export default TransactionsByCategoryDetailPage;
