'use client';

import type { FC } from 'react';

import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { startTransition, useOptimistic } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { formatPeriodLabel } from '@supertool/entities/src/period/model/format-period-label';
import {
  checkIsPeriodWithinBounds,
  getNextPeriod,
  getNextYearPeriod,
  getPreviousPeriod,
  getPreviousYearPeriod,
  parsePeriod,
} from '@supertool/entities/src/period/model/period';
import { PERIOD_SEARCH_PARAM } from '@supertool/entities/src/period/model/search-params';
import { PAGE_SEARCH_PARAM } from '@supertool/entities/src/transaction/model/search-params';
import { usePathname, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';

import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
} from './month-navigator/ChevronIcon';
import { StepButton } from './month-navigator/StepButton';
import styles from './MonthNavigator.module.scss';

interface Props {
  period: string;
  maxPeriod: string;
}

export const MonthNavigator: FC<Props> = ({ period, maxPeriod }) => {
  const translate = useTranslations(I18N_NAMESPACE.periodSelect);
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [shownPeriod, setShownPeriod] = useOptimistic(period);

  const periodParts = parsePeriod(shownPeriod);

  const handleNavigate = (targetPeriod: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set(PERIOD_SEARCH_PARAM, targetPeriod);
    next.delete(PAGE_SEARCH_PARAM);

    startTransition(() => {
      setShownPeriod(targetPeriod);
      router.replace({ pathname, query: Object.fromEntries(next) }, { scroll: false });
    });
  };

  const prepareStep = (targetPeriod: string) => ({
    isDisabled: !checkIsPeriodWithinBounds(targetPeriod, maxPeriod),
    onStep: () => {
      handleNavigate(targetPeriod);
    },
  });

  return (
    <div className={styles.container}>
      <StepButton label={translate('previous')} {...prepareStep(getPreviousPeriod(periodParts))}>
        <ChevronLeftIcon />
      </StepButton>
      <div className={styles.center}>
        <span className={styles.label}>{formatPeriodLabel(periodParts, locale)}</span>
        <div className={styles.yearControl}>
          <StepButton
            className={styles.yearButton}
            label={translate('previousYear')}
            {...prepareStep(getPreviousYearPeriod(periodParts))}
          >
            <ChevronUpIcon />
          </StepButton>
          <StepButton
            className={styles.yearButton}
            label={translate('nextYear')}
            {...prepareStep(getNextYearPeriod(periodParts))}
          >
            <ChevronDownIcon />
          </StepButton>
        </div>
      </div>
      <StepButton label={translate('next')} {...prepareStep(getNextPeriod(periodParts))}>
        <ChevronRightIcon />
      </StepButton>
    </div>
  );
};
