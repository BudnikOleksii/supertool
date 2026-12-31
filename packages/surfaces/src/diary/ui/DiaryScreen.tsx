import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishesApi, FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import type { DeleteEntryAction } from '@supertool/features/src/diary-manage/api/create-delete-entry-action';
import type { RecordDishAction } from '@supertool/features/src/diary-manage/api/create-record-dish-action';
import type { RecordFoodAction } from '@supertool/features/src/diary-manage/api/create-record-food-action';
import type { RecordNewDishAction } from '@supertool/features/src/diary-manage/api/create-record-new-dish-action';
import type { SetDailyLimitAction } from '@supertool/features/src/diary-manage/api/create-set-daily-limit-action';
import type { UpdateEntryAction } from '@supertool/features/src/diary-manage/api/create-update-entry-action';
import { DiaryDay } from '@supertool/features/src/diary-manage/ui/DiaryDay';
import { DiaryDaySkeleton } from '@supertool/features/src/diary-manage/ui/DiaryDaySkeleton';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './DiaryScreen.module.scss';

interface Props {
  foodDiaryApi: FoodDiaryApi;
  dishesApi: DishesApi;
  date: string | undefined;
  locale: string;
  recordFoodAction: RecordFoodAction;
  recordDishAction: RecordDishAction;
  recordNewDishAction: RecordNewDishAction;
  setDailyLimitAction: SetDailyLimitAction;
  updateEntryAction: UpdateEntryAction;
  deleteEntryAction: DeleteEntryAction;
}

const dayFallback = <DiaryDaySkeleton />;

export const DiaryScreen: FC<Props> = ({
  foodDiaryApi,
  dishesApi,
  date,
  locale,
  recordFoodAction,
  recordDishAction,
  recordNewDishAction,
  setDailyLimitAction,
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
          dishesApi={dishesApi}
          date={date}
          locale={locale}
          recordFoodAction={recordFoodAction}
          recordDishAction={recordDishAction}
          recordNewDishAction={recordNewDishAction}
          setLimitAction={setDailyLimitAction}
          updateAction={updateEntryAction}
          deleteAction={deleteEntryAction}
        />
      </Suspense>
    </section>
  );
};
