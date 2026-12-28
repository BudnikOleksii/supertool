import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { pino } from 'pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { TransactionType } from '../../src/database/schemas/enums.js';
import type { SeedSourceRecord } from '../../src/shared/transaction-import/seed.types.js';

import { generateId } from '../../src/database/generate-id.js';
import { transactionCategories } from '../../src/database/schemas/transaction-categories.js';
import { seedTransactions } from '../../src/database/seeds/seed-transactions.js';
import { buildTestUser, createAuthClient } from '../helpers/auth-client.js';
import { createHttpClient } from '../helpers/http-client.js';
import {
  bootIntegrationApp,
  configureTestEnvironment,
  stopIntegrationApp,
} from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  runMigrations,
  startPostgresContainer,
} from '../helpers/postgres-container.js';

const IMPORT_PATH = '/api/v1/transactions/import';
const PREVIEW_PATH = '/api/v1/transactions/import/preview';
const BOTH_TYPES_COUNT = 2;
const TWO_PARENTS_WITH_CHILD_COUNT = 4;

interface Account {
  cookie: string;
  userId: string;
}

interface CreatedCounts {
  topLevel: number;
  children: number;
}

interface ImportBody {
  topLevelCategoriesCreated: number;
  childCategoriesCreated: number;
}

interface PreviewBody {
  topLevelCategoriesToCreateList: string[];
  childCategoriesToCreateList: string[];
}

interface CategoryRow {
  id: string;
  name: string;
  type: TransactionType;
  parentId: string | null;
}

interface LinkRow {
  amount: string;
  type: TransactionType;
  categoryName: string;
  categoryType: TransactionType;
  parentName: string | null;
  parentType: TransactionType | null;
}

let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let pool: Pool | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { registerAndSignIn } = createAuthClient(httpClient);

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const buildRecord = (overrides: Partial<SeedSourceRecord>): SeedSourceRecord => ({
  Date: '2025-03-01',
  Category: 'Food',
  Type: 'Expense',
  Amount: '1.00',
  Currency: 'UAH',
  ...overrides,
});

const signInNewUser = async (suffix: string): Promise<Account> => {
  const testUser = buildTestUser(suffix);
  const cookie = await registerAndSignIn(testUser);
  const result = await getPool().query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [
    testUser.email,
  ]);
  const [row] = result.rows;
  if (!row) {
    throw new Error(`user ${testUser.email} was not created`);
  }
  return { cookie, userId: row.id };
};

const insertCategory = async (
  userId: string,
  category: { name: string; type: TransactionType; parentId?: string },
): Promise<string> => {
  const id = generateId();
  await drizzle(getPool())
    .insert(transactionCategories)
    .values({ id, userId, ...category });
  return id;
};

const insertCategoryWithChild = async (
  userId: string,
  { name, childName, type }: { name: string; childName: string; type: TransactionType },
): Promise<void> => {
  const parentId = await insertCategory(userId, { name, type });
  await insertCategory(userId, { name: childName, type, parentId });
};

const postRecordList = async <T>(
  path: string,
  account: Account,
  recordList: SeedSourceRecord[],
): Promise<{ status: number; body: T }> => {
  const formData = new FormData();
  formData.append('file', new Blob([JSON.stringify(recordList)]), 'import.json');
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { Cookie: account.cookie },
    body: formData,
  });

  return { status: response.status, body: await httpClient.readJson<T>(response) };
};

const importOverHttp = async (
  account: Account,
  recordList: SeedSourceRecord[],
): Promise<CreatedCounts> => {
  const { status, body } = await postRecordList<ImportBody>(IMPORT_PATH, account, recordList);
  expect(status).toBe(HTTP_STATUS_CODE.Created);

  return { topLevel: body.topLevelCategoriesCreated, children: body.childCategoriesCreated };
};

const seedDirectly = async (
  account: Account,
  recordList: SeedSourceRecord[],
): Promise<CreatedCounts> => {
  const report = await seedTransactions({
    db: drizzle(getPool()),
    userId: account.userId,
    recordList,
    logger: pino({ level: 'silent' }),
  });

  return { topLevel: report.topLevelCreated, children: report.childrenCreated };
};

const loadCategoryRowList = async (userId: string): Promise<CategoryRow[]> => {
  const result = await getPool().query<CategoryRow>(
    `SELECT id, name, type, parent_id AS "parentId"
     FROM transaction_categories WHERE user_id = $1 ORDER BY id`,
    [userId],
  );
  return result.rows;
};

