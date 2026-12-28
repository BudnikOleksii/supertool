import type { Pool } from 'pg';

import { drizzle } from 'drizzle-orm/node-postgres';
import { pino } from 'pino';
import { expect } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { SeedSourceRecord } from '../../src/shared/transaction-import/seed.types.js';

import { seedTransactions } from '../../src/database/seeds/seed-transactions.js';
import { convertAmountToString } from '../../src/shared/transaction-import/convert-amount.js';
import { normalizeTransactionType } from '../../src/shared/transaction-import/normalize-transaction-type.js';
import { parseSeedDate } from '../../src/shared/transaction-import/parse-seed-date.js';
import { buildTestUser, createAuthClient } from './auth-client.js';
import { createHttpClient } from './http-client.js';

const TRANSACTIONS_PATH = '/api/v1/transactions';
const CATEGORIES_PATH = '/api/v1/transaction-categories';

export interface ImportAccount {
  cookie: string;
  userId: string;
}

interface IngestCounts {
  inserted: number;
  skippedDuplicates: number;
  topLevelCreated: number;
  childrenCreated: number;
}

export interface PreviewBody {
  newRows: number;
  duplicateRows: number;
  topLevelCategoriesToCreateList: string[];
  childCategoriesToCreateList: string[];
  previewToken: string;
}

export interface StoredTransaction {
  id: string;
  date: string;
  type: string;
  amount: string;
  currency: string;
  categoryId: string;
  category: string;
  subcategory: string;
  note: string;
  importKey: string | null;
}

type TransactionContent = Pick<
  StoredTransaction,
  'date' | 'type' | 'amount' | 'currency' | 'category' | 'subcategory'
>;

export type Ingest = (
  account: ImportAccount,
  recordList: SeedSourceRecord[],
) => Promise<IngestCounts>;

export interface TransactionFile {
  name: string;
  content: string;
}

interface CreateImportClientOptions {
  getBaseUrl: () => string;
  getPool: () => Pool;
}

const convertRecordToContent = (record: SeedSourceRecord): TransactionContent => ({
  date: parseSeedDate(record.Date),
  type: normalizeTransactionType(record.Type),
  amount: convertAmountToString(record.Amount),
  currency: record.Currency,
  category: record.Category,
  subcategory: record.Subcategory ?? '',
});

const pickContent = (transaction: StoredTransaction): TransactionContent => ({
  date: transaction.date,
  type: transaction.type,
  amount: transaction.amount,
  currency: transaction.currency,
  category: transaction.category,
  subcategory: transaction.subcategory,
});

export const countByName = (nameList: string[]): Map<string, number> => {
  const countMap = new Map<string, number>();
  nameList.forEach((name) => countMap.set(name, (countMap.get(name) ?? 0) + 1));

  return countMap;
};

const expectPreviewAndCounts = ({
  preview,
  counts,
  expected,
}: {
  preview: PreviewBody;
  counts: IngestCounts;
  expected: { newRows: number; duplicateRows: number; categoryNameList: string[] };
}): void => {
  const { topLevelCategoriesToCreateList, childCategoriesToCreateList } = preview;

  expect(preview).toMatchObject({
    newRows: expected.newRows,
    duplicateRows: expected.duplicateRows,
  });
  expect(countByName([...topLevelCategoriesToCreateList, ...childCategoriesToCreateList])).toEqual(
    countByName(expected.categoryNameList),
  );
  expect(counts).toMatchObject({
    inserted: expected.newRows,
    skippedDuplicates: expected.duplicateRows,
    topLevelCreated: topLevelCategoriesToCreateList.length,
    childrenCreated: childCategoriesToCreateList.length,
  });
};

const expectOnlyAdded = (
  transactionListBefore: StoredTransaction[],
  transactionListAfter: StoredTransaction[],
  addedRecordList: SeedSourceRecord[],
): void => {
  const idSetBefore = new Set(transactionListBefore.map(({ id }) => id));

  expect(transactionListAfter.filter(({ id }) => idSetBefore.has(id))).toEqual(
    transactionListBefore,
  );
  expect(transactionListAfter.filter(({ id }) => !idSetBefore.has(id)).map(pickContent)).toEqual(
    addedRecordList.map(convertRecordToContent),
  );
};

