import type { FC } from 'react';

import { ChevronLeft } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { FIRST_PAGE, MAX_PAGE } from '@supertool/config/src/api-limits/pagination';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { normalizeSearchParam } from '@supertool/core/src/primitives/search-params/normalize-search-param';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { MonthNavigator } from '../../../../../components/month-navigator/MonthNavigator';
import { PAGE_SEARCH_PARAM, PERIOD_SEARCH_PARAM } from '../../../../../constants/search-params';
import { getMonthDateRange, parsePeriod } from '../../../../../utils/period';
import { resolveDefaultPeriod } from '../../../../../utils/resolve-default-period';
import { resolveOnboardedProfile } from '../../../../../utils/resolve-onboarded-profile';
import { ExportMenu } from '../../components/export-menu/ExportMenu';
import { CategoryDetailList } from './components/category-detail-list/CategoryDetailList';
import { CategoryDetailSkeleton } from './components/category-detail-skeleton/CategoryDetailSkeleton';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string; categoryId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const detailFallback = <CategoryDetailSkeleton />;
const BACK_ICON_SIZE = 16;

const parsePage = (value: string | undefined): number => {
  const parsedPage = Number(value);

  if (!Number.isInteger(parsedPage) || parsedPage < FIRST_PAGE) {
    return FIRST_PAGE;
  }

  return Math.min(parsedPage, MAX_PAGE);
};

const TransactionsByCategoryDetailPage: FC<Props> = async (props) => {
  const [{ locale, categoryId }, searchParams, { backendApi }] = await Promise.all([
    props.params,
    props.searchParams,
    getServerPorts(),
  ]);

  setRequestLocale(locale);

  await resolveOnboardedProfile(locale);

  const translate = await getTranslations(I18N_NAMESPACE.transactionsByCategoryPage);
  const period = await resolveDefaultPeriod(
    normalizeSearchParam(searchParams[PERIOD_SEARCH_PARAM]),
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
          <MonthNavigator period={period} />
          <ExportMenu
            namespace={I18N_NAMESPACE.transactionsByCategoryPage}
            filters={{ categoryId, dateFrom, dateTo }}
          />
        </div>
      </header>
      <Suspense key={`${categoryId}-${period}-${page}`} fallback={detailFallback}>
        <CategoryDetailList
          dateFrom={dateFrom}
          dateTo={dateTo}
          period={period}
          categoryId={categoryId}
          page={page}
          locale={locale}
        />
      </Suspense>
    </section>
  );
};

export default TransactionsByCategoryDetailPage;
