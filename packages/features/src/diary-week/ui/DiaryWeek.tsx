import type { FC } from 'react';

import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';

import { fetchDiaryWeek } from '../api/fetch-diary-week';
import { WeekError } from './diary-week/WeekError';
import { WeekRange } from './diary-week/WeekRange';
import { WeekDays } from './WeekDays';
import { WeekNavigation } from './WeekNavigation';

const FIRST_INDEX = 0;
const LAST_INDEX = -1;

interface Props {
  foodDiaryApi: FoodDiaryApi;
  date: string | undefined;
  locale: string;
}

export const DiaryWeek: FC<Props> = async ({ foodDiaryApi, date, locale }) => {
  const result = await fetchDiaryWeek(foodDiaryApi, date, locale);

  if (result.status === 'error') {
    return <WeekError />;
  }

  const { dayList, todayDate } = result.week;
  const dateFrom = dayList.at(FIRST_INDEX)?.date ?? todayDate;
  const dateTo = dayList.at(LAST_INDEX)?.date ?? todayDate;

  return (
    <>
      <WeekNavigation dateFrom={dateFrom} dateTo={dateTo} todayDate={todayDate} />
      <WeekRange dateFrom={dateFrom} dateTo={dateTo} />
      <WeekDays dayList={dayList} />
    </>
  );
};
