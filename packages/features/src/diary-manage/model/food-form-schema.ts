import { z } from 'zod';

import {
  DIARY_FOOD_MAX_CALORIES,
  DIARY_FOOD_MIN_CALORIES,
} from '@supertool/config/src/api-limits/food-diary';
import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';

const WHOLE_NUMBER_PATTERN = /^\d+$/u;
const EMPTY_LENGTH = 0;

const checkAreCaloriesValid = (value: string): boolean =>
  WHOLE_NUMBER_PATTERN.test(value) &&
  Number(value) >= DIARY_FOOD_MIN_CALORIES &&
  Number(value) <= DIARY_FOOD_MAX_CALORIES;

export const foodFormSchema = z.object({
  calories: z
    .string('caloriesRequired')
    .trim()
    .refine((value) => value.length > EMPTY_LENGTH, { error: 'caloriesRequired', abort: true })
    .refine(checkAreCaloriesValid, 'caloriesInvalid'),
  name: z.string('nameTooLong').trim().max(NAME_MAX_LENGTH, 'nameTooLong'),
});

export type FoodFormValues = z.infer<typeof foodFormSchema>;
