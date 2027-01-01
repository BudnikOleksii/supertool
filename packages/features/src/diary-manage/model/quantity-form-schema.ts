import { z } from 'zod';

import { DISH_MEASURE } from '@supertool/config/src/api-limits/dish';
import type { DishMeasure } from '@supertool/core/src/api-contract/types.gen';
import { replaceDecimalComma } from '@supertool/core/src/primitives/money/replace-decimal-comma';
import {
  checkAreGramsValid,
  checkArePortionsValid,
} from '@supertool/entities/src/quantity/model/check-quantity';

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
  [DISH_MEASURE.portion]: prepareSchema(checkArePortionsValid),
  [DISH_MEASURE.hundredGrams]: prepareSchema(checkAreGramsValid),
} as const satisfies Record<DishMeasure, ReturnType<typeof prepareSchema>>;

export type QuantityFormValues = z.infer<
  (typeof QUANTITY_FORM_SCHEMA_BY_MEASURE)[typeof DISH_MEASURE.portion]
>;
