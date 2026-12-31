import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import type { DeleteEntryAction } from '@supertool/features/src/diary-manage/api/create-delete-entry-action';
import type { RecordFoodAction } from '@supertool/features/src/diary-manage/api/create-record-food-action';
import type { UpdateEntryAction } from '@supertool/features/src/diary-manage/api/create-update-entry-action';
import { DiaryDay } from '@supertool/features/src/diary-manage/ui/DiaryDay';
import { DiaryDaySkeleton } from '@supertool/features/src/diary-manage/ui/DiaryDaySkeleton';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './DiaryScreen.module.scss';

interface Props {
  foodDiaryApi: FoodDiaryApi;
  date: string | undefined;
  locale: string;
  recordFoodAction: RecordFoodAction;
  updateEntryAction: UpdateEntryAction;
  deleteEntryAction: DeleteEntryAction;
}

const dayFallback = <DiaryDaySkeleton />;

export const DiaryScreen: FC<Props> = ({
  foodDiaryApi,
  date,
  locale,
  recordFoodAction,
  updateEntryAction,
  deleteEntryAction,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.diarySurface);

  return (
    <section className={styles.container}>
      <Typography variant="title-l" tag="h1">
        {translate('title')}
      </Typography>
      <Suspense fallback={dayFallback}>
        <DiaryDay
          foodDiaryApi={foodDiaryApi}
          date={date}
          locale={locale}
          recordAction={recordFoodAction}
          updateAction={updateEntryAction}
          deleteAction={deleteEntryAction}
        />
      </Suspense>
    </section>
  );
};
