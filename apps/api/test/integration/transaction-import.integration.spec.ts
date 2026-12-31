import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { TRANSACTION_IMPORT_MAX_ROWS } from '@supertool/config/src/api-limits/transaction-import';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { TestUser } from '../helpers/auth-client.js';
import type { ExpectedRowError } from '../helpers/import-rows.js';

import { buildTestUser, createAuthClient } from '../helpers/auth-client.js';
import { getActualSumByCurrency, getExpectedSumByCurrency } from '../helpers/decimal-safe-sums.js';
import { createHttpClient } from '../helpers/http-client.js';
import {
  AMOUNT_ROW_ERROR,
  buildRowError,
  DATE_ROW_ERROR,
  TYPE_ROW_ERROR,
} from '../helpers/import-rows.js';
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

const JSON_ROW_LIST = [
  {
    Date: '02/03/2025 15:41:17',
    Category: 'Їжа',
    Type: 'Expense',
    Amount: 1588.29,
    Currency: 'UAH',
    Subcategory: 'Кафе',
  },
  { Date: '02/04/2025', Category: 'Їжа', Type: 'Expense', Amount: 10.5, Currency: 'UAH' },
  {
    Date: '02/05/2025 08:00:00',
    Category: 'Зарплата',
    Type: 'Income',
    Amount: 3000,
    Currency: 'USD',
  },
  {
    Date: '02/05/2025',
    Category: 'Транспорт',
    Type: 'expense',
    Amount: '45.05',
    Currency: 'UAH',
    Subcategory: 'Таксі',
  },
];

const JSON_ROW_COUNT = JSON_ROW_LIST.length;
const JSON_TOP_LEVEL_COUNT = 3;
const JSON_CHILD_COUNT = 2;
const NO_ROWS = 0;

const CSV_CONTENT = [
  'Date,Category,Type,Amount,Currency,Subcategory',
  '02/03/2025 15:41:17,Продукти,Expense,99.99,UAH,',
  '02/04/2025,Зарплата,Income,2500,USD,',
].join('\n');

const CSV_ROW_COUNT = 2;

const HEADER_ONLY_CSV_CONTENT = 'Date,Category,Subcategory,Type,Amount,Currency,Note\n';

const TOO_MANY_ROWS_COUNT = TRANSACTION_IMPORT_MAX_ROWS + 1;

const REFUSED_FILE_LIST = [
  { filename: 'import.json', content: '{nope', details: { reason: 'INVALID_JSON' } },
  { filename: 'import.json', content: '{"Date":"02/03/2025"}', details: { reason: 'NOT_A_LIST' } },
  {
    filename: 'import.csv',
    content: 'Date,Category,Type,Amount,Currency\n02/03/2025,"Food,Expense,1,UAH',
    details: { reason: 'INVALID_CSV' },
  },
  {
    filename: 'import.csv',
    content: 'Date,Category,Currency\n02/03/2025,Food,UAH',
    details: { reason: 'MISSING_COLUMNS', missingColumnList: ['Type', 'Amount'] },
  },
  {
    filename: 'import.json',
    content: JSON.stringify(Array.from({ length: TOO_MANY_ROWS_COUNT }, () => JSON_ROW_LIST[0])),
    details: { reason: 'TOO_MANY_ROWS' },
  },
];

const SECOND_BATCH_ROW_LIST = [
  {
    Date: '03/01/2025',
    Category: 'Їжа',
    Type: 'Expense',
    Amount: 20,
    Currency: 'UAH',
    Subcategory: 'Кафе',
  },
];

interface ImportBody {
  inserted: number;
  skippedDuplicates: number;
  topLevelCategoriesCreated: number;
  childCategoriesCreated: number;
  nearDuplicateClusterList: unknown[];
}

interface PreviewBody {
  totalRows: number;
  newRows: number;
  duplicateRows: number;
  topLevelCategoriesToCreateList: string[];
  childCategoriesToCreateList: string[];
  nearDuplicateClusterList: unknown[];
}

interface ErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: {
    rowErrorList?: ExpectedRowError[];
    rowErrorCount?: number;
    reason?: string;
    missingColumnList?: string[];
  };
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

