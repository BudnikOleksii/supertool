import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { generateId } from '../../src/database/generate-id.js';
import { transactionCategories } from '../../src/database/schemas/transaction-categories.js';
import { transactions } from '../../src/database/schemas/transactions.js';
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

const BULK_DELETE_PATH = '/api/v1/transactions/bulk-delete';

interface SessionBody {
  user: { id: string };
}

interface ErrorBody {
  code: string;
  details?: { messages?: string[] };
}

interface BulkDeleteFixture {
  userId: string;
  cookie: string;
  idList: string[];
}

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { readJson, postJson } = httpClient;
const { signUp, signInForCookie } = createAuthClient(httpClient);

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const insertTransactionList = async (userId: string): Promise<string[]> => {
  const database = drizzle(getPool());
  const categoryId = generateId();
  const idList = Array.from({ length: MAX_BULK_DELETE_IDS + 1 }, () => generateId());

  await database
    .insert(transactionCategories)
    .values({ id: categoryId, userId, name: 'Groceries', type: 'expense' });
  await database.insert(transactions).values(
    idList.map((id) => ({
      id,
      userId,
      categoryId,
      type: 'expense' as const,
      amount: '12.34',
      currency: 'UAH',
      date: '2025-02-15',
    })),
  );

  return idList;
};

const prepareFixture = async (suffix: string): Promise<BulkDeleteFixture> => {
  const user = buildTestUser(suffix);
  const signUpBody = await readJson<SessionBody>(await signUp(user));
  const userId = signUpBody.user.id;

  return {
    userId,
    cookie: await signInForCookie(user),
    idList: await insertTransactionList(userId),
  };
};

const loadTransactionIdList = async (userId: string): Promise<string[]> => {
  const rowList = await drizzle(getPool())
    .select({ id: transactions.id })
    .from(transactions)
    .where(eq(transactions.userId, userId));

  return rowList.map((row) => row.id);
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

describe('transactions bulk delete over HTTP (Testcontainers Postgres)', () => {
  it('rejects one id above the cap and deletes nothing', async () => {
    const { userId, cookie, idList } = await prepareFixture('bulk-delete-above-cap');

    const response = await postJson(BULK_DELETE_PATH, { idList }, cookie);
    const body = await readJson<ErrorBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
    expect(body.code).toBe(ErrorCode.ValidationError);
    expect(body.details?.messages).toContainEqual(expect.stringContaining('idList'));
    expect(await loadTransactionIdList(userId)).toHaveLength(idList.length);
  });

  it('accepts exactly the capped number of ids', async () => {
    const { userId, cookie, idList } = await prepareFixture('bulk-delete-at-cap');

    const response = await postJson(
      BULK_DELETE_PATH,
      { idList: idList.slice(0, MAX_BULK_DELETE_IDS) },
      cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(await readJson(response)).toEqual({
      deletedCount: MAX_BULK_DELETE_IDS,
      failedList: [],
    });
    expect(await loadTransactionIdList(userId)).toEqual(idList.slice(MAX_BULK_DELETE_IDS));
  });
});
