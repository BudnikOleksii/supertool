import type { StartedTestContainer } from 'testcontainers';

import { drizzle } from 'drizzle-orm/node-postgres';
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { SeedSourceRecord } from '../../src/shared/transaction-import/seed.types.js';
import type { ApiBuild } from '../helpers/build-api.js';

import { generateId } from '../../src/database/generate-id.js';
import { transactionCategories } from '../../src/database/schemas/transaction-categories.js';
import { transactions } from '../../src/database/schemas/transactions.js';
import { users } from '../../src/database/schemas/users.js';
import {
  buildImportKeyList,
  buildLegacyImportKey,
} from '../../src/shared/transaction-import/build-import-key.js';
import { convertAmountToString } from '../../src/shared/transaction-import/convert-amount.js';
import { normalizeTransactionType } from '../../src/shared/transaction-import/normalize-transaction-type.js';
import { parseSeedDate } from '../../src/shared/transaction-import/parse-seed-date.js';
import { buildApi } from '../helpers/build-api.js';
import { stopIntegrationApp } from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  runMigrations,
  startPostgresContainer,
} from '../helpers/postgres-container.js';

const COMMAND_TIMEOUT_MS = 30_000;

const execFileAsync = promisify(execFile);

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let apiBuild: ApiBuild | undefined = undefined;
let databaseUrl = '';

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const buildRecord = (overrides: Partial<SeedSourceRecord> = {}): SeedSourceRecord => ({
  Date: '03/01/2025 10:00:00',
  Category: 'Food',
  Subcategory: 'Other',
  Type: 'Expense',
  Amount: '12.50',
  Currency: 'UAH',
  ...overrides,
});

interface AccountCategories {
  userId: string;
  foodId: string;
  foodOtherId: string;
  transportOtherId: string;
  salaryId: string;
}

const insertAccount = async (suffix: string): Promise<AccountCategories> => {
  const db = drizzle(getPool());
  const userId = generateId();
  const [foodId, transportId, salaryId] = [generateId(), generateId(), generateId()];
  const [foodOtherId, transportOtherId] = [generateId(), generateId()];
  await db.insert(users).values({ id: userId, name: suffix, email: `${suffix}@example.com` });
  await db.insert(transactionCategories).values([
    { id: foodId, userId, name: 'Food', type: 'expense' },
    { id: transportId, userId, name: 'Transport', type: 'expense' },
    { id: salaryId, userId, name: 'Salary', type: 'income' },
    { id: foodOtherId, userId, name: 'Other', type: 'expense', parentId: foodId },
    { id: transportOtherId, userId, name: 'Other', type: 'expense', parentId: transportId },
  ]);

  return { userId, foodId, foodOtherId, transportOtherId, salaryId };
};

type CategoryType = (typeof transactionCategories.$inferInsert)['type'];

const insertFamilyUnderGifts = async (
  suffix: string,
  { parentType, type }: { parentType: CategoryType; type: CategoryType },
): Promise<{ userId: string; familyId: string }> => {
  const db = drizzle(getPool());
  const [userId, incomeId, expenseId, familyId] = [
    generateId(),
    generateId(),
    generateId(),
    generateId(),
  ];
  await db.insert(users).values({ id: userId, name: suffix, email: `${suffix}@example.com` });
  await db.insert(transactionCategories).values([
    { id: incomeId, userId, name: 'Gifts', type: 'income' },
    { id: expenseId, userId, name: 'Gifts', type: 'expense' },
    {
      id: familyId,
      userId,
      name: 'Family',
      type,
      parentId: parentType === 'income' ? incomeId : expenseId,
    },
  ]);

  return { userId, familyId };
};

interface TransactionInput {
  userId: string;
  categoryId: string;
  record: SeedSourceRecord;
  importKey: string | null;
  amount?: string;
}

const insertTransaction = async ({
  userId,
  categoryId,
  record,
  importKey,
  amount = convertAmountToString(record.Amount),
}: TransactionInput): Promise<void> => {
  await drizzle(getPool())
    .insert(transactions)
    .values({
      id: generateId(),
      userId,
      categoryId,
      type: normalizeTransactionType(record.Type),
      amount,
      currency: record.Currency,
      date: parseSeedDate(record.Date),
      importKey,
    });
};

