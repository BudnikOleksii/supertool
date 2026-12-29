import type { CSSProperties, FC } from 'react';

import { getTranslations } from 'next-intl/server';

import { NO_CURRENCY } from '@supertool/config/src/api-limits/currency';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { Card, CardContent } from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { fetchCategoryBreakdown } from '../api/fetch-category-breakdown';
import styles from './DashboardBreakdown.module.scss';

interface Props {
  analyticsApi: AnalyticsApi;
  dateFrom: string;
  dateTo: string;
  locale: string;
}

const EMPTY_LIST_LENGTH = 0;
const PERCENT_DIVISOR = 100;
const MAX_SHARE_FRACTION_DIGITS = 1;

const formatShare = (share: number, locale: string): string =>
  new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: MAX_SHARE_FRACTION_DIGITS,
  }).format(share / PERCENT_DIVISOR);

const getBarStyle = (share: number): CSSProperties & Record<`--${string}`, string> => ({
  '--bar-width': `${share}%`,
});

export const DashboardBreakdown: FC<Props> = async ({ analyticsApi, dateFrom, dateTo, locale }) => {
  const translate = await getTranslations(`${I18N_NAMESPACE.analytics}.breakdown`);

  const result = await fetchCategoryBreakdown(analyticsApi, { dateFrom, dateTo }, locale);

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

  const { breakdown, currency } = result.breakdown;

  if (currency === NO_CURRENCY || breakdown.length === EMPTY_LIST_LENGTH) {
    return (
      <Card>
        <CardContent className={styles.message}>
          <Typography variant="title-s" tag="h2">
            {translate('empty.title')}
          </Typography>
          <Typography variant="body-m">{translate('empty.description')}</Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className={styles.content}>
        <Typography variant="title-s" tag="h2">
          {translate('title')}
        </Typography>
        <ul className={styles.list}>
          {breakdown.map((item) => (
            <li key={item.categoryId} className={styles.item}>
              <div className={styles.header}>
                <Typography variant="body-m" className={styles.name}>
                  {item.categoryName}
                </Typography>
                <div className={styles.values}>
                  <Typography variant="body-s" className={styles.share}>
                    {formatShare(item.share, locale)}
                  </Typography>
                  <Typography variant="body-m" className={styles.total}>
                    {formatAmount(item.total, currency, locale)}
                  </Typography>
                </div>
              </div>
              <div className={styles.barTrack}>
                <div className={styles.barFill} style={getBarStyle(item.share)} />
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
};