const signInNewUser = async (suffix: string): Promise<{ cookie: string; userId: string }> => {
  const testUser: TestUser = buildTestUser(suffix);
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

interface ImportUpload {
  path: string;
  filename: string;
  content: string;
  cookie: string;
}

const postImportFile = async ({
  path,
  filename,
  content,
  cookie,
}: ImportUpload): Promise<Response> => {
  const formData = new FormData();
  formData.append('file', new Blob([content], { type: 'application/octet-stream' }), filename);

  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { Cookie: cookie },
    body: formData,
  });
};

const readBody = async <T>(response: Response): Promise<T> => (await response.json()) as T;

const expectSameNameSet = (actualNameList: string[], expectedNameList: string[]): void => {
  expect(new Set(actualNameList)).toEqual(new Set(expectedNameList));
  expect(actualNameList).toHaveLength(expectedNameList.length);
};

const countTransactions = async (userId: string): Promise<number> => {
  const result = await getPool().query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM transactions WHERE user_id = $1`,
    [userId],
  );
  return result.rows[0]?.count ?? NO_ROWS;
};

const countCategories = async (userId: string): Promise<number> => {
  const result = await getPool().query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM transaction_categories WHERE user_id = $1`,
    [userId],
  );
  return result.rows[0]?.count ?? NO_ROWS;
};

const loadTransactionRows = async (
  userId: string,
): Promise<{ amount: string; currency: string; date: string; type: string }[]> => {
  const result = await getPool().query<{
    amount: string;
    currency: string;
    date: string;
    type: string;
  }>(
    `SELECT t.amount::text AS amount, t.currency, t.date::text AS date, t.type::text AS type
     FROM transactions t WHERE t.user_id = $1 ORDER BY t.date, t.amount`,
    [userId],
  );
  return result.rows;
};

const loadCategoryNames = async (
  userId: string,
): Promise<{ topLevelNameList: string[]; childNameList: string[] }> => {
  const result = await getPool().query<{ name: string; parent_id: string | null }>(
    `SELECT name, parent_id FROM transaction_categories WHERE user_id = $1 ORDER BY name`,
    [userId],
  );
  return {
    topLevelNameList: result.rows.filter((row) => row.parent_id === null).map((row) => row.name),
    childNameList: result.rows.filter((row) => row.parent_id !== null).map((row) => row.name),
  };
};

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

