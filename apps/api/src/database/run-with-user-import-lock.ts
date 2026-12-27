import { DrizzleQueryError, sql } from 'drizzle-orm';
import { DatabaseError } from 'pg';

import type { Database, DatabaseTransaction } from './database.types';

const LOCK_TIMEOUT_SQL_STATE = '55P03';

interface RunWithUserImportLockOptions<Result> {
  db: Database;
  userId: string;
  run: (tx: DatabaseTransaction) => Promise<Result>;
}

const checkIsLockTimeout = (error: unknown): boolean =>
  error instanceof DrizzleQueryError &&
  error.cause instanceof DatabaseError &&
  error.cause.code === LOCK_TIMEOUT_SQL_STATE;

const takeUserImportLock = async (tx: DatabaseTransaction, userId: string): Promise<void> => {
  await tx.execute(sql`set local lock_timeout = '1s'`);
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended('transaction-import:' || ${userId}::text, 0))`,
  );
  await tx.execute(sql`set local lock_timeout to default`);
};

export const runWithUserImportLock = async <Result>({
  db,
  userId,
  run,
}: RunWithUserImportLockOptions<Result>): Promise<Result> => {
  let isLockTaken = false;

  try {
    return await db.transaction(async (tx) => {
      await takeUserImportLock(tx, userId);
      isLockTaken = true;

      return run(tx);
    });
  } catch (error) {
    if (isLockTaken || !checkIsLockTimeout(error)) {
      throw error;
    }
  }

  return runWithUserImportLock({ db, userId, run });
};