export const buildImportRecord = (overrides: Partial<SeedSourceRecord>): SeedSourceRecord => ({
  Date: '2025-03-01',
  Category: 'Food',
  Type: 'Expense',
  Amount: '1.00',
  Currency: 'UAH',
  ...overrides,
});

const buildRecordFile = (recordList: SeedSourceRecord[]): TransactionFile => ({
  name: 'import.json',
  content: JSON.stringify(recordList),
});

const buildFileRequests = ({ getBaseUrl }: Pick<CreateImportClientOptions, 'getBaseUrl'>) => {
  const httpClient = createHttpClient(getBaseUrl);

  const postFile = async ({
    path,
    account: { cookie },
    file: { name, content },
    previewTokenList = [],
  }: {
    path: string;
    account: ImportAccount;
    file: TransactionFile;
    previewTokenList?: string[];
  }): Promise<Response> => {
    const formData = new FormData();
    previewTokenList.forEach((previewToken) => formData.append('previewToken', previewToken));
    formData.append('file', new Blob([content]), name);

    return fetch(`${getBaseUrl()}${TRANSACTIONS_PATH}${path}`, {
      method: 'POST',
      headers: { Cookie: cookie },
      body: formData,
    });
  };

  const exportFile = async (
    { cookie }: ImportAccount,
    format: 'csv' | 'json',
  ): Promise<TransactionFile> => {
    const response = await httpClient.getJson(
      `${TRANSACTIONS_PATH}/export?format=${format}`,
      cookie,
    );
    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

    return {
      name: `export.${format}`,
      content: Buffer.from(await response.arrayBuffer()).toString('utf8'),
    };
  };

  const previewFile = async (
    account: ImportAccount,
    file: TransactionFile,
  ): Promise<PreviewBody> => {
    const response = await postFile({ path: '/import/preview', account, file });
    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

    return httpClient.readJson<PreviewBody>(response);
  };

  const importFile = async (
    account: ImportAccount,
    file: TransactionFile,
  ): Promise<IngestCounts> => {
    const response = await postFile({ path: '/import', account, file });
    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
    const body = await httpClient.readJson<{
      inserted: number;
      skippedDuplicates: number;
      topLevelCategoriesCreated: number;
      childCategoriesCreated: number;
    }>(response);

    return {
      inserted: body.inserted,
      skippedDuplicates: body.skippedDuplicates,
      topLevelCreated: body.topLevelCategoriesCreated,
      childrenCreated: body.childCategoriesCreated,
    };
  };

  return { postFile, exportFile, previewFile, importFile };
};

const buildImportRequests = ({ getBaseUrl, getPool }: CreateImportClientOptions) => {
  const httpClient = createHttpClient(getBaseUrl);
  const { registerAndSignIn } = createAuthClient(httpClient);
  const { postFile, exportFile, previewFile, importFile } = buildFileRequests({ getBaseUrl });

  const signInNewUser = async (suffix: string): Promise<ImportAccount> => {
    const testUser = buildTestUser(suffix);
    const cookie = await registerAndSignIn(testUser);
    const result = await getPool().query<{ id: string }>('SELECT id FROM users WHERE email = $1', [
      testUser.email,
    ]);
    const [row] = result.rows;
    if (!row) {
      throw new Error(`user ${testUser.email} was not created`);
    }

    return { cookie, userId: row.id };
  };

  const previewOverHttp = async (
    account: ImportAccount,
    recordList: SeedSourceRecord[],
  ): Promise<PreviewBody> => previewFile(account, buildRecordFile(recordList));

  const requestImport = async (
    account: ImportAccount,
    recordList: SeedSourceRecord[],
    previewTokenList: string[],
  ): Promise<Response> =>
    postFile({ path: '/import', account, file: buildRecordFile(recordList), previewTokenList });

  const importOverHttp: Ingest = async (account, recordList) =>
    importFile(account, buildRecordFile(recordList));

  const seedDirectly: Ingest = async (account, recordList) =>
    seedTransactions({
      db: drizzle(getPool()),
      userId: account.userId,
      recordList,
      logger: pino({ level: 'silent' }),
    });

  return {
    signInNewUser,
    exportFile,
    previewFile,
    importFile,
    previewOverHttp,
    requestImport,
    importOverHttp,
    seedDirectly,
  };
};

