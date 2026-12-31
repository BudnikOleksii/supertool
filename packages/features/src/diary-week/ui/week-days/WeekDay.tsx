import type { FC } from 'react';

import { useFormatter, useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DiaryWeekDayResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { parseCalendarDateToUtcMs } from '@supertool/core/src/primitives/date/calendar-date';
import { cn } from '@supertool/ui/src/lib/utils';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { getDayState } from '../../model/get-day-state';
import styles from './WeekDay.module.scss';

const NO_ENTRIES = 0;

interface Props {
  day: DiaryWeekDayResponseDto;
}

export const WeekDay: FC<Props> = ({ day }) => {
  const translate = useTranslations(I18N_NAMESPACE.diaryWeek);
  const format = useFormatter();
  const date = new Date(parseCalendarDateToUtcMs(day.date));
  const { isInProgress, limitState } = getDayState(day);
  const isTotalShown = day.isToday || day.entryCount > NO_ENTRIES;

  return (
    <>
      <div className={styles.day}>
        <Typography variant="body-l" tag="p" fontWeight="semibold" className={styles.weekday}>
          {format.dateTime(date, { weekday: 'long', timeZone: 'UTC' })}
        </Typography>
        <Typography variant="body-s" tag="p" className={styles.note}>
          {format.dateTime(date, { day: 'numeric', month: 'long', timeZone: 'UTC' })}
        </Typography>
      </div>
      <div className={styles.result}>
        {isTotalShown && (
          <Typography variant="body-l" tag="p" fontWeight="semibold">
            {translate('calories', { calories: day.calories })}
          </Typography>
        )}
        {isInProgress && (
          <Typography variant="body-s" tag="p" className={styles.note}>
            {translate('state.inProgress')}
          </Typography>
        )}
        {limitState && (
          <Typography
            variant="body-s"
            tag="p"
            className={cn(styles.note, limitState.key === 'over' && styles.over)}
          >
            {limitState.key === 'over'
              ? translate('state.over', { calories: limitState.calories })
              : translate(`state.${limitState.key}`)}
          </Typography>
        )}
      </div>
    </>
  );
};
