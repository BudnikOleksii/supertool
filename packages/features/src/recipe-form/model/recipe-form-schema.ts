import { z } from 'zod';

import { DISH_MEASURE_LIST } from '@supertool/config/src/api-limits/dish';
import {
  RECIPE_MAX_INGREDIENTS,
  RECIPE_MAX_STEPS,
  RECIPE_QUANTITY_UNIT,
  RECIPE_QUANTITY_UNIT_LIST,
  RECIPE_STEP_MAX_LENGTH,
} from '@supertool/config/src/api-limits/recipe';
import type { RecipeQuantityUnit } from '@supertool/config/src/api-limits/recipe';
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';
import { replaceDecimalComma } from '@supertool/core/src/primitives/money/replace-decimal-comma';
import {
  checkAreGramsValid,
  checkArePortionsValid,
} from '@supertool/entities/src/quantity/model/check-quantity';

import { checkHasContent, checkIsIngredientEmpty } from './check-is-item-empty';
import { checkIsYieldValid } from './check-is-yield-valid';

const QUANTITY_CHECK_BY_UNIT: Readonly<Record<RecipeQuantityUnit, (value: string) => boolean>> = {
  [RECIPE_QUANTITY_UNIT.grams]: checkAreGramsValid,
  [RECIPE_QUANTITY_UNIT.portions]: checkArePortionsValid,
};

const linkSchema = z.object({
  dishId: z.string().nullable(),
  measure: z.enum(DISH_MEASURE_LIST),
  caloriesPerMeasure: z.number(),
});

export const ingredientSchema = z
  .object({
    ingredientId: z.string().nullable(),
    name: z.string().trim().max(NAME_MAX_LENGTH, 'nameTooLong'),
    quantity: z.string().trim().transform(replaceDecimalComma),
    unit: z.enum(RECIPE_QUANTITY_UNIT_LIST),
    link: linkSchema.nullable(),
  })
  .refine((ingredient) => ingredient.name !== '' || checkIsIngredientEmpty(ingredient), {
    path: ['name'],
    error: 'nameRequired',
  })
  .refine(({ quantity, unit }) => quantity === '' || QUANTITY_CHECK_BY_UNIT[unit](quantity), {
    path: ['quantity'],
    error: 'quantityInvalid',
    when: () => true,
  });

export const yieldSchema = z
  .object({
    quantity: z.string().trim().transform(replaceDecimalComma),
    unit: z.enum(RECIPE_QUANTITY_UNIT_LIST),
  })
  .refine(({ quantity, unit }) => quantity === '' || checkIsYieldValid(quantity, unit), {
    path: ['quantity'],
    error: 'yieldInvalid',
  });

const stepSchema = z.object({
  text: z.string().trim().max(RECIPE_STEP_MAX_LENGTH, 'stepTooLong'),
});

export const recipeFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(NAME_MIN_LENGTH, 'nameRequired')
      .max(NAME_MAX_LENGTH, 'nameTooLong'),
    ingredientList: z.array(ingredientSchema).max(RECIPE_MAX_INGREDIENTS),
    stepList: z.array(stepSchema).max(RECIPE_MAX_STEPS),
    yield: yieldSchema,
  })
  .refine(checkHasContent, { path: ['ingredientList'], error: 'contentRequired' });

export type RecipeFormValues = z.infer<typeof recipeFormSchema>;

export type IngredientValues = RecipeFormValues['ingredientList'][number];
