import type { FC } from 'react';

import { useFormatter, useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { parseCalendarDateToUtcMs } from '@supertool/core/src/primitives/date/calendar-date';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './DaySummary.module.scss';

interface Props {
  date: string;
  isToday: boolean;
  calories: number;
}

export const DaySummary: FC<Props> = ({ date, isToday, calories }) => {
  const translate = useTranslations(I18N_NAMESPACE.diaryManage);
  const format = useFormatter();
  const dateLabel = format.dateTime(new Date(parseCalendarDateToUtcMs(date)), {
    dateStyle: 'full',
    timeZone: 'UTC',
  });

  return (
    <div className={styles.container}>
      <Typography variant="title-s" tag="h2" className={styles.date}>
        {isToday ? translate('today', { date: dateLabel }) : dateLabel}
      </Typography>
      <Typography variant="title-l" tag="p" className={styles.total} role="status">
        {translate('calories', { calories })}
      </Typography>
    </div>
  );
};
