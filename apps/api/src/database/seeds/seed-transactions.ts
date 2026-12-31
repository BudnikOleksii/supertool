import type { Logger } from 'pino';

import { eq } from 'drizzle-orm';

import type { PlannedRow } from '../../shared/transaction-import/plan-import';
import type {
  CategoryHierarchy,
  CheckImportResult,
  ImportResult,
  SeedReport,
  SeedSourceRecord,
} from '../../shared/transaction-import/seed.types';
import type { Database, DatabaseExecutor } from '../database.types';

import { ImportCategoryMissingError } from '../../shared/errors/import-category-missing-error';
import {
  buildMainCategoryKey,
  buildSubcategoryKey,
} from '../../shared/transaction-import/category-key';
import { convertAmountToString } from '../../shared/transaction-import/convert-amount';
import { deriveCategoryHierarchy } from '../../shared/transaction-import/derive-category-hierarchy';
import { findNearDuplicateCategories } from '../../shared/transaction-import/find-near-duplicate-categories';
import { normalizeTransactionType } from '../../shared/transaction-import/normalize-transaction-type';
import { parseSeedDate } from '../../shared/transaction-import/parse-seed-date';
import { planImport } from '../../shared/transaction-import/plan-import';
import { checkIsCategoryLinkRefused } from '../check-is-category-link-refused';
import { generateId } from '../generate-id';
import { runWithUserImportLock } from '../run-with-user-import-lock';
import { transactionCategories } from '../schemas/transaction-categories';
import { transactions } from '../schemas/transactions';
import { selectImportKeySet } from '../select-import-key-set';

const TRANSACTION_BATCH_SIZE = 100;

const CATEGORY_CONFLICT_TARGET = [
  transactionCategories.userId,
  transactionCategories.name,
  transactionCategories.type,
  transactionCategories.parentId,
];

interface StoreRecordsOptions {
  db: DatabaseExecutor;
  userId: string;
  recordList: SeedSourceRecord[];
}

interface SeedTransactionsOptions extends StoreRecordsOptions {
  db: Database;
  logger: Logger;
  checkResult?: CheckImportResult | undefined;
}

interface CategoryIdMaps {
  mainCategoryIdByKey: Map<string, string>;
  subcategoryIdByKey: Map<string, string>;
}

interface SeededCategories extends CategoryIdMaps {
  createdTopLevelNameList: string[];
  createdChildNameList: string[];
}

const pickInsertedNames = (
  rowList: { id: string; name: string }[],
  insertedList: { id: string }[],
): string[] => {
  const insertedIdSet = new Set(insertedList.map(({ id }) => id));

  return rowList.filter(({ id }) => insertedIdSet.has(id)).map(({ name }) => name);
};

const selectCategoryIdMaps = async ({
  db,
  userId,
}: {
  db: DatabaseExecutor;
  userId: string;
}): Promise<CategoryIdMaps> => {
  const rowList = await db
    .select({
      id: transactionCategories.id,
      name: transactionCategories.name,
      type: transactionCategories.type,
      parentId: transactionCategories.parentId,
    })
    .from(transactionCategories)
    .where(eq(transactionCategories.userId, userId));

  const mainCategoryIdByKey = new Map<string, string>();
  const subcategoryIdByKey = new Map<string, string>();

  rowList.forEach(({ id, name, type, parentId }) => {
    if (parentId === null) {
      mainCategoryIdByKey.set(buildMainCategoryKey({ name, type }), id);
    } else {
      subcategoryIdByKey.set(buildSubcategoryKey({ parent: parentId, name, type }), id);
    }
  });

  return { mainCategoryIdByKey, subcategoryIdByKey };
};

const seedCategories = async ({
  db,
  userId,
  hierarchy,
}: {
  db: DatabaseExecutor;
  userId: string;
  hierarchy: CategoryHierarchy;
}): Promise<SeededCategories> => {
  const topLevelRowList = hierarchy.topLevelList.map((category) => ({
    id: generateId(),
    userId,
    name: category.name,
    type: category.type,
    parentId: null,
  }));

  const insertedTopLevelList = topLevelRowList.length
    ? await db
        .insert(transactionCategories)
        .values(topLevelRowList)
        .onConflictDoNothing({ target: CATEGORY_CONFLICT_TARGET })
        .returning({ id: transactionCategories.id })
    : [];

  const { mainCategoryIdByKey } = await selectCategoryIdMaps({ db, userId });

  const childRowList = hierarchy.childList.map((child) => {
    const parentId = mainCategoryIdByKey.get(
      buildMainCategoryKey({ name: child.parentName, type: child.type }),
    );
    if (!parentId) {
      throw new ImportCategoryMissingError();
    }
    return { id: generateId(), userId, name: child.name, type: child.type, parentId };
  });

  const insertedChildList = childRowList.length
    ? await db
        .insert(transactionCategories)
        .values(childRowList)
        .onConflictDoNothing({ target: CATEGORY_CONFLICT_TARGET })
        .returning({ id: transactionCategories.id })
    : [];

  return {
    ...(await selectCategoryIdMaps({ db, userId })),
    createdTopLevelNameList: pickInsertedNames(topLevelRowList, insertedTopLevelList),
    createdChildNameList: pickInsertedNames(childRowList, insertedChildList),
  };
};

