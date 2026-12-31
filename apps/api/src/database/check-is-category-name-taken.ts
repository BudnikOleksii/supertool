import { DrizzleQueryError } from 'drizzle-orm';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { DatabaseError } from 'pg';

import { transactionCategories } from './schemas/transaction-categories';

const UNIQUE_SQL_STATE = '23505';

const NAME_CONSTRAINT_SET: ReadonlySet<string | undefined> = new Set(
  getTableConfig(transactionCategories)
    .uniqueConstraints.filter(({ columns }) =>
      columns.some((column) => column.name === transactionCategories.name.name),
    )
    .map((constraint) => constraint.getName()),
);

export const checkIsCategoryNameTaken = (error: unknown): boolean =>
  error instanceof DrizzleQueryError &&
  error.cause instanceof DatabaseError &&
  error.cause.code === UNIQUE_SQL_STATE &&
  NAME_CONSTRAINT_SET.has(error.cause.constraint);
