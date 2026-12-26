import { aliasedTable, count, eq, isNotNull, isNull, ne } from 'drizzle-orm';
import { Pool } from 'pg';

import type { DatabaseExecutor } from './database.types';

import { findKeyParentName } from '../shared/transaction-import/find-key-parent-name';
import { createDatabase } from './create-database';
import { transactionCategories } from './schemas/transaction-categories';
import { transactions } from './schemas/transactions';

interface CountWrongLinksOptions {
  databaseUrl: string;
}

interface WrongLinkCounts {
  otherTypeCount: number;
  otherParentCount: number;
  unprovenCount: number;
}

type ParentLinkCounts = Pick<WrongLinkCounts, 'otherParentCount' | 'unprovenCount'>;

const parentCategories = aliasedTable(transactionCategories, 'parent_categories');

const countOtherTypeLinks = async (db: DatabaseExecutor): Promise<number> => {
  const [row] = await db
    .select({ total: count() })
    .from(transactions)
    .innerJoin(transactionCategories, eq(transactions.categoryId, transactionCategories.id))
    .where(ne(transactions.type, transactionCategories.type));

  return row?.total ?? 0;
};

const selectMainCategoryNamesByUserId = async (
  db: DatabaseExecutor,
): Promise<Map<string, string[]>> => {
  const rowList = await db
    .select({ userId: transactionCategories.userId, name: transactionCategories.name })
    .from(transactionCategories)
    .where(isNull(transactionCategories.parentId));

  const nameListByUserId = new Map<string, string[]>();
  rowList.forEach(({ userId, name }) => {
    const nameList = nameListByUserId.get(userId) ?? [];
    nameList.push(name);
    nameListByUserId.set(userId, nameList);
  });

  return nameListByUserId;
};

const countParentLinks = async (db: DatabaseExecutor): Promise<ParentLinkCounts> => {
  const mainCategoryNamesByUserId = await selectMainCategoryNamesByUserId(db);
  const linkList = await db
    .select({
      userId: transactions.userId,
      importKey: transactions.importKey,
      date: transactions.date,
      type: transactions.type,
      amount: transactions.amount,
      currency: transactions.currency,
      subcategoryName: transactionCategories.name,
      currentParentName: parentCategories.name,
      currentParentType: parentCategories.type,
    })
    .from(transactions)
    .innerJoin(transactionCategories, eq(transactions.categoryId, transactionCategories.id))
    .innerJoin(parentCategories, eq(transactionCategories.parentId, parentCategories.id))
    .where(isNotNull(transactions.importKey));

  const counts: ParentLinkCounts = { otherParentCount: 0, unprovenCount: 0 };
  linkList.forEach(({ userId, importKey, currentParentType, ...link }) => {
    if (importKey === null) {
      return;
    }

    const keyParentName = findKeyParentName({
      ...link,
      importKey,
      parentNameList: mainCategoryNamesByUserId.get(userId) ?? [],
    });

    if (keyParentName === undefined) {
      counts.unprovenCount += 1;
    } else if (keyParentName !== link.currentParentName || currentParentType !== link.type) {
      counts.otherParentCount += 1;
    }
  });

  return counts;
};

export const countWrongLinks = async ({
  databaseUrl,
}: CountWrongLinksOptions): Promise<WrongLinkCounts> => {
  const pool = new Pool({ connectionString: databaseUrl });

  try {
    return await createDatabase(pool).transaction(
      async (tx) => ({
        otherTypeCount: await countOtherTypeLinks(tx),
        ...(await countParentLinks(tx)),
      }),
      { accessMode: 'read only', isolationLevel: 'repeatable read' },
    );
  } finally {
    await pool.end();
  }
};
