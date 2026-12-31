'use client';

import type { FC } from 'react';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { DIARY_MIN_DATE } from '@supertool/config/src/api-limits/food-diary';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';

import { WEEK_SEARCH_PARAM } from '../model/search-params';
import styles from './WeekNavigation.module.scss';

const ICON_SIZE = 16;
const DAYS_PER_WEEK = 7;

interface Props {
  dateFrom: string;
  dateTo: string;
  todayDate: string;
}

export const WeekNavigation: FC<Props> = ({ dateFrom, dateTo, todayDate }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryWeek}.navigation`);
  const router = useRouter();
  const isFirstWeek = dateFrom <= DIARY_MIN_DATE;
  const isCurrentWeek = dateTo >= todayDate;

  const openWeek = (startDate: string): void => {
    const isCurrent = addCalendarDays(startDate, DAYS_PER_WEEK) > todayDate;

    router.replace(
      isCurrent
        ? ROUTES.week
        : { pathname: ROUTES.week, query: { [WEEK_SEARCH_PARAM]: startDate } },
      { scroll: false },
    );
  };

  return (
    <div className={styles.container} role="group" aria-label={translate('label')}>
      <Button
        variant="outline"
        size="icon"
        aria-label={translate('previous')}
        aria-disabled={isFirstWeek}
        onClick={() => {
          if (!isFirstWeek) {
            openWeek(addCalendarDays(dateFrom, -DAYS_PER_WEEK));
          }
        }}
      >
        <ChevronLeft size={ICON_SIZE} />
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label={translate('next')}
        aria-disabled={isCurrentWeek}
        onClick={() => {
          if (!isCurrentWeek) {
            openWeek(addCalendarDays(dateFrom, DAYS_PER_WEEK));
          }
        }}
      >
        <ChevronRight size={ICON_SIZE} />
      </Button>
      <Button
        variant="ghost"
        aria-disabled={isCurrentWeek}
        onClick={() => {
          if (!isCurrentWeek) {
            openWeek(todayDate);
          }
        }}
      >
        {translate('current')}
      </Button>
    </div>
  );
};
