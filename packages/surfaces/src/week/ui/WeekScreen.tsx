import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { DiaryWeek } from '@supertool/features/src/diary-week/ui/DiaryWeek';
import { DiaryWeekSkeleton } from '@supertool/features/src/diary-week/ui/DiaryWeekSkeleton';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './WeekScreen.module.scss';

interface Props {
  foodDiaryApi: FoodDiaryApi;
  date: string | undefined;
  locale: string;
}

const weekFallback = <DiaryWeekSkeleton />;

export const WeekScreen: FC<Props> = ({ foodDiaryApi, date, locale }) => {
  const translate = useTranslations(I18N_NAMESPACE.weekSurface);

  return (
    <section className={styles.container}>
      <Typography variant="title-l" tag="h1">
        {translate('title')}
      </Typography>
      <Suspense fallback={weekFallback}>
        <DiaryWeek foodDiaryApi={foodDiaryApi} date={date} locale={locale} />
      </Suspense>
    </section>
  );
};
