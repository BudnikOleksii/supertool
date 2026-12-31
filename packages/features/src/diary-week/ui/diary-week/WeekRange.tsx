import type { FC } from 'react';

import { useFormatter, useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { parseCalendarDateToUtcMs } from '@supertool/core/src/primitives/date/calendar-date';
import { Typography } from '@supertool/ui/src/typography/Typography';

interface Props {
  dateFrom: string;
  dateTo: string;
}

export const WeekRange: FC<Props> = ({ dateFrom, dateTo }) => {
  const translate = useTranslations(I18N_NAMESPACE.diaryWeek);
  const format = useFormatter();
  const formatDate = (date: string): string =>
    format.dateTime(new Date(parseCalendarDateToUtcMs(date)), {
      dateStyle: 'long',
      timeZone: 'UTC',
    });

  return (
    <Typography variant="title-s" tag="h2">
      {translate('range', { from: formatDate(dateFrom), to: formatDate(dateTo) })}
    </Typography>
  );
};
