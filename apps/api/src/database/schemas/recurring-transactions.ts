import { sql } from 'drizzle-orm';
import {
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
    lastCreatedDate: date('last_created_date', { mode: 'string' }),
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
    index('recurring_transactions_user_id_category_id_idx').on(table.userId, table.categoryId),
  ],
);
