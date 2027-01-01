import { sql } from 'drizzle-orm';
import { check, index, integer, numeric, pgTable, text, unique } from 'drizzle-orm/pg-core';

import { dishes } from './dishes';
import { dishMeasureEnum, recipeQuantityUnitEnum } from './enums';
import { recipes } from './recipes';

export const recipeIngredients = pgTable(
  'recipe_ingredients',
  {
    id: text('id').primaryKey(),
    recipeId: text('recipe_id')
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    name: text('name').notNull(),
    quantity: numeric('quantity', { precision: 7, scale: 2 }),
    unit: recipeQuantityUnitEnum('unit'),
    dishId: text('dish_id').references(() => dishes.id, { onDelete: 'set null' }),
    measure: dishMeasureEnum('measure'),
    caloriesPerMeasure: integer('calories_per_measure'),
  },
  (table) => [
    check('recipe_ingredients_quantity_positive', sql`quantity > 0`),
    check('recipe_ingredients_quantity_with_unit', sql`(quantity is null) = (unit is null)`),
    check(
      'recipe_ingredients_dish_values_complete',
      sql`(measure is null) = (calories_per_measure is null) and (dish_id is null or measure is not null)`,
    ),
    check(
      'recipe_ingredients_unit_of_measure',
      sql`unit is null or measure is null or (unit = 'portions') = (measure = 'portion')`,
    ),
    index('recipe_ingredients_dish_id_idx').on(table.dishId),
    unique('recipe_ingredients_recipe_id_position_unique').on(table.recipeId, table.position),
  ],
);
