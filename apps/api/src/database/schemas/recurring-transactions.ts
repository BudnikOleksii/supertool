import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

import { recurrenceIntervalEnum, transactionTypeEnum } from './enums';
import { transactionCategories } from './transaction-categories';
import { users } from './users';

export const recurringTransactions = pgTable(
  'recurring_transactions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    categoryId: text('category_id').notNull(),
    type: transactionTypeEnum('type').notNull(),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    currency: text('currency').notNull(),
    note: text('note').notNull().default(''),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    interval: recurrenceIntervalEnum('interval').notNull(),
    step: integer('step').notNull(),
    endDate: date('end_date', { mode: 'string' }),
    lastDate: date('last_date', { mode: 'string' }),
    lastCreatedDate: date('last_created_date', { mode: 'string' }),
    isPaused: boolean('is_paused').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.userId, table.categoryId],
      foreignColumns: [transactionCategories.userId, transactionCategories.id],
    }).onDelete('restrict'),
    check('recurring_transactions_amount_positive', sql`amount > 0`),
    check('recurring_transactions_step_range', sql`step between 1 and 99`),
    check('recurring_transactions_date_range', sql`end_date >= start_date`),
    check(
      'recurring_transactions_last_date',
      sql`(end_date is null) = (last_date is null) and last_date between start_date and end_date`,
    ),
    index('recurring_transactions_user_id_category_id_idx').on(table.userId, table.categoryId),
  ],
);
