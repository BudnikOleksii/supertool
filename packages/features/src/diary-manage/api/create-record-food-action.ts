import 'server-only';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';

import type { ChangeDiaryResult } from '../model/change-diary-result';
import type { FoodFormValues } from '../model/food-form-schema';
import type { ShownDay } from '../model/shown-day';

import { buildFoodBody } from '../model/build-entry-body';
import { changeDiary } from './change-diary/change-diary';

export interface RecordFoodInput {
  values: FoodFormValues;
  shownDay: ShownDay;
}

export const createRecordFoodAction =
  ({ backendApi: { foodDiary } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ values, shownDay }: RecordFoodInput): Promise<ChangeDiaryResult> => {
    const body = buildFoodBody(values);

    if (body === null) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    return changeDiary({
      foodDiaryApi: foodDiary,
      shownDay,
      request: async () => foodDiary.createEntry({ date: shownDay.date, ...body }),
    });
  };

export type RecordFoodAction = ReturnType<typeof createRecordFoodAction>;
