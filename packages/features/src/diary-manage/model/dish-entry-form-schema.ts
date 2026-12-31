import { z } from 'zod';

import type { DishMeasure } from '@supertool/core/src/api-contract/types.gen';

import { QUANTITY_FORM_SCHEMA_BY_MEASURE } from './quantity-form-schema';

export interface DishEntryFormValues {
  dishId: string;
  quantity: string;
}

const noDishSchema = z.object({
  dishId: z.string().refine(() => false, 'dishRequired'),
  quantity: z.string(),
});

export const prepareDishEntryFormSchema = (measure: DishMeasure | undefined) =>
  measure === undefined
    ? noDishSchema
    : z.object({
        dishId: z.string(),
        quantity: QUANTITY_FORM_SCHEMA_BY_MEASURE[measure].shape.quantity,
      });
