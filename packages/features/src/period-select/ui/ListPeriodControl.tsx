'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import {
  buildPeriodQuery,
  checkIsAllMonths,
} from '@supertool/entities/src/period/model/list-period';
import { ALL_MONTHS_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { useLatestQuery } from '@supertool/lib/src/i18n-navigation/latest-query-context';
import { Button } from '@supertool/ui/src/button/Button';

import { getShownPeriod } from '../model/get-shown-period';
import styles from './ListPeriodControl.module.scss';
import { MonthNavigator } from './MonthNavigator';

interface Props {
  period: string;
  maxPeriod: string;
}

export const ListPeriodControl: FC<Props> = ({ period, maxPeriod }) => {
  const translate = useTranslations(I18N_NAMESPACE.periodSelect);
  const { latestQuery, replaceQuery } = useLatestQuery();
  const isAllMonths = checkIsAllMonths(
    new URLSearchParams(latestQuery).get(ALL_MONTHS_SEARCH_PARAM),
  );

  const handleToggle = (): void => {
    const next = new URLSearchParams(latestQuery);
    next.delete(ALL_MONTHS_SEARCH_PARAM);
    next.delete(PAGE_SEARCH_PARAM);

    const periodQuery = buildPeriodQuery({
      period: getShownPeriod({ latestQuery, period, maxPeriod }),
      isAllMonths: !isAllMonths,
    });

    for (const [name, value] of Object.entries(periodQuery)) {
      next.set(name, value);
    }

    replaceQuery(next.toString());
  };

  return (
    <div className={styles.container}>
      {!isAllMonths && <MonthNavigator period={period} maxPeriod={maxPeriod} />}
      <Button
        variant={isAllMonths ? 'primary' : 'outline'}
        aria-pressed={isAllMonths}
        onClick={handleToggle}
      >
        {translate('allMonths')}
      </Button>
    </div>
  );
};
