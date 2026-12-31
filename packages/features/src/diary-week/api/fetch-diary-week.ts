import 'server-only';
import { cache } from 'react';

import type { DiaryWeekResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { toReadFailure } from '@supertool/lib/src/i18n-navigation/to-read-failure';

export type FetchDiaryWeekResult =
  | { status: 'success'; week: DiaryWeekResponseDto }
  | { status: 'error' };

const readWeek = async (
  foodDiaryApi: FoodDiaryApi,
  date: string | undefined,
): Promise<DiaryWeekResponseDto> => {
  if (date === undefined) {
    return foodDiaryApi.getCurrentWeek();
  }

  try {
    return await foodDiaryApi.getWeek(date);
  } catch (error) {
    if (error instanceof AppError && error.code === ErrorCode.ValidationError) {
      return foodDiaryApi.getCurrentWeek();
    }

    throw error;
  }
};

export const fetchDiaryWeek = cache(
  async (
    foodDiaryApi: FoodDiaryApi,
    date: string | undefined,
    locale: string,
  ): Promise<FetchDiaryWeekResult> => {
    try {
      return { status: 'success', week: await readWeek(foodDiaryApi, date) };
    } catch (error) {
      return toReadFailure(error, locale);
    }
  },
);
