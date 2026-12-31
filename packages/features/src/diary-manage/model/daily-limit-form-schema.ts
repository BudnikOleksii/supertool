import { z } from 'zod';

import {
  DAILY_LIMIT_MAX_CALORIES,
  DAILY_LIMIT_MIN_CALORIES,
} from '@supertool/config/src/api-limits/food-diary';

import { prepareCaloriesSchema } from './prepare-calories-schema';

export const dailyLimitFormSchema = z.object({
  calories: prepareCaloriesSchema({
    min: DAILY_LIMIT_MIN_CALORIES,
    max: DAILY_LIMIT_MAX_CALORIES,
    requiredKey: 'limitRequired',
  }),
});

export type DailyLimitFormValues = z.infer<typeof dailyLimitFormSchema>;