describe('transaction import (Testcontainers Postgres)', () => {
  it('executes a JSON import with exact amounts, truncated dates, and auto-created categories', async () => {
    const { cookie, userId } = await signInNewUser('import-json');

    const response = await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.json',
      content: JSON.stringify(JSON_ROW_LIST),
      cookie,
    });
    const body = await readBody<ImportBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
    expect(body).toMatchObject({
      inserted: JSON_ROW_COUNT,
      skippedDuplicates: NO_ROWS,
      topLevelCategoriesCreated: JSON_TOP_LEVEL_COUNT,
      childCategoriesCreated: JSON_CHILD_COUNT,
    });

    const rowList = await loadTransactionRows(userId);
    expect(rowList).toEqual([
      { amount: '1588.29', currency: 'UAH', date: '2025-02-03', type: 'expense' },
      { amount: '10.50', currency: 'UAH', date: '2025-02-04', type: 'expense' },
      { amount: '45.05', currency: 'UAH', date: '2025-02-05', type: 'expense' },
      { amount: '3000.00', currency: 'USD', date: '2025-02-05', type: 'income' },
    ]);

    const categoryNames = await loadCategoryNames(userId);
    expectSameNameSet(categoryNames.topLevelNameList, ['Зарплата', 'Транспорт', 'Їжа']);
    expectSameNameSet(categoryNames.childNameList, ['Кафе', 'Таксі']);
  });

  it('keeps DB sums decimal-safe per currency', async () => {
    const { cookie, userId } = await signInNewUser('import-sums');

    await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.json',
      content: JSON.stringify(JSON_ROW_LIST),
      cookie,
    });

    const actualSumByCurrency = await getActualSumByCurrency(getPool(), userId);
    const expectedSumByCurrency = getExpectedSumByCurrency(
      JSON_ROW_LIST.map((row) => ({ ...row, Amount: String(row.Amount) })),
    );

    expect(actualSumByCurrency.size).toBe(expectedSumByCurrency.size);
    expectedSumByCurrency.forEach((expectedTotal, currency) => {
      expect(actualSumByCurrency.get(currency)).toBe(expectedTotal);
    });
  });

  it('is idempotent on re-run: the same file inserts zero duplicates', async () => {
    const { cookie, userId } = await signInNewUser('import-rerun');
    await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.json',
      content: JSON.stringify(JSON_ROW_LIST),
      cookie,
    });

    const rerunResponse = await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.json',
      content: JSON.stringify(JSON_ROW_LIST),
      cookie,
    });
    const body = await readBody<ImportBody>(rerunResponse);

    expect(rerunResponse.status).toBe(HTTP_STATUS_CODE.Created);
    expect(body).toMatchObject({ inserted: NO_ROWS, skippedDuplicates: JSON_ROW_COUNT });
    expect(await countTransactions(userId)).toBe(JSON_ROW_COUNT);
  });

  it('previews the import without writing anything', async () => {
    const { cookie, userId } = await signInNewUser('import-preview');

    const response = await postImportFile({
      path: PREVIEW_PATH,
      filename: 'import.json',
      content: JSON.stringify(JSON_ROW_LIST),
      cookie,
    });
    const body = await readBody<PreviewBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(body).toMatchObject({
      totalRows: JSON_ROW_COUNT,
      newRows: JSON_ROW_COUNT,
      duplicateRows: NO_ROWS,
    });
    expectSameNameSet(body.topLevelCategoriesToCreateList, ['Зарплата', 'Транспорт', 'Їжа']);
    expectSameNameSet(body.childCategoriesToCreateList, ['Кафе', 'Таксі']);
    expect(await countTransactions(userId)).toBe(NO_ROWS);
    expect(await countCategories(userId)).toBe(NO_ROWS);
  });

  it('reports duplicates and no categories to create when previewing already-imported data', async () => {
    const { cookie, userId } = await signInNewUser('import-preview-dup');
    await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.json',
      content: JSON.stringify(JSON_ROW_LIST),
      cookie,
    });
    const importedCount = await countTransactions(userId);

    const response = await postImportFile({
      path: PREVIEW_PATH,
      filename: 'import.json',
      content: JSON.stringify(JSON_ROW_LIST),
      cookie,
    });
    const body = await readBody<PreviewBody>(response);

    expect(body).toMatchObject({
      totalRows: JSON_ROW_COUNT,
      newRows: NO_ROWS,
      duplicateRows: JSON_ROW_COUNT,
      topLevelCategoriesToCreateList: [],
      childCategoriesToCreateList: [],
    });
    expect(await countTransactions(userId)).toBe(importedCount);
  });

  it('executes a CSV import with string amounts kept decimal-exact', async () => {
    const { cookie, userId } = await signInNewUser('import-csv');

    const response = await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.csv',
      content: CSV_CONTENT,
      cookie,
    });
    const body = await readBody<ImportBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
    expect(body).toMatchObject({
      inserted: CSV_ROW_COUNT,
      skippedDuplicates: NO_ROWS,
      topLevelCategoriesCreated: CSV_ROW_COUNT,
      childCategoriesCreated: NO_ROWS,
    });

    const rowList = await loadTransactionRows(userId);
    expect(rowList).toEqual([
      { amount: '99.99', currency: 'UAH', date: '2025-02-03', type: 'expense' },
      { amount: '2500.00', currency: 'USD', date: '2025-02-04', type: 'income' },
    ]);
  });

  it('reuses existing categories on a follow-up import instead of duplicating them', async () => {
    const { cookie, userId } = await signInNewUser('import-reuse');
    await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.json',
      content: JSON.stringify(JSON_ROW_LIST),
      cookie,
    });
    const categoryCountAfterFirstImport = await countCategories(userId);

    const response = await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.json',
      content: JSON.stringify(SECOND_BATCH_ROW_LIST),
      cookie,
    });
    const body = await readBody<ImportBody>(response);

    expect(body).toMatchObject({
      inserted: SECOND_BATCH_ROW_LIST.length,
      topLevelCategoriesCreated: NO_ROWS,
      childCategoriesCreated: NO_ROWS,
    });
    expect(await countCategories(userId)).toBe(categoryCountAfterFirstImport);
  });

  it('scopes import keys per user: a second user importing the same file gets a full copy', async () => {
    const userA = await signInNewUser('import-scope-a');
    const userB = await signInNewUser('import-scope-b');
    await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.json',
      content: JSON.stringify(JSON_ROW_LIST),
      cookie: userA.cookie,
    });

    const response = await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.json',
      content: JSON.stringify(JSON_ROW_LIST),
      cookie: userB.cookie,
    });
    const body = await readBody<ImportBody>(response);

    expect(body).toMatchObject({
      inserted: JSON_ROW_COUNT,
      skippedDuplicates: NO_ROWS,
      topLevelCategoriesCreated: JSON_TOP_LEVEL_COUNT,
      childCategoriesCreated: JSON_CHILD_COUNT,
    });
    expect(await countTransactions(userA.userId)).toBe(JSON_ROW_COUNT);
    expect(await countTransactions(userB.userId)).toBe(JSON_ROW_COUNT);
    expect(await countCategories(userA.userId)).toBe(JSON_TOP_LEVEL_COUNT + JSON_CHILD_COUNT);
    expect(await countCategories(userB.userId)).toBe(JSON_TOP_LEVEL_COUNT + JSON_CHILD_COUNT);
  });

  it('rejects an unsupported extension with the shared envelope', async () => {
    const { cookie } = await signInNewUser('import-ext');

    const response = await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.txt',
      content: 'Date,Category',
      cookie,
    });
    const body = await readBody<ErrorBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
    expect(body.code).toBe(ErrorCode.ValidationError);
    expect(body.message).toContain('Unsupported file format');
  });
});

