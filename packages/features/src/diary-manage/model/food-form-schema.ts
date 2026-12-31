import { z } from 'zod';

import {
  DIARY_FOOD_MAX_CALORIES,
  DIARY_FOOD_MIN_CALORIES,
} from '@supertool/config/src/api-limits/food-diary';
import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';

import { prepareCaloriesSchema } from './prepare-calories-schema';

export const foodFormSchema = z.object({
  calories: prepareCaloriesSchema({
    min: DIARY_FOOD_MIN_CALORIES,
    max: DIARY_FOOD_MAX_CALORIES,
    requiredKey: 'caloriesRequired',
  }),
  name: z.string('nameTooLong').trim().max(NAME_MAX_LENGTH, 'nameTooLong'),
});

export type FoodFormValues = z.infer<typeof foodFormSchema>;