const findRecordCategoryId = (
  record: SeedSourceRecord,
  { mainCategoryIdByKey, subcategoryIdByKey }: CategoryIdMaps,
): string | undefined => {
  const type = normalizeTransactionType(record.Type);
  const mainCategoryId = mainCategoryIdByKey.get(
    buildMainCategoryKey({ name: record.Category, type }),
  );

  if (!record.Subcategory || mainCategoryId === undefined) {
    return mainCategoryId;
  }

  return subcategoryIdByKey.get(
    buildSubcategoryKey({ parent: mainCategoryId, name: record.Subcategory, type }),
  );
};

const buildTransactionRows = ({
  userId,
  newRowList,
  categoryIdMaps,
}: {
  userId: string;
  newRowList: PlannedRow[];
  categoryIdMaps: CategoryIdMaps;
}): (typeof transactions.$inferInsert)[] =>
  newRowList.map(({ record, importKey }) => {
    const categoryId = findRecordCategoryId(record, categoryIdMaps);

    if (!categoryId) {
      throw new ImportCategoryMissingError();
    }

    return {
      id: generateId(),
      userId,
      categoryId,
      type: normalizeTransactionType(record.Type),
      amount: convertAmountToString(record.Amount),
      currency: record.Currency,
      date: parseSeedDate(record.Date),
      note: '',
      importKey,
    };
  });

const splitIntoBatches = (
  rowList: (typeof transactions.$inferInsert)[],
): (typeof transactions.$inferInsert)[][] => {
  const batchList: (typeof transactions.$inferInsert)[][] = [];
  for (let start = 0; start < rowList.length; start += TRANSACTION_BATCH_SIZE) {
    batchList.push(rowList.slice(start, start + TRANSACTION_BATCH_SIZE));
  }
  return batchList;
};

const insertTransactionRows = async ({
  db,
  rowList,
}: {
  db: DatabaseExecutor;
  rowList: (typeof transactions.$inferInsert)[];
}): Promise<number> =>
  splitIntoBatches(rowList).reduce(async (previousCount, batchRowList) => {
    const insertedCount = await previousCount;
    const insertedRowList = await db
      .insert(transactions)
      .values(batchRowList)
      .onConflictDoNothing({ target: [transactions.userId, transactions.importKey] })
      .returning({ id: transactions.id });

    return insertedCount + insertedRowList.length;
  }, Promise.resolve(0));

const rethrowInsertError = (error: unknown): never => {
  throw checkIsCategoryLinkRefused(error)
    ? new ImportCategoryMissingError({ cause: error })
    : error;
};

const storeRecords = async ({
  db,
  userId,
  recordList,
}: StoreRecordsOptions): Promise<ImportResult> => {
  const newRowList = planImport({
    recordList,
    existingImportKeySet: await selectImportKeySet({ db, userId }),
  }).filter(({ isKnown }) => !isKnown);
  const hierarchy = deriveCategoryHierarchy(newRowList.map(({ record }) => record));
  const { createdTopLevelNameList, createdChildNameList, ...categoryIdMaps } = await seedCategories(
    { db, userId, hierarchy },
  );

  const rowList = buildTransactionRows({ userId, newRowList, categoryIdMaps });
  const inserted = await insertTransactionRows({ db, rowList });

  return {
    report: {
      inserted,
      skippedDuplicates: recordList.length - inserted,
      topLevelCreated: createdTopLevelNameList.length,
      childrenCreated: createdChildNameList.length,
      nearDuplicateClusterList: findNearDuplicateCategories(recordList),
    },
    createdTopLevelNameList,
    createdChildNameList,
  };
};

export const seedTransactions = async ({
  db,
  userId,
  recordList,
  logger,
  checkResult,
}: SeedTransactionsOptions): Promise<SeedReport> => {
  const { report } = await runWithUserImportLock({
    db,
    userId,
    run: async (tx) => {
      const result = await storeRecords({ db: tx, userId, recordList });
      checkResult?.(result);

      return result;
    },
  }).catch(rethrowInsertError);

  logger.info({ seedReport: report }, 'Seed import complete');

  return report;
};
