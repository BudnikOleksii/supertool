import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { drizzle } from 'drizzle-orm/node-postgres';
import { EventEmitter, once } from 'node:events';
import { Pool } from 'pg';
import { pino } from 'pino';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { SeedSourceRecord } from '../../src/shared/transaction-import/seed.types.js';
import type { ImportAccount, PreviewBody } from '../helpers/import-client.js';

import { generateId } from '../../src/database/generate-id.js';
import { runWithUserImportLock } from '../../src/database/run-with-user-import-lock.js';
import { transactions } from '../../src/database/schemas/transactions.js';
import { seedTransactions } from '../../src/database/seeds/seed-transactions.js';
import { buildImportKeyList } from '../../src/shared/transaction-import/build-import-key.js';
import { createHttpClient } from '../helpers/http-client.js';
import { buildImportRecord, countByName, createImportClient } from '../helpers/import-client.js';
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
import { waitForBlockedConnections } from '../helpers/wait-for-blocked-connections.js';

const TEST_TIMEOUT_MS = 60_000;
const IMPORT_PATH = '/api/v1/transactions/import';
const CATEGORIES_PATH = '/api/v1/transaction-categories';

const KNOWN_RECORD = buildImportRecord({ Amount: '1.00' });
const NEW_FOOD_RECORD = buildImportRecord({ Amount: '2.00' });
const TRANSPORT_RECORD = buildImportRecord({
  Amount: '3.00',
  Category: 'Transport',
  Subcategory: 'Other',
});
const HOME_RECORD = buildImportRecord({
  Amount: '4.00',
  Category: 'Home',
  Subcategory: 'Other',
});
const FILE_RECORD_LIST = [KNOWN_RECORD, NEW_FOOD_RECORD, TRANSPORT_RECORD, HOME_RECORD];

let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let pool: Pool | undefined = undefined;
let baseUrl = '';

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const httpClient = createHttpClient(() => baseUrl);
const {
  signInNewUser,
  previewOverHttp,
  requestImport,
  importOverHttp,
  loadTransactionList,
  loadCategoryNameList,
  enterByHand,
} = createImportClient({ getBaseUrl: () => baseUrl, getPool });

const signInWithKnownRecord = async (suffix: string): Promise<ImportAccount> => {
  const account = await signInNewUser(suffix);
  await importOverHttp(account, [KNOWN_RECORD]);

  return account;
};

const getOnlyTransaction = async (account: ImportAccount) => {
  const [transaction, ...otherList] = await loadTransactionList(account);
  if (!transaction || otherList.length > 0) {
    throw new Error('expected an account with one transaction');
  }

  return transaction;
};

const createCategory = async ({ cookie }: ImportAccount, name: string): Promise<string> => {
  const response = await httpClient.postJson(CATEGORIES_PATH, { name, type: 'expense' }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);

  const { id } = await httpClient.readJson<{ id: string }>(response);

  return id;
};

const deleteOnlyTransaction = async (account: ImportAccount): Promise<void> => {
  const { id } = await getOnlyTransaction(account);
  const response = await httpClient.deleteJson(
    `/api/v1/transactions/${id}`,
    undefined,
    account.cookie,
  );
  expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
};

const loadAccountState = async (account: ImportAccount) => {
  const transactionList = await loadTransactionList(account);
  const categoryNameList = await loadCategoryNameList(account);

  return { transactionList, categoryCountByName: countByName(categoryNameList) };
};

const expectConflict = async (response: Response): Promise<void> => {
  expect(response.status).toBe(HTTP_STATUS_CODE.Conflict);
  expect(await httpClient.readJson(response)).toMatchObject({ code: ErrorCode.Conflict });
};

const expectImportRefused = async (
  account: ImportAccount,
  recordList: SeedSourceRecord[],
  previewToken: string,
): Promise<void> => {
  const stateBefore = await loadAccountState(account);

  await expectConflict(await requestImport(account, recordList, [previewToken]));

  expect(await loadAccountState(account)).toEqual(stateBefore);
};

const expectImportAddsWhatPreviewNamed = async (
  account: ImportAccount,
  recordList: SeedSourceRecord[],
  preview: PreviewBody,
): Promise<void> => {
  const transactionListBefore = await loadTransactionList(account);
  const categoryNameListBefore = await loadCategoryNameList(account);

  const response = await requestImport(account, recordList, [preview.previewToken]);

  expect(response.status).toBe(HTTP_STATUS_CODE.Created);
  expect(await httpClient.readJson(response)).toMatchObject({
    inserted: preview.newRows,
    skippedDuplicates: preview.duplicateRows,
  });
  const stateAfter = await loadAccountState(account);
  expect(stateAfter.transactionList).toHaveLength(transactionListBefore.length + preview.newRows);
  expect(stateAfter.categoryCountByName).toEqual(
    countByName([
      ...categoryNameListBefore,
      ...preview.topLevelCategoriesToCreateList,
      ...preview.childCategoriesToCreateList,
    ]),
  );
};

