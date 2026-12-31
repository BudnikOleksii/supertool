import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import { dishMeasureEnum } from './enums';
import { users } from './users';

export const dishes = pgTable(
  'dishes',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    measure: dishMeasureEnum('measure').notNull(),
    calories: integer('calories').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('dishes_calories_range', sql`calories between 0 and 10000`),
    index('dishes_user_id_idx').on(table.userId),
  ],
);
