import { z } from 'zod';

import { DISH_MEASURE } from '@supertool/config/src/api-limits/dish';
import {
  DIARY_MAX_GRAMS,
  DIARY_MAX_PORTIONS,
  DIARY_MIN_GRAMS,
  DIARY_MIN_PORTIONS,
  DIARY_PORTIONS_MAX_DECIMALS,
} from '@supertool/config/src/api-limits/food-diary';
import type { DishMeasure } from '@supertool/core/src/api-contract/types.gen';
import { replaceDecimalComma } from '@supertool/core/src/primitives/money/replace-decimal-comma';

const PORTIONS_PATTERN = new RegExp(
  String.raw`^\d+(?:\.\d{1,${DIARY_PORTIONS_MAX_DECIMALS}})?$`,
  'u',
);
const GRAMS_PATTERN = /^\d+$/u;
const EMPTY_LENGTH = 0;

const prepareSchema = (checkIsValid: (value: string) => boolean) =>
  z.object({
    quantity: z
      .string('quantityRequired')
      .trim()
      .transform(replaceDecimalComma)
      .refine((value) => value.length > EMPTY_LENGTH, { error: 'quantityRequired', abort: true })
      .refine(checkIsValid, 'quantityInvalid'),
  });

export const QUANTITY_FORM_SCHEMA_BY_MEASURE = {
  [DISH_MEASURE.portion]: prepareSchema(
    (value) =>
      PORTIONS_PATTERN.test(value) &&
      Number(value) >= DIARY_MIN_PORTIONS &&
      Number(value) <= DIARY_MAX_PORTIONS,
  ),
  [DISH_MEASURE.hundredGrams]: prepareSchema(
    (value) =>
      GRAMS_PATTERN.test(value) &&
      Number(value) >= DIARY_MIN_GRAMS &&
      Number(value) <= DIARY_MAX_GRAMS,
  ),
} as const satisfies Record<DishMeasure, ReturnType<typeof prepareSchema>>;

export type QuantityFormValues = z.infer<
  (typeof QUANTITY_FORM_SCHEMA_BY_MEASURE)[typeof DISH_MEASURE.portion]
>;
