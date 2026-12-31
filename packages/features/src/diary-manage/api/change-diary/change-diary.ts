import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { AppError } from '@supertool/core/src/app-error/app-error';
import type { FoodDiaryApi } from '@supertool/core/src/ports/backend-api';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { ChangeDiaryResult } from '../../model/change-diary-result';
import type { ShownDay } from '../../model/shown-day';

interface ChangeDiaryParams {
  foodDiaryApi: FoodDiaryApi;
  shownDay: ShownDay;
  request: () => Promise<unknown>;
}

const checkIsDayOver = async (
  foodDiaryApi: FoodDiaryApi,
  { date, isInAddress }: ShownDay,
): Promise<boolean> => {
  if (isInAddress) {
    return false;
  }

  try {
    const today = await foodDiaryApi.getToday();

    return today.date !== date;
  } catch (error) {
    if (error instanceof AppError) {
      return false;
    }

    throw error;
  }
};

export const changeDiary = async ({
  foodDiaryApi,
  shownDay,
  request,
}: ChangeDiaryParams): Promise<ChangeDiaryResult> => {
  try {
    await request();
  } catch (error) {
    return toActionState(error);
  }

  revalidatePath(ROUTES.diary);

  return { status: 'success', isDayOver: await checkIsDayOver(foodDiaryApi, shownDay) };
};
