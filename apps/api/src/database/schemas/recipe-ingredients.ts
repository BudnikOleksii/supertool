import { sql } from 'drizzle-orm';
import { check, integer, numeric, pgTable, text, unique } from 'drizzle-orm/pg-core';

import { recipeQuantityUnitEnum } from './enums';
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
  },
  (table) => [
    check('recipe_ingredients_quantity_positive', sql`quantity > 0`),
    check('recipe_ingredients_quantity_with_unit', sql`(quantity is null) = (unit is null)`),
    unique('recipe_ingredients_recipe_id_position_unique').on(table.recipeId, table.position),
  ],
);
