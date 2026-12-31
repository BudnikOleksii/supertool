import 'server-only';
import { cache } from 'react';

import type { DiaryDayResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export type FetchDiaryDayResult =
  | { status: 'success'; day: DiaryDayResponseDto; todayDate: string }
  | { status: 'error' };

const readDayOrNull = async (
  foodDiaryApi: FoodDiaryApi,
  date: string,
): Promise<DiaryDayResponseDto | null> => {
  try {
    return await foodDiaryApi.getDay(date);
  } catch (error) {
    if (error instanceof AppError && error.code === ErrorCode.ValidationError) {
      return null;
    }

    throw error;
  }
};

export const fetchDiaryDay = cache(
  async (
    foodDiaryApi: FoodDiaryApi,
    date: string | undefined,
    locale: string,
  ): Promise<FetchDiaryDayResult> => {
    try {
      const [today, day] = await Promise.all([
        foodDiaryApi.getToday(),
        date === undefined ? null : readDayOrNull(foodDiaryApi, date),
      ]);

      return { status: 'success', day: day ?? today, todayDate: today.date };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
