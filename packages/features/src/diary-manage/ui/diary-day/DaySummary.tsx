import type { FC } from 'react';

import { useFormatter, useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DiaryDayResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { parseCalendarDateToUtcMs } from '@supertool/core/src/primitives/date/calendar-date';
import { compareWithLimit } from '@supertool/entities/src/diary-day/model/compare-with-limit';
import { cn } from '@supertool/ui/src/lib/utils';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { SetDailyLimitAction } from '../../api/create-set-daily-limit-action';

import { DailyLimitButton } from '../DailyLimitButton';
import styles from './DaySummary.module.scss';

interface Props {
  day: DiaryDayResponseDto;
  setLimitAction: SetDailyLimitAction;
}

export const DaySummary: FC<Props> = ({
  day: { date, isToday, calories, dailyLimit },
  setLimitAction,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.diaryManage);
  const format = useFormatter();
  const dateLabel = format.dateTime(new Date(parseCalendarDateToUtcMs(date)), {
    dateStyle: 'full',
    timeZone: 'UTC',
  });
  const comparison = compareWithLimit(calories, dailyLimit);

  return (
    <div className={styles.container}>
      <Typography variant="title-s" tag="h2" className={styles.date}>
        {isToday ? translate('today', { date: dateLabel }) : dateLabel}
      </Typography>
      <div role="status" className={styles.total}>
        <Typography variant="title-l" tag="p">
          {dailyLimit === null
            ? translate('calories', { calories })
            : translate('limit.total', { calories, dailyLimit })}
        </Typography>
        {comparison.status === 'none' ? (
          !isToday && (
            <Typography variant="body-m" tag="p" className={styles.note}>
              {translate('limit.none')}
            </Typography>
          )
        ) : (
          <Typography
            variant="body-m"
            tag="p"
            className={cn(styles.note, comparison.status === 'over' && styles.over)}
          >
            {translate(`limit.${comparison.status}`, { calories: comparison.difference })}
          </Typography>
        )}
      </div>
      {isToday && (
        <DailyLimitButton dailyLimit={dailyLimit} date={date} setLimitAction={setLimitAction} />
      )}
    </div>
  );
};
