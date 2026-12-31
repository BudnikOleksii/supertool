import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

import { dishes } from './dishes';
import { dishMeasureEnum } from './enums';
import { users } from './users';

export const diaryEntries = pgTable(
  'diary_entries',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    date: date('date', { mode: 'string' }).notNull(),
    dishId: text('dish_id').references(() => dishes.id, { onDelete: 'set null' }),
    name: text('name'),
    measure: dishMeasureEnum('measure'),
    caloriesPerMeasure: integer('calories_per_measure'),
    quantity: numeric('quantity', { precision: 7, scale: 2 }),
    calories: integer('calories').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('diary_entries_calories_not_negative', sql`calories >= 0`),
    check('diary_entries_quantity_positive', sql`quantity > 0`),
    check(
      'diary_entries_dish_values_complete',
      sql`(measure is null and calories_per_measure is null and quantity is null and dish_id is null) or (measure is not null and calories_per_measure is not null and quantity is not null and name is not null)`,
    ),
    index('diary_entries_user_id_date_idx').on(table.userId, table.date),
    index('diary_entries_dish_id_idx').on(table.dishId),
  ],
);
