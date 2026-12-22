'use client';

import type { FC } from 'react';

import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { formatPeriodLabel } from '@supertool/entities/src/period/model/format-period-label';
import {
  getNextPeriod,
  getNextYearPeriod,
  getPreviousPeriod,
  getPreviousYearPeriod,
  parsePeriod,
} from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { usePathname, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';

import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon } from './ChevronIcon';
import styles from './MonthNavigator.module.scss';

interface Props {
  period: string;
}

export const MonthNavigator: FC<Props> = ({ period }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.navigation}.monthNav`);
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const periodParts = parsePeriod(period);

  const handleNavigate = (targetPeriod: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set(PERIOD_SEARCH_PARAM, targetPeriod);
    next.delete(PAGE_SEARCH_PARAM);
    router.replace({ pathname, query: Object.fromEntries(next) }, { scroll: false });
  };

  return (
    <div className={styles.container}>
      <Button
        variant="outline"
        size="icon"
        aria-label={translate('previous')}
        onClick={() => {
          handleNavigate(getPreviousPeriod(periodParts));
        }}
      >
        <ChevronLeftIcon />
      </Button>
      <div className={styles.center}>
        <span className={styles.label}>{formatPeriodLabel(periodParts, locale)}</span>
        <div className={styles.yearControl}>
          <Button
            variant="outline"
            size="icon"
            className={styles.yearButton}
            aria-label={translate('previousYear')}
            onClick={() => {
              handleNavigate(getPreviousYearPeriod(periodParts));
            }}
          >
            <ChevronUpIcon />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className={styles.yearButton}
            aria-label={translate('nextYear')}
            onClick={() => {
              handleNavigate(getNextYearPeriod(periodParts));
            }}
          >
            <ChevronDownIcon />
          </Button>
        </div>
      </div>
      <Button
        variant="outline"
        size="icon"
        aria-label={translate('next')}
        onClick={() => {
          handleNavigate(getNextPeriod(periodParts));
        }}
      >
        <ChevronRightIcon />
      </Button>
    </div>
  );
};