describe('the row check of the import (Testcontainers Postgres)', () => {
  it('stores an amount with three decimal places rounded to two', async () => {
    const { cookie, userId } = await signInNewUser('import-rounding');

    const response = await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.json',
      content: JSON.stringify([{ ...JSON_ROW_LIST[0], Amount: 10.005 }]),
      cookie,
    });

    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
    expect(await loadTransactionRows(userId)).toEqual([
      { amount: '10.01', currency: 'UAH', date: '2025-02-03', type: 'expense' },
    ]);
  });

  it('rejects a file with any invalid row using the shared envelope and writes nothing', async () => {
    const { cookie, userId } = await signInNewUser('import-invalid');
    const mixedRowList = [
      ...JSON_ROW_LIST,
      { ...JSON_ROW_LIST[0], Amount: 'abc' },
      { ...JSON_ROW_LIST[0], Type: 'Transfer' },
      { ...JSON_ROW_LIST[0], Type: 'constructor' },
    ];

    const response = await postImportFile({
      path: IMPORT_PATH,
      filename: 'import.json',
      content: JSON.stringify(mixedRowList),
      cookie,
    });
    const body = await readBody<ErrorBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
    expect(body.code).toBe(ErrorCode.ValidationError);
    expect(body.details?.rowErrorList).toEqual([
      buildRowError({ rowNumber: 5, ...AMOUNT_ROW_ERROR }),
      buildRowError({ rowNumber: 6, ...TYPE_ROW_ERROR }),
      buildRowError({ rowNumber: 7, ...TYPE_ROW_ERROR }),
    ]);
    expect(await countTransactions(userId)).toBe(NO_ROWS);
    expect(await countCategories(userId)).toBe(NO_ROWS);
  });

  it.each([
    { label: 'the preview', path: PREVIEW_PATH, suffix: 'import-date-preview' },
    { label: 'the import', path: IMPORT_PATH, suffix: 'import-date-import' },
  ])(
    'names both date formats for a day that does not exist, for $label',
    async ({ path, suffix }) => {
      const { cookie, userId } = await signInNewUser(suffix);
      const rowList = [
        JSON_ROW_LIST[0],
        { ...JSON_ROW_LIST[0], Date: '2027-02-29' },
        { ...JSON_ROW_LIST[0], Date: '02/30/2025' },
      ];

      const response = await postImportFile({
        path,
        filename: 'import.json',
        content: JSON.stringify(rowList),
        cookie,
      });
      const body = await readBody<ErrorBody>(response);

      expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
      expect(body.code).toBe(ErrorCode.ValidationError);
      expect(body.details?.rowErrorList).toEqual([
        buildRowError({ rowNumber: 2, ...DATE_ROW_ERROR }),
        buildRowError({ rowNumber: 3, ...DATE_ROW_ERROR }),
      ]);
      expect(await countTransactions(userId)).toBe(NO_ROWS);
      expect(await countCategories(userId)).toBe(NO_ROWS);
    },
  );

  it.each([
    { label: 'more errors than the list holds', badRowCount: 30, errorCount: 60, listedCount: 50 },
    { label: 'fewer errors than the limit', badRowCount: 1, errorCount: 2, listedCount: 2 },
  ])(
    'counts all errors of a file with $label, for the preview and the import',
    async ({ badRowCount, errorCount, listedCount }) => {
      const { cookie } = await signInNewUser(`import-error-count-${badRowCount}`);
      const content = JSON.stringify(
        Array.from({ length: badRowCount }, () => ({
          ...JSON_ROW_LIST[0],
          Amount: 'abc',
          Type: 'Transfer',
        })),
      );

      const responseList = await Promise.all(
        [PREVIEW_PATH, IMPORT_PATH].map((path) =>
          postImportFile({ path, filename: 'import.json', content, cookie }),
        ),
      );
      const bodyList = await Promise.all(responseList.map(readBody<ErrorBody>));
      const expectedErrorList = Array.from({ length: badRowCount }, (_row, index) => index + 1)
        .flatMap((rowNumber) => [
          buildRowError({ rowNumber, ...TYPE_ROW_ERROR }),
          buildRowError({ rowNumber, ...AMOUNT_ROW_ERROR }),
        ])
        .slice(0, listedCount);

      bodyList.forEach((body) => {
        expect(body.statusCode).toBe(HTTP_STATUS_CODE.BadRequest);
        expect(body.details?.rowErrorList).toEqual(expectedErrorList);
        expect(body.details?.rowErrorCount).toBe(errorCount);
      });
    },
  );
});

