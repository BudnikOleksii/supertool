import { DIARY_MIN_DATE } from '@supertool/config/src/api-limits/food-diary';

import type { DailyLimitResponseDto } from './dtos/daily-limit-response.dto';
import type { DiaryDayResponseDto } from './dtos/diary-day-response.dto';
import type { DiaryEntryResponseDto } from './dtos/diary-entry-response.dto';
import type { DiaryWeekDayResponseDto } from './dtos/diary-week-response.dto';

export interface DiaryRecords {
  entryList: DiaryEntryResponseDto[];
  newestFirstLimitList: DailyLimitResponseDto[];
}

interface BuildDayParams extends DiaryRecords {
  date: string;
  today: string;
}

export const buildDay = ({
  date,
  today,
  entryList,
  newestFirstLimitList,
}: BuildDayParams): DiaryDayResponseDto => {
  const dayEntryList = entryList.filter((entry) => entry.date === date);
  const limit = newestFirstLimitList.find(({ startDate }) => startDate <= date);

  return {
    date,
    isToday: date === today,
    entryList: dayEntryList,
    calories: dayEntryList.reduce((total, { calories }) => total + calories, 0),
    dailyLimit: limit?.calories ?? null,
  };
};

export const buildWeekDay = (params: BuildDayParams): DiaryWeekDayResponseDto => {
  const { entryList, ...day } = buildDay(params);

  return {
    ...day,
    isOpen: day.date >= DIARY_MIN_DATE && day.date <= params.today,
    entryCount: entryList.length,
  };
};
