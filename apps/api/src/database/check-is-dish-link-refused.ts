import { DrizzleQueryError } from 'drizzle-orm';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { DatabaseError } from 'pg';

import { diaryEntries } from './schemas/diary-entries';
import { dishes } from './schemas/dishes';

const FOREIGN_KEY_SQL_STATE = '23503';

const DISH_CONSTRAINT_SET: ReadonlySet<string | undefined> = new Set(
  getTableConfig(diaryEntries)
    .foreignKeys.filter((foreignKey) => foreignKey.reference().foreignTable === dishes)
    .map((foreignKey) => foreignKey.getName()),
);

export const checkIsDishLinkRefused = (error: unknown): boolean =>
  error instanceof DrizzleQueryError &&
  error.cause instanceof DatabaseError &&
  error.cause.code === FOREIGN_KEY_SQL_STATE &&
  DISH_CONSTRAINT_SET.has(error.cause.constraint);