const holdUserLockAndStore = async (
  account: ImportAccount,
  record: SeedSourceRecord,
): Promise<{ commit: () => Promise<void> }> => {
  const { categoryId } = await getOnlyTransaction(account);
  const [importKey] = buildImportKeyList([record]);
  const gate = new EventEmitter();
  const rowStored = once(gate, 'stored');
  const holding = runWithUserImportLock({
    db: drizzle(getPool()),
    userId: account.userId,
    run: async (tx) => {
      const released = once(gate, 'released');
      await tx.insert(transactions).values({
        id: generateId(),
        userId: account.userId,
        categoryId,
        type: 'expense',
        amount: record.Amount,
        currency: record.Currency,
        date: record.Date,
        note: '',
        importKey,
      });
      gate.emit('stored');
      await released;
    },
  });
  await Promise.race([rowStored, holding]);

  return {
    commit: async () => {
      gate.emit('released');
      await holding;
    },
  };
};

const holdNewCategory = async (
  { userId }: ImportAccount,
  name: string,
): Promise<{ commit: () => Promise<void> }> => {
  const client = await getPool().connect();
  await client.query('BEGIN');
  await client.query(
    `INSERT INTO transaction_categories (id, user_id, name, type) VALUES ($1, $2, $3, 'expense')`,
    [generateId(), userId, name],
  );

  return {
    commit: async () => {
      await client.query('COMMIT');
      client.release();
    },
  };
};

