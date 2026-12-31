import { z } from 'zod';

import {
  DAILY_LIMIT_MAX_CALORIES,
  DAILY_LIMIT_MIN_CALORIES,
} from '@supertool/config/src/api-limits/food-diary';

const WHOLE_NUMBER_PATTERN = /^\d+$/u;
const EMPTY_LENGTH = 0;

const checkIsLimitValid = (value: string): boolean =>
  WHOLE_NUMBER_PATTERN.test(value) &&
  Number(value) >= DAILY_LIMIT_MIN_CALORIES &&
  Number(value) <= DAILY_LIMIT_MAX_CALORIES;

export const dailyLimitFormSchema = z.object({
  calories: z
    .string('limitRequired')
    .trim()
    .refine((value) => value.length > EMPTY_LENGTH, { error: 'limitRequired', abort: true })
    .refine(checkIsLimitValid, 'caloriesInvalid'),
});

export type DailyLimitFormValues = z.infer<typeof dailyLimitFormSchema>;
