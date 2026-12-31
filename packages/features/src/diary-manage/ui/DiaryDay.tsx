import type { FC } from 'react';

import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';

import type { DeleteEntryAction } from '../api/create-delete-entry-action';
import type { RecordFoodAction } from '../api/create-record-food-action';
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
  date: string | undefined;
  locale: string;
  recordAction: RecordFoodAction;
  updateAction: UpdateEntryAction;
  deleteAction: DeleteEntryAction;
}

export const DiaryDay: FC<Props> = async ({
  foodDiaryApi,
  date,
  locale,
  recordAction,
  updateAction,
  deleteAction,
}) => {
  const result = await fetchDiaryDay(foodDiaryApi, date, locale);

  if (result.status === 'error') {
    return <DayMessage copyKey="error" />;
  }

  const { day, todayDate } = result;
  const shownDay = { date: day.date, isInAddress: day.date === date };

  return (
    <>
      <DayNavigation date={day.date} todayDate={todayDate} />
      <DaySummary date={day.date} isToday={day.isToday} calories={day.calories} />
      <RecordFoodForm shownDay={shownDay} recordAction={recordAction} />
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
