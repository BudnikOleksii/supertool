import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { DishMeasure } from '@supertool/core/src/api-contract/types.gen';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { ChangeDiaryResult } from '../model/change-diary-result';
import type { QuantityFormValues } from '../model/quantity-form-schema';
import type { ShownDay } from '../model/shown-day';

import { buildQuantityBody } from '../model/build-entry-body';
import { changeDiary } from './change-diary/change-diary';

export interface RecordDishInput {
  dishId: string;
  measure: DishMeasure;
  values: QuantityFormValues;
  shownDay: ShownDay;
}

export const createRecordDishAction =
  ({ backendApi: { foodDiary } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ dishId, measure, values, shownDay }: RecordDishInput): Promise<ChangeDiaryResult> => {
    const body = buildQuantityBody(measure, values);

    if (body === null) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    const result = await changeDiary({
      foodDiaryApi: foodDiary,
      shownDay,
      request: async () => foodDiary.createEntry({ date: shownDay.date, dishId, ...body }),
    });

    if (result.status === 'error' && result.code === ErrorCode.NotFound) {
      revalidatePath(ROUTES.diary);
    }

    return result;
  };

export type RecordDishAction = ReturnType<typeof createRecordDishAction>;
