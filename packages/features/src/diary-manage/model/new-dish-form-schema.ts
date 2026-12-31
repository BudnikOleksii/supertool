import { z } from 'zod';

import { DISH_MEASURE } from '@supertool/config/src/api-limits/dish';
import { dishFormSchema } from '@supertool/entities/src/dish/model/dish-form-schema';

import { QUANTITY_FORM_SCHEMA_BY_MEASURE } from './quantity-form-schema';

const { portion, hundredGrams } = DISH_MEASURE;

export const newDishFormSchema = z.discriminatedUnion('measure', [
  dishFormSchema.extend({
    measure: z.literal(portion),
    quantity: QUANTITY_FORM_SCHEMA_BY_MEASURE[portion].shape.quantity,
  }),
  dishFormSchema.extend({
    measure: z.literal(hundredGrams),
    quantity: QUANTITY_FORM_SCHEMA_BY_MEASURE[hundredGrams].shape.quantity,
  }),
]);

export type NewDishFormValues = z.infer<typeof newDishFormSchema>;