const loadLinkList = async (userId: string): Promise<string[]> => {
  const result = await getPool().query<LinkRow>(
    `SELECT t.amount::text AS amount, t.type, c.name AS "categoryName", c.type AS "categoryType",
            p.name AS "parentName", p.type AS "parentType"
     FROM transactions t
     JOIN transaction_categories c ON c.id = t.category_id
     LEFT JOIN transaction_categories p ON p.id = c.parent_id
     WHERE t.user_id = $1 ORDER BY t.amount`,
    [userId],
  );

  return result.rows.map((row) => {
    const parent = row.parentName === null ? '' : `${row.parentName} (${row.parentType}) / `;
    return `${row.amount} ${row.type}: ${parent}${row.categoryName} (${row.categoryType})`;
  });
};

const countByName = (nameList: string[]): Map<string, number> => {
  const countMap = new Map<string, number>();
  nameList.forEach((name) => countMap.set(name, (countMap.get(name) ?? 0) + 1));

  return countMap;
};

const loadCreatedNames = async (
  userId: string,
  rowListBefore: CategoryRow[],
): Promise<{ topLevelNameList: string[]; childNameList: string[] }> => {
  const existingIdSet = new Set(rowListBefore.map((row) => row.id));
  const rowList = await loadCategoryRowList(userId);
  const newRowList = rowList.filter((row) => !existingIdSet.has(row.id));

  return {
    topLevelNameList: newRowList.filter((row) => row.parentId === null).map((row) => row.name),
    childNameList: newRowList.filter((row) => row.parentId !== null).map((row) => row.name),
  };
};

const INGEST_PATH_LIST = [
  { pathName: 'import', ingest: importOverHttp },
  { pathName: 'seed', ingest: seedDirectly },
];

const SAME_CHILD_NAME_RECORD_LIST = [
  buildRecord({ Category: 'Food', Subcategory: 'Other', Amount: '1.00' }),
  buildRecord({ Category: 'Transport', Subcategory: 'Other', Amount: '2.00' }),
];

const REPEATED_NAME_RECORD_LIST = [
  ...SAME_CHILD_NAME_RECORD_LIST,
  buildRecord({ Category: 'Food', Type: 'Income', Amount: '3.00' }),
];

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrations(databaseUrl);
  pool = new Pool({ connectionString: databaseUrl });
  ({ app, baseUrl } = await bootIntegrationApp());
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app, container, poolList: [pool] });
});

describe.each(INGEST_PATH_LIST)('category links of the $pathName', ({ pathName, ingest }) => {
  it('links one subcategory name under two parents to the parent of each row', async () => {
    const account = await signInNewUser(`links-parents-${pathName}`);

    await ingest(account, SAME_CHILD_NAME_RECORD_LIST);

    expect(await loadLinkList(account.userId)).toEqual([
      '1.00 expense: Food (expense) / Other (expense)',
      '2.00 expense: Transport (expense) / Other (expense)',
    ]);
    expect(await loadCategoryRowList(account.userId)).toHaveLength(TWO_PARENTS_WITH_CHILD_COUNT);
  });

  it.each([
    { firstType: 'Expense', secondType: 'Income' },
    { firstType: 'Income', secondType: 'Expense' },
  ])(
    'links one name with both types to the category of each type, $firstType first',
    async ({ firstType, secondType }) => {
      const account = await signInNewUser(`links-types-${pathName}-${firstType.toLowerCase()}`);

      await ingest(account, [
        buildRecord({ Category: 'Gifts', Type: firstType, Amount: '1.00' }),
        buildRecord({ Category: 'Gifts', Type: secondType, Amount: '2.00' }),
      ]);

      const first = firstType.toLowerCase();
      const second = secondType.toLowerCase();
      expect(await loadLinkList(account.userId)).toEqual([
        `1.00 ${first}: Gifts (${first})`,
        `2.00 ${second}: Gifts (${second})`,
      ]);
      expect(await loadCategoryRowList(account.userId)).toHaveLength(BOTH_TYPES_COUNT);
    },
  );

  it('links one subcategory name with both types to the subcategory of each type', async () => {
    const account = await signInNewUser(`links-child-types-${pathName}`);

    await ingest(account, [
      buildRecord({ Category: 'Gifts', Subcategory: 'Family', Amount: '1.00' }),
      buildRecord({ Category: 'Gifts', Subcategory: 'Family', Type: 'Income', Amount: '2.00' }),
    ]);

    expect(await loadLinkList(account.userId)).toEqual([
      '1.00 expense: Gifts (expense) / Family (expense)',
      '2.00 income: Gifts (income) / Family (income)',
    ]);
    expect(await loadCategoryRowList(account.userId)).toHaveLength(TWO_PARENTS_WITH_CHILD_COUNT);
  });
});

