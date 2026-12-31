import { z } from 'zod';

import {
  DISH_MAX_CALORIES,
  DISH_MEASURE_LIST,
  DISH_MIN_CALORIES,
} from '@supertool/config/src/api-limits/dish';
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';

const WHOLE_NUMBER_PATTERN = /^\d+$/u;
const EMPTY_LENGTH = 0;

const checkAreCaloriesValid = (value: string): boolean =>
  WHOLE_NUMBER_PATTERN.test(value) &&
  Number(value) >= DISH_MIN_CALORIES &&
  Number(value) <= DISH_MAX_CALORIES;

export const dishFormSchema = z.object({
  name: z
    .string('nameRequired')
    .trim()
    .min(NAME_MIN_LENGTH, 'nameRequired')
    .max(NAME_MAX_LENGTH, 'nameTooLong'),
  measure: z.enum(DISH_MEASURE_LIST),
  calories: z
    .string('caloriesRequired')
    .trim()
    .refine((value) => value.length > EMPTY_LENGTH, { error: 'caloriesRequired', abort: true })
    .refine(checkAreCaloriesValid, 'caloriesInvalid'),
});

export type DishFormValues = z.infer<typeof dishFormSchema>;