describe('a file without transactions (Testcontainers Postgres)', () => {
  it.each([
    { path: PREVIEW_PATH, filename: 'import.csv', content: HEADER_ONLY_CSV_CONTENT },
    { path: PREVIEW_PATH, filename: 'import.json', content: '[]' },
    { path: IMPORT_PATH, filename: 'import.csv', content: HEADER_ONLY_CSV_CONTENT },
    { path: IMPORT_PATH, filename: 'import.json', content: '[]' },
  ])(
    'refuses $filename with its reason and writes nothing, for $path',
    async ({ path, filename, content }) => {
      const { cookie, userId } = await signInNewUser(randomUUID());

      const response = await postImportFile({ path, filename, content, cookie });
      const body = await readBody<ErrorBody>(response);

      expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
      expect(body.code).toBe(ErrorCode.ValidationError);
      expect(body.details).toEqual({ reason: 'NO_TRANSACTIONS' });
      expect(await countTransactions(userId)).toBe(NO_ROWS);
      expect(await countCategories(userId)).toBe(NO_ROWS);
    },
  );
});

describe('a file that is refused as a whole (Testcontainers Postgres)', () => {
  describe.each([PREVIEW_PATH, IMPORT_PATH])('for %s', (path) => {
    it.each(REFUSED_FILE_LIST)(
      'refuses $filename with $details.reason and writes nothing',
      async ({ filename, content, details }) => {
        const { cookie, userId } = await signInNewUser(randomUUID());

        const response = await postImportFile({ path, filename, content, cookie });
        const body = await readBody<ErrorBody>(response);

        expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
        expect(body.code).toBe(ErrorCode.ValidationError);
        expect(body.details).toEqual(details);
        expect(await countTransactions(userId)).toBe(NO_ROWS);
        expect(await countCategories(userId)).toBe(NO_ROWS);
      },
    );
  });
});