describe('category links of an import into an account with categories', () => {
  it('creates a category when the name exists with the other type only', async () => {
    const account = await signInNewUser('existing-other-type');
    await insertCategory(account.userId, { name: 'Gifts', type: 'expense' });
    const rowListBefore = await loadCategoryRowList(account.userId);

    await importOverHttp(account, [buildRecord({ Category: 'Gifts', Type: 'Income' })]);

    expect(await loadLinkList(account.userId)).toEqual(['1.00 income: Gifts (income)']);
    const rowListAfter = await loadCategoryRowList(account.userId);
    expect(rowListAfter).toEqual(expect.arrayContaining(rowListBefore));
    expect(rowListAfter).toHaveLength(rowListBefore.length + 1);
  });

  it('creates a subcategory when the name exists under another parent only', async () => {
    const account = await signInNewUser('existing-other-parent');
    await insertCategoryWithChild(account.userId, {
      name: 'Food',
      childName: 'Other',
      type: 'expense',
    });

    const createdCounts = await importOverHttp(account, SAME_CHILD_NAME_RECORD_LIST);

    expect(createdCounts).toEqual({ topLevel: 1, children: 1 });
    expect(await loadLinkList(account.userId)).toEqual([
      '1.00 expense: Food (expense) / Other (expense)',
      '2.00 expense: Transport (expense) / Other (expense)',
    ]);
  });

  it('creates nothing when the categories exist', async () => {
    const account = await signInNewUser('existing-categories');
    await insertCategoryWithChild(account.userId, {
      name: 'Food',
      childName: 'Other',
      type: 'expense',
    });
    await insertCategoryWithChild(account.userId, {
      name: 'Transport',
      childName: 'Other',
      type: 'expense',
    });
    const rowListBefore = await loadCategoryRowList(account.userId);

    const createdCounts = await importOverHttp(account, [buildRecord({ Subcategory: 'Other' })]);

    expect(createdCounts).toEqual({ topLevel: 0, children: 0 });
    expect(await loadCategoryRowList(account.userId)).toEqual(rowListBefore);
    expect(await loadLinkList(account.userId)).toEqual([
      '1.00 expense: Food (expense) / Other (expense)',
    ]);
  });
});

const previewAndIngest = async (
  account: Account,
  recordList: SeedSourceRecord[],
  ingest: typeof importOverHttp,
) => {
  const rowListBefore = await loadCategoryRowList(account.userId);
  const { body } = await postRecordList<PreviewBody>(PREVIEW_PATH, account, recordList);
  expect(await loadCategoryRowList(account.userId)).toEqual(rowListBefore);
  const createdCounts = await ingest(account, recordList);
  const { topLevelNameList, childNameList } = await loadCreatedNames(account.userId, rowListBefore);

  return {
    previewed: {
      topLevel: countByName(body.topLevelCategoriesToCreateList),
      children: countByName(body.childCategoriesToCreateList),
    },
    created: { topLevel: countByName(topLevelNameList), children: countByName(childNameList) },
    createdCounts,
  };
};

describe.each(INGEST_PATH_LIST)('preview against the $pathName', ({ pathName, ingest }) => {
  it.each([
    {
      title: 'the file repeats a name',
      suffix: 'repeated',
      existingCategory: undefined,
      recordList: REPEATED_NAME_RECORD_LIST,
      expectedTopLevelNameList: ['Food', 'Food', 'Transport'],
      expectedChildNameList: ['Other', 'Other'],
    },
    {
      title: 'a name exists under another parent',
      suffix: 'other-parent',
      existingCategory: { name: 'Food', childName: 'Other', type: 'expense' as const },
      recordList: [buildRecord({ Category: 'Transport', Subcategory: 'Other' })],
      expectedTopLevelNameList: ['Transport'],
      expectedChildNameList: ['Other'],
    },
    {
      title: 'a name exists with the other type',
      suffix: 'other-type',
      existingCategory: { name: 'Gifts', childName: 'Family', type: 'expense' as const },
      recordList: [buildRecord({ Category: 'Gifts', Subcategory: 'Family', Type: 'Income' })],
      expectedTopLevelNameList: ['Gifts'],
      expectedChildNameList: ['Family'],
    },
  ])(
    'names exactly the created categories when $title',
    async ({
      suffix,
      existingCategory,
      recordList,
      expectedTopLevelNameList,
      expectedChildNameList,
    }) => {
      const account = await signInNewUser(`preview-${suffix}-${pathName}`);
      if (existingCategory !== undefined) {
        await insertCategoryWithChild(account.userId, existingCategory);
      }

      const { previewed, created, createdCounts } = await previewAndIngest(
        account,
        recordList,
        ingest,
      );

      const expectedNames = {
        topLevel: countByName(expectedTopLevelNameList),
        children: countByName(expectedChildNameList),
      };
      expect(previewed).toEqual(expectedNames);
      expect(created).toEqual(expectedNames);
      expect(createdCounts).toEqual({
        topLevel: expectedTopLevelNameList.length,
        children: expectedChildNameList.length,
      });
    },
  );
});
