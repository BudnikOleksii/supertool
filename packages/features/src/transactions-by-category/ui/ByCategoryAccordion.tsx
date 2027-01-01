import type { FC } from 'react';

import { getTranslations } from 'next-intl/server';

import { NO_CURRENCY } from '@supertool/config/src/api-limits/currency';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { Card, CardContent } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { fetchTransactionsByCategory } from '../api/fetch-transactions-by-category';
import styles from './ByCategoryAccordion.module.scss';
import { CategoryTotalList } from './CategoryTotalList';

interface Props {
  analyticsApi: AnalyticsApi;
  dateFrom: string;
  dateTo: string;
  period: string;
  locale: string;
}

const EMPTY_LIST_LENGTH = 0;

export const ByCategoryAccordion: FC<Props> = async ({
  analyticsApi,
  dateFrom,
  dateTo,
  period,
  locale,
}) => {
  const translate = await getTranslations(I18N_NAMESPACE.transactionsByCategory);

  const result = await fetchTransactionsByCategory(analyticsApi, { dateFrom, dateTo }, locale);

  if (result.status === 'error') {
    return (
      <Card>
        <CardContent className={styles.message}>
          <Typography variant="title-s" tag="h2">
            {translate('error.title')}
          </Typography>
          <Typography variant="body-m">{translate('error.description')}</Typography>
        </CardContent>
      </Card>
    );
  }

  const { categories, currency } = result.byCategory;

  if (currency === NO_CURRENCY || categories.length === EMPTY_LIST_LENGTH) {
    return (
      <Card>
        <CardContent className={styles.message}>
          <Typography variant="title-s" tag="h2">
            {translate(currency === NO_CURRENCY ? 'noCurrency.title' : 'empty.title')}
          </Typography>
          <Typography variant="body-m">
            {translate(currency === NO_CURRENCY ? 'noCurrency.description' : 'empty.description')}
          </Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <CategoryTotalList
      categoryList={categories}
      currency={currency}
      period={period}
      locale={locale}
    />
  );
};