const buildAccountReads = ({ getPool }: Pick<CreateImportClientOptions, 'getPool'>) => {
  const loadTransactionList = async ({ userId }: ImportAccount): Promise<StoredTransaction[]> => {
    const result = await getPool().query<StoredTransaction>(
      `SELECT t.id, t.date::text AS date, t.type, t.amount::text AS amount, t.currency,
              t.category_id AS "categoryId", COALESCE(p.name, c.name) AS category,
              CASE WHEN p.id IS NULL THEN '' ELSE c.name END AS subcategory,
              t.note, t.import_key AS "importKey"
       FROM transactions t
       JOIN transaction_categories c ON c.id = t.category_id
       LEFT JOIN transaction_categories p ON p.id = c.parent_id
       WHERE t.user_id = $1 ORDER BY t.id`,
      [userId],
    );

    return result.rows;
  };

  const loadCategoryNameList = async ({ userId }: ImportAccount): Promise<string[]> => {
    const result = await getPool().query<{ name: string }>(
      'SELECT name FROM transaction_categories WHERE user_id = $1',
      [userId],
    );

    return result.rows.map((row) => row.name);
  };

  return { loadTransactionList, loadCategoryNameList };
};

const buildAccountChanges = ({ getBaseUrl, getPool }: CreateImportClientOptions) => {
  const httpClient = createHttpClient(getBaseUrl);

  const editTransaction = async (
    { cookie }: ImportAccount,
    transaction: StoredTransaction | undefined,
    changes: Partial<Pick<StoredTransaction, 'amount' | 'date' | 'categoryId'>>,
  ): Promise<void> => {
    if (!transaction) {
      throw new Error('the transaction to edit does not exist');
    }
    const { type, amount, currency, categoryId, date, note } = { ...transaction, ...changes };
    const response = await httpClient.patchJson(
      `${TRANSACTIONS_PATH}/${transaction.id}`,
      { type, amount, currency, categoryId, date, note },
      cookie,
    );
    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
  };

  const renameCategory = async (
    { cookie, userId }: ImportAccount,
    name: string,
    newName: string,
  ): Promise<void> => {
    const result = await getPool().query<{ id: string }>(
      'SELECT id FROM transaction_categories WHERE user_id = $1 AND name = $2',
      [userId, name],
    );
    expect(result.rows).toHaveLength(1);
    const response = await httpClient.patchJson(
      `${CATEGORIES_PATH}/${result.rows[0]?.id}`,
      { name: newName },
      cookie,
    );
    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
  };

  const enterByHand = async (
    { cookie }: ImportAccount,
    { type, amount, currency, categoryId, date, note }: StoredTransaction,
  ): Promise<void> => {
    const response = await httpClient.postJson(
      TRANSACTIONS_PATH,
      { type, amount, currency, categoryId, date, note },
      cookie,
    );
    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
  };

  return { editTransaction, renameCategory, enterByHand };
};

export const createImportClient = (options: CreateImportClientOptions) => {
  const requests = buildImportRequests(options);
  const reads = buildAccountReads(options);

  const expectIngestAddsOnly = async ({
    account,
    recordList,
    addedRecordList,
    addedCategoryNameList = [],
    ingest = requests.importOverHttp,
  }: {
    account: ImportAccount;
    recordList: SeedSourceRecord[];
    addedRecordList: SeedSourceRecord[];
    addedCategoryNameList?: string[];
    ingest?: Ingest;
  }): Promise<void> => {
    const transactionListBefore = await reads.loadTransactionList(account);
    const categoryNameListBefore = await reads.loadCategoryNameList(account);

    const preview = await requests.previewOverHttp(account, recordList);
    const counts = await ingest(account, recordList);

    expectPreviewAndCounts({
      preview,
      counts,
      expected: {
        newRows: addedRecordList.length,
        duplicateRows: recordList.length - addedRecordList.length,
        categoryNameList: addedCategoryNameList,
      },
    });
    expectOnlyAdded(
      transactionListBefore,
      await reads.loadTransactionList(account),
      addedRecordList,
    );
    expect(countByName(await reads.loadCategoryNameList(account))).toEqual(
      countByName([...categoryNameListBefore, ...addedCategoryNameList]),
    );
  };

  return { ...requests, ...reads, ...buildAccountChanges(options), expectIngestAddsOnly };
};
