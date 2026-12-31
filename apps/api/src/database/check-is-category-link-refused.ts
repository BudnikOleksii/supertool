import { DrizzleQueryError } from 'drizzle-orm';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { DatabaseError } from 'pg';

import { recurringTransactions } from './schemas/recurring-transactions';
import { transactionCategories } from './schemas/transaction-categories';
import { transactions } from './schemas/transactions';

const FOREIGN_KEY_SQL_STATE = '23503';
const POSTGRES_NAME_MAX_LENGTH = 63;

const CATEGORY_CONSTRAINT_SET: ReadonlySet<string | undefined> = new Set(
  [transactionCategories, transactions, recurringTransactions]
    .flatMap((table) => getTableConfig(table).foreignKeys)
    .filter((foreignKey) => foreignKey.reference().foreignTable === transactionCategories)
    .map((foreignKey) => foreignKey.getName().slice(0, POSTGRES_NAME_MAX_LENGTH)),
);

export const checkIsCategoryLinkRefused = (error: unknown): boolean =>
  error instanceof DrizzleQueryError &&
  error.cause instanceof DatabaseError &&
  error.cause.code === FOREIGN_KEY_SQL_STATE &&
  CATEGORY_CONSTRAINT_SET.has(error.cause.constraint);