type BuildKey = (options: { record: SeedSourceRecord; rowIndex: number }) => string;

const buildKeyWithOrdinal: BuildKey = ({ record, rowIndex }) =>
  buildImportKeyList(Array.from({ length: rowIndex + 1 }, () => record))[rowIndex] ?? '';

const KEY_FORM_LIST: { keyForm: string; buildKey: BuildKey }[] = [
  { keyForm: 'old', buildKey: buildLegacyImportKey },
  { keyForm: 'new', buildKey: buildKeyWithOrdinal },
];

const insertImportedTransaction = async ({
  rowIndex,
  record,
  buildKey,
  ...input
}: Omit<TransactionInput, 'importKey'> & {
  rowIndex: number;
  buildKey: BuildKey;
}): Promise<void> => {
  await insertTransaction({ ...input, record, importKey: buildKey({ record, rowIndex }) });
};

const insertRightLinks = async (account: AccountCategories, buildKey: BuildKey): Promise<void> => {
  const { userId, foodId, foodOtherId, transportOtherId, salaryId } = account;
  await insertImportedTransaction({
    userId,
    categoryId: foodOtherId,
    record: buildRecord(),
    rowIndex: 0,
    buildKey,
  });
  await insertImportedTransaction({
    userId,
    categoryId: transportOtherId,
    record: buildRecord({ Category: 'Transport' }),
    rowIndex: 1,
    buildKey,
  });
  await insertImportedTransaction({
    userId,
    categoryId: salaryId,
    record: buildRecord({ Category: 'Salary', Subcategory: '', Type: 'Income' }),
    rowIndex: 2,
    buildKey,
  });
  await insertTransaction({ userId, categoryId: foodId, record: buildRecord(), importKey: null });
  await insertTransaction({
    userId,
    categoryId: foodOtherId,
    record: buildRecord(),
    importKey: null,
  });
};

const loadAllRows = async (): Promise<unknown[]> => {
  const resultList = await Promise.all(
    ['users', 'transaction_categories', 'transactions'].map((table) =>
      getPool().query(`SELECT *, xmin::text AS row_version FROM ${table} ORDER BY id`),
    ),
  );

  return resultList.map((result) => result.rows);
};

const runCommand = async (): Promise<string> => {
  const { stdout } = await execFileAsync(
    process.execPath,
    [join(apiBuild?.outputDirectory ?? '', 'count-wrong-links.js')],
    { env: { ...process.env, DATABASE_URL: databaseUrl }, timeout: COMMAND_TIMEOUT_MS },
  );

  return stdout;
};

const buildExpectedOutput = (counts: {
  otherType: number;
  otherParent: number;
  unproven: number;
}): string =>
  [
    `Linked to a category of the other type: ${counts.otherType}`,
    `Linked to a subcategory of another parent: ${counts.otherParent}`,
    `Imported into a subcategory, but the import key proves no parent: ${counts.unproven}`,
    '',
  ].join('\n');

const expectOutputAndNoChange = async (
  counts: Parameters<typeof buildExpectedOutput>[0],
): Promise<void> => {
  const rowListBefore = await loadAllRows();

  expect(await runCommand()).toBe(buildExpectedOutput(counts));
  expect(await loadAllRows()).toEqual(rowListBefore);
};

beforeAll(async () => {
  [container, apiBuild] = await Promise.all([startPostgresContainer(), buildApi()]);
  databaseUrl = buildDatabaseUrl(container);
  await runMigrations(databaseUrl);
  pool = new Pool({ connectionString: databaseUrl });
}, BOOT_TIMEOUT_MS);

beforeEach(async () => {
  await getPool().query('TRUNCATE TABLE users CASCADE');
});

afterAll(async () => {
  await stopIntegrationApp({ container, poolList: [pool] });
  await apiBuild?.remove();
});

