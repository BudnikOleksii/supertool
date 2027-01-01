import { sql } from 'drizzle-orm';
import { check, index, integer, numeric, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import { dishes } from './dishes';
import { recipeQuantityUnitEnum } from './enums';
import { users } from './users';

export const recipes = pgTable(
  'recipes',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    stepList: text('step_list').array().notNull(),
    yieldQuantity: numeric('yield_quantity', { precision: 8, scale: 2 }),
    yieldUnit: recipeQuantityUnitEnum('yield_unit'),
    calories: integer('calories'),
    dishId: text('dish_id')
      .unique()
      .references(() => dishes.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('recipes_yield_quantity_positive', sql`yield_quantity > 0`),
    check('recipes_yield_quantity_with_unit', sql`(yield_quantity is null) = (yield_unit is null)`),
    check(
      'recipes_calories_with_yield_and_dish',
      sql`calories is null or (yield_unit is not null and dish_id is not null)`,
    ),
    index('recipes_user_id_idx').on(table.userId),
  ],
);
