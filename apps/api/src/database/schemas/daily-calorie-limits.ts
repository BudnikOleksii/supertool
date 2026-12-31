import { sql } from 'drizzle-orm';
import { check, date, integer, pgTable, text, timestamp, unique } from 'drizzle-orm/pg-core';

import { users } from './users';

export const dailyCalorieLimits = pgTable(
  'daily_calorie_limits',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    calories: integer('calories').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('daily_calorie_limits_calories_positive', sql`calories > 0`),
    unique('daily_calorie_limits_user_id_start_date_unique').on(table.userId, table.startDate),
  ],
);
