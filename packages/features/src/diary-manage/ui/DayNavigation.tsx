'use client';

import type { FC } from 'react';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { DIARY_MIN_DATE } from '@supertool/config/src/api-limits/food-diary';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { addCalendarDays } from '@supertool/core/src/primitives/date/add-calendar-days';
import { buildDayHref } from '@supertool/entities/src/diary-day/model/build-day-href';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { DateField } from '@supertool/ui/src/date-field/DateField';

import styles from './DayNavigation.module.scss';

const ICON_SIZE = 16;
const PREVIOUS_DAY_OFFSET = -1;
const NEXT_DAY_OFFSET = 1;

interface Props {
  date: string;
  todayDate: string;
}

export const DayNavigation: FC<Props> = ({ date, todayDate }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.navigation`);
  const router = useRouter();
  const isFirstDay = date <= DIARY_MIN_DATE;
  const isToday = date >= todayDate;

  const openDay = (nextDate: string = todayDate): void => {
    router.replace(nextDate === todayDate ? ROUTES.diary : buildDayHref(nextDate), {
      scroll: false,
    });
  };

  return (
    <div className={styles.container} role="group" aria-label={translate('label')}>
      <Button
        variant="outline"
        size="icon"
        aria-label={translate('previous')}
        aria-disabled={isFirstDay}
        onClick={() => {
          if (!isFirstDay) {
            openDay(addCalendarDays(date, PREVIOUS_DAY_OFFSET));
          }
        }}
      >
        <ChevronLeft size={ICON_SIZE} />
      </Button>
      <div className={styles.date}>
        <DateField
          label={translate('date')}
          value={date}
          min={DIARY_MIN_DATE}
          max={todayDate}
          onValueChange={openDay}
        />
      </div>
      <Button
        variant="outline"
        size="icon"
        aria-label={translate('next')}
        aria-disabled={isToday}
        onClick={() => {
          if (!isToday) {
            openDay(addCalendarDays(date, NEXT_DAY_OFFSET));
          }
        }}
      >
        <ChevronRight size={ICON_SIZE} />
      </Button>
      <Button
        variant="ghost"
        aria-disabled={isToday}
        onClick={() => {
          if (!isToday) {
            openDay();
          }
        }}
      >
        {translate('today')}
      </Button>
    </div>
  );
};
