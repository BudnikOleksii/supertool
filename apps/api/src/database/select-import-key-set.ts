import { and, eq, isNotNull } from 'drizzle-orm';

import type { DatabaseExecutor } from './database.types';

import { transactions } from './schemas/transactions';

interface SelectImportKeySetOptions {
  db: DatabaseExecutor;
  userId: string;
}

export const selectImportKeySet = async ({
  db,
  userId,
}: SelectImportKeySetOptions): Promise<Set<string>> => {
  const rowList = await db
    .select({ importKey: transactions.importKey })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), isNotNull(transactions.importKey)));

  return new Set(rowList.flatMap(({ importKey }) => (importKey === null ? [] : [importKey])));
};
