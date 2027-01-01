import type { AnyPgColumn } from 'drizzle-orm/pg-core';

import { sql } from 'drizzle-orm';
import { check, index, numeric, pgTable, text, timestamp, unique } from 'drizzle-orm/pg-core';

import { transactionTypeEnum } from './enums';
import { users } from './users';

export const transactionCategories = pgTable(
  'transaction_categories',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: transactionTypeEnum('type').notNull(),
    parentId: text('parent_id').references((): AnyPgColumn => transactionCategories.id, {
      onDelete: 'restrict',
    }),
    monthlyLimitAmount: numeric('monthly_limit_amount', { precision: 14, scale: 2 }),
    monthlyLimitCurrency: text('monthly_limit_currency'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('transaction_categories_monthly_limit_positive', sql`monthly_limit_amount > 0`),
    check(
      'transaction_categories_monthly_limit_with_currency',
      sql`(monthly_limit_amount is null) = (monthly_limit_currency is null)`,
    ),
    check(
      'transaction_categories_monthly_limit_main_expense',
      sql`monthly_limit_amount is null or (type = 'expense' and parent_id is null)`,
    ),
    unique('transaction_categories_user_id_name_type_parent_id_unique')
      .on(table.userId, table.name, table.type, table.parentId)
      .nullsNotDistinct(),
    index('transaction_categories_user_id_idx').on(table.userId),
    index('transaction_categories_parent_id_idx').on(table.parentId),
    unique('transaction_categories_user_id_id_unique').on(table.userId, table.id),
  ],
);