const importWhileBlocked = async ({
  account,
  recordList,
  previewToken,
  commit,
}: {
  account: ImportAccount;
  recordList: SeedSourceRecord[];
  previewToken: string;
  commit: () => Promise<void>;
}): Promise<Response> => {
  const importing = requestImport(account, recordList, [previewToken]);
  await waitForBlockedConnections(getPool(), 1).finally(commit);

  return importing;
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

describe('an import with the token of its preview', () => {
  it('adds the rows and categories that the preview named when nothing changed', async () => {
    const account = await signInWithKnownRecord('token-unchanged');
    const preview = await previewOverHttp(account, FILE_RECORD_LIST);

    expect(preview).toMatchObject({
      newRows: 3,
      duplicateRows: 1,
      topLevelCategoriesToCreateList: ['Transport', 'Home'],
      childCategoriesToCreateList: ['Other', 'Other'],
      previewToken: expect.any(String),
    });
    await expectImportAddsWhatPreviewNamed(account, FILE_RECORD_LIST, preview);
  });

  it('is refused when a row of the file became known', async () => {
    const account = await signInWithKnownRecord('token-row-known');
    const { previewToken } = await previewOverHttp(account, FILE_RECORD_LIST);
    await importOverHttp(account, [NEW_FOOD_RECORD]);

    await expectImportRefused(account, FILE_RECORD_LIST, previewToken);
  });

  it('is refused when a known row is new again', async () => {
    const account = await signInWithKnownRecord('token-row-new');
    const { previewToken } = await previewOverHttp(account, FILE_RECORD_LIST);
    await deleteOnlyTransaction(account);

    await expectImportRefused(account, FILE_RECORD_LIST, previewToken);
  });

  it('is refused when a category to create was created by hand', async () => {
    const account = await signInWithKnownRecord('token-category');
    const { previewToken } = await previewOverHttp(account, FILE_RECORD_LIST);
    await createCategory(account, 'Home');

    await expectImportRefused(account, FILE_RECORD_LIST, previewToken);
  });

  it('adds the rows when a change does not touch the result', async () => {
    const account = await signInWithKnownRecord('token-other-change');
    const preview = await previewOverHttp(account, FILE_RECORD_LIST);
    const categoryId = await createCategory(account, 'Not in the file');
    await enterByHand(account, { ...(await getOnlyTransaction(account)), categoryId });

    await expectImportAddsWhatPreviewNamed(account, FILE_RECORD_LIST, preview);
  });

  it('is refused when the token is empty', async () => {
    const account = await signInNewUser('token-empty');

    await expectImportRefused(account, FILE_RECORD_LIST, '');
  });

  it('is refused with 400 when the request has two tokens', async () => {
    const account = await signInWithKnownRecord('token-twice');
    const { previewToken } = await previewOverHttp(account, FILE_RECORD_LIST);
    const stateBefore = await loadAccountState(account);

    const response = await requestImport(account, FILE_RECORD_LIST, [previewToken, previewToken]);

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
    expect(await httpClient.readJson(response)).toMatchObject({ code: ErrorCode.ValidationError });
    expect(await loadAccountState(account)).toEqual(stateBefore);
  });
});

describe('a change while an import with a token runs', { timeout: TEST_TIMEOUT_MS }, () => {
  it('refuses the import when a row became known while it waited for another import', async () => {
    const account = await signInWithKnownRecord('token-race-lock');
    const { previewToken } = await previewOverHttp(account, FILE_RECORD_LIST);
    const { commit } = await holdUserLockAndStore(account, NEW_FOOD_RECORD);

    const response = await importWhileBlocked({
      account,
      recordList: FILE_RECORD_LIST,
      previewToken,
      commit,
    });

    await expectConflict(response);
    const { transactionList, categoryCountByName } = await loadAccountState(account);
    expect(transactionList.map(({ amount }) => amount)).toEqual([
      KNOWN_RECORD.Amount,
      NEW_FOOD_RECORD.Amount,
    ]);
    expect(categoryCountByName).toEqual(countByName(['Food']));
  });

  it('refuses the import when a category appeared before it could create it', async () => {
    const account = await signInWithKnownRecord('token-race-category');
    const { previewToken } = await previewOverHttp(account, FILE_RECORD_LIST);
    const { commit } = await holdNewCategory(account, 'Home');

    const response = await importWhileBlocked({
      account,
      recordList: FILE_RECORD_LIST,
      previewToken,
      commit,
    });

    await expectConflict(response);
    const { transactionList, categoryCountByName } = await loadAccountState(account);
    expect(transactionList.map(({ amount }) => amount)).toEqual([KNOWN_RECORD.Amount]);
    expect(categoryCountByName).toEqual(countByName(['Food', 'Home']));
  });
});

describe('an import without a token', () => {
  it('adds the rows that are new at this moment', async () => {
    const account = await signInWithKnownRecord('no-token');
    const preview = await previewOverHttp(account, FILE_RECORD_LIST);
    await importOverHttp(account, [NEW_FOOD_RECORD]);

    const counts = await importOverHttp(account, FILE_RECORD_LIST);

    expect(preview).toMatchObject({ newRows: 3, duplicateRows: 1 });
    expect(counts).toEqual({
      inserted: 2,
      skippedDuplicates: 2,
      topLevelCreated: 2,
      childrenCreated: 2,
    });
  });

  it('answers a request without a body that the file is missing', async () => {
    const { cookie } = await signInNewUser('no-body');

    const response = await fetch(`${baseUrl}${IMPORT_PATH}`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
    expect(await httpClient.readJson(response)).toMatchObject({
      message: expect.stringContaining('File is required'),
    });
  });
});

describe('the token of another preview', () => {
  it('is refused for a file with another content', async () => {
    const account = await signInNewUser('token-other-file');
    const otherRecordList = [buildImportRecord({ Amount: '5.00' })];
    const { previewToken, ...preview } = await previewOverHttp(account, [KNOWN_RECORD]);
    const { previewToken: otherToken, ...otherPreview } = await previewOverHttp(
      account,
      otherRecordList,
    );

    expect(otherPreview).toEqual(preview);
    await expectImportRefused(account, otherRecordList, previewToken);
    const response = await requestImport(account, otherRecordList, [otherToken]);
    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
  });

  it('is refused for another user', async () => {
    const [account, otherAccount] = await Promise.all([
      signInNewUser('token-owner'),
      signInNewUser('token-other-user'),
    ]);
    const { previewToken, ...preview } = await previewOverHttp(account, FILE_RECORD_LIST);
    const { previewToken: otherToken, ...otherPreview } = await previewOverHttp(
      otherAccount,
      FILE_RECORD_LIST,
    );

    expect(otherPreview).toEqual(preview);
    await expectImportRefused(otherAccount, FILE_RECORD_LIST, previewToken);
    const response = await requestImport(otherAccount, FILE_RECORD_LIST, [otherToken]);
    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
  });
});

describe('the check of the result of an import', () => {
  it('stores and logs nothing when it throws', async () => {
    const account = await signInNewUser('check-throws');
    const logger = pino({ level: 'silent' });
    const logInfo = vi.spyOn(logger, 'info');
    const refusal = new Error('refused by the check');

    const importing = seedTransactions({
      db: drizzle(getPool()),
      userId: account.userId,
      recordList: FILE_RECORD_LIST,
      logger,
      checkResult: () => {
        throw refusal;
      },
    });

    await expect(importing).rejects.toBe(refusal);

    expect(logInfo).not.toHaveBeenCalled();
    expect(await loadAccountState(account)).toEqual({
      transactionList: [],
      categoryCountByName: new Map(),
    });
  });
});
