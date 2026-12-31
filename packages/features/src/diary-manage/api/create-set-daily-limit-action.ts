import 'server-only';
import { revalidatePath } from 'next/cache';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { ChangeDiaryResult } from '../model/change-diary-result';
import type { DailyLimitFormValues } from '../model/daily-limit-form-schema';

import { dailyLimitFormSchema } from '../model/daily-limit-form-schema';

export interface SetDailyLimitInput {
  values: DailyLimitFormValues;
  shownDate: string;
}

export const createSetDailyLimitAction =
  ({ backendApi: { foodDiary } }: Pick<ServerPorts, 'backendApi'>) =>
  async ({ values, shownDate }: SetDailyLimitInput): Promise<ChangeDiaryResult> => {
    const parsed = dailyLimitFormSchema.safeParse(values);

    if (!parsed.success) {
      return { status: 'error', code: ErrorCode.ValidationError };
    }

    try {
      const { startDate } = await foodDiary.setDailyLimit({
        calories: Number(parsed.data.calories),
      });

      revalidatePath(ROUTES.diary);

      return { status: 'success', isDayOver: startDate !== shownDate };
    } catch (error) {
      return toActionState(error);
    }
  };

export type SetDailyLimitAction = ReturnType<typeof createSetDailyLimitAction>;
