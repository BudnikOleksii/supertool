import type { FC } from 'react';

import type { DishesApi, FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { fetchDishChoice } from '@supertool/entities/src/dish/api/fetch-dish-choice';

import type { DeleteEntryAction } from '../api/create-delete-entry-action';
import type { RecordDishAction } from '../api/create-record-dish-action';
import type { RecordFoodAction } from '../api/create-record-food-action';
import type { RecordNewDishAction } from '../api/create-record-new-dish-action';
import type { SetDailyLimitAction } from '../api/create-set-daily-limit-action';
import type { UpdateEntryAction } from '../api/create-update-entry-action';

import { fetchDiaryDay } from '../api/fetch-diary-day';
import { DayNavigation } from './DayNavigation';
import { DayMessage } from './diary-day/DayMessage';
import { DaySummary } from './diary-day/DaySummary';
import { DiaryEntryRows } from './DiaryEntryRows';
import { RecordFoodForm } from './RecordFoodForm';

const EMPTY_LENGTH = 0;

interface Props {
  foodDiaryApi: FoodDiaryApi;
  dishesApi: DishesApi;
  date: string | undefined;
  locale: string;
  recordFoodAction: RecordFoodAction;
  recordDishAction: RecordDishAction;
  recordNewDishAction: RecordNewDishAction;
  setLimitAction: SetDailyLimitAction;
  updateAction: UpdateEntryAction;
  deleteAction: DeleteEntryAction;
}

export const DiaryDay: FC<Props> = async ({
  foodDiaryApi,
  dishesApi,
  date,
  locale,
  recordFoodAction,
  recordDishAction,
  recordNewDishAction,
  setLimitAction,
  updateAction,
  deleteAction,
}) => {
  const [result, choice] = await Promise.all([
    fetchDiaryDay(foodDiaryApi, date, locale),
    fetchDishChoice(dishesApi, locale),
  ]);

  if (result.status === 'error' || choice.status === 'error') {
    return <DayMessage copyKey="error" />;
  }

  const { day, todayDate } = result;
  const shownDay = { date: day.date, isInAddress: day.date === date };

  return (
    <>
      <DayNavigation date={day.date} todayDate={todayDate} />
      <DaySummary day={day} setLimitAction={setLimitAction} />
      <RecordFoodForm
        dishList={choice.dishList}
        shownDay={shownDay}
        recordFoodAction={recordFoodAction}
        recordDishAction={recordDishAction}
        recordNewDishAction={recordNewDishAction}
      />
      {day.entryList.length === EMPTY_LENGTH ? (
        <DayMessage copyKey="empty" />
      ) : (
        <DiaryEntryRows
          entryList={day.entryList}
          shownDay={shownDay}
          updateAction={updateAction}
          deleteAction={deleteAction}
        />
      )}
    </>
  );
};
