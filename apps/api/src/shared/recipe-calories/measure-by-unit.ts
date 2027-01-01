import { DISH_MEASURE } from '@supertool/config/src/api-limits/dish';
import type { DishMeasure } from '@supertool/config/src/api-limits/dish';
import { RECIPE_QUANTITY_UNIT } from '@supertool/config/src/api-limits/recipe';
import type { RecipeQuantityUnit } from '@supertool/config/src/api-limits/recipe';

export const MEASURE_BY_UNIT: Readonly<Record<RecipeQuantityUnit, DishMeasure>> = {
  [RECIPE_QUANTITY_UNIT.grams]: DISH_MEASURE.hundredGrams,
  [RECIPE_QUANTITY_UNIT.portions]: DISH_MEASURE.portion,
};