describe.each(KEY_FORM_LIST)(
  'count-wrong-links command with $keyForm keys',
  { timeout: COMMAND_TIMEOUT_MS },
  ({ buildKey }) => {
    it('prints zeros when every link is right', async () => {
      await insertRightLinks(await insertAccount('right'), buildKey);

      await expectOutputAndNoChange({ otherType: 0, otherParent: 0, unproven: 0 });
    });

    it('counts one wrong link of each kind, over all accounts', async () => {
      const firstAccount = await insertAccount('first');
      const secondAccount = await insertAccount('second');
      await insertRightLinks(firstAccount, buildKey);
      await insertRightLinks(secondAccount, buildKey);
      await insertTransaction({
        userId: firstAccount.userId,
        categoryId: firstAccount.foodId,
        record: buildRecord({ Type: 'Income' }),
        importKey: null,
      });
      await insertImportedTransaction({
        userId: secondAccount.userId,
        categoryId: secondAccount.transportOtherId,
        record: buildRecord(),
        rowIndex: 5,
        buildKey,
      });

      await expectOutputAndNoChange({ otherType: 1, otherParent: 1, unproven: 0 });
    });

    it.each([
      {
        title: 'counts a parent with the same name and the other type as another parent',
        parentType: 'expense',
        type: 'income',
        expected: { otherType: 0, otherParent: 1, unproven: 0 },
      },
      {
        title:
          'counts a link in both kinds when the subcategory and its parent have the other type',
        parentType: 'expense',
        type: 'expense',
        expected: { otherType: 1, otherParent: 1, unproven: 0 },
      },
      {
        title: 'counts no wrong link when the parent of the right type shares its name',
        parentType: 'income',
        type: 'income',
        expected: { otherType: 0, otherParent: 0, unproven: 0 },
      },
    ] as const)('$title', async ({ parentType, type, expected }) => {
      const { userId, familyId } = await insertFamilyUnderGifts('gifts', { parentType, type });
      await insertImportedTransaction({
        userId,
        categoryId: familyId,
        record: buildRecord({ Category: 'Gifts', Subcategory: 'Family', Type: 'Income' }),
        rowIndex: 0,
        buildKey,
      });

      await expectOutputAndNoChange(expected);
    });

    it('counts an edited transaction as one that proves nothing', async () => {
      const account = await insertAccount('edited');
      await insertRightLinks(account, buildKey);
      await insertImportedTransaction({
        userId: account.userId,
        categoryId: account.foodOtherId,
        record: buildRecord(),
        rowIndex: 5,
        buildKey,
        amount: '99.00',
      });

      await expectOutputAndNoChange({ otherType: 0, otherParent: 0, unproven: 1 });
    });

    it('never proves a parent with the category of another account', async () => {
      const account = await insertAccount('own');
      const otherUserId = generateId();
      await drizzle(getPool())
        .insert(users)
        .values({ id: otherUserId, name: 'other', email: 'other@example.com' });
      await drizzle(getPool())
        .insert(transactionCategories)
        .values({ id: generateId(), userId: otherUserId, name: 'Home', type: 'expense' });
      await insertImportedTransaction({
        userId: account.userId,
        categoryId: account.foodOtherId,
        record: buildRecord({ Category: 'Home' }),
        rowIndex: 0,
        buildKey,
      });

      await expectOutputAndNoChange({ otherType: 0, otherParent: 0, unproven: 1 });
    });
  },
);

describe('count-wrong-links command', { timeout: COMMAND_TIMEOUT_MS }, () => {
  it('prints the error and exits with 1 when the database does not answer', async () => {
    const commandPromise = execFileAsync(
      process.execPath,
      [join(apiBuild?.outputDirectory ?? '', 'count-wrong-links.js')],
      {
        env: { ...process.env, DATABASE_URL: 'postgres://nobody:nobody@127.0.0.1:1/unreachable' },
        timeout: COMMAND_TIMEOUT_MS,
      },
    );

    await expect(commandPromise).rejects.toMatchObject({
      code: 1,
      stdout: '',
      stderr: expect.stringMatching(/\S/u),
    });
  });
});
