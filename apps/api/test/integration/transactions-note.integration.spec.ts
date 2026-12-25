import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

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

const TRANSACTIONS_PATH = '/api/v1/transactions';
const STORED_AMOUNT = '12.34';
const CHANGED_AMOUNT = '56.78';
const STORED_NOTE = 'Lunch';

interface SessionBody {
  user: { id: string };
}

interface ErrorBody {
  code: string;
  details?: { messages?: string[] };
}

interface TransactionBody {
  amount: string;
  note: string;
}

interface NoteFixture {
  userId: string;
  cookie: string;
  categoryId: string;
}

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { readJson, postJson, patchJson } = httpClient;
const { signUp, signInForCookie } = createAuthClient(httpClient);

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const prepareFixture = async (suffix: string): Promise<NoteFixture> => {
  const user = buildTestUser(suffix);
  const signUpBody = await readJson<SessionBody>(await signUp(user));
  const userId = signUpBody.user.id;
  const categoryId = generateId();

  await drizzle(getPool())
    .insert(transactionCategories)
    .values({ id: categoryId, userId, name: 'Food', type: 'expense' });

  return { userId, cookie: await signInForCookie(user), categoryId };
};

const insertTransaction = async ({ userId, categoryId }: NoteFixture): Promise<string> => {
  const id = generateId();

  await drizzle(getPool()).insert(transactions).values({
    id,
    userId,
    categoryId,
    type: 'expense',
    amount: STORED_AMOUNT,
    currency: 'UAH',
    date: '2025-02-15',
    note: STORED_NOTE,
  });

  return id;
};

const prepareRequestBody = (categoryId: string, amount: string) => ({
  type: 'expense',
  amount,
  currency: 'UAH',
  categoryId,
  date: '2025-02-15',
});

const loadTransactionList = async (userId: string): Promise<TransactionBody[]> =>
  drizzle(getPool())
    .select({ amount: transactions.amount, note: transactions.note })
    .from(transactions)
    .where(eq(transactions.userId, userId));

const verifyNoteRejected = async (response: Response): Promise<void> => {
  expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);

  const body = await readJson<ErrorBody>(response);

  expect(body.code).toBe(ErrorCode.ValidationError);
  expect(body.details?.messages).toContainEqual(expect.stringContaining('note'));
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

describe('the note of a transaction over HTTP (Testcontainers Postgres)', () => {
  it('rejects a new transaction with a null note and creates nothing', async () => {
    const { userId, cookie, categoryId } = await prepareFixture('note-create-null');

    const response = await postJson(
      TRANSACTIONS_PATH,
      { ...prepareRequestBody(categoryId, STORED_AMOUNT), note: null },
      cookie,
    );

    await verifyNoteRejected(response);
    expect(await loadTransactionList(userId)).toEqual([]);
  });

  it('rejects a changed transaction with a null note and keeps the stored values', async () => {
    const fixture = await prepareFixture('note-update-null');
    const transactionId = await insertTransaction(fixture);

    const response = await patchJson(
      `${TRANSACTIONS_PATH}/${transactionId}`,
      { ...prepareRequestBody(fixture.categoryId, CHANGED_AMOUNT), note: null },
      fixture.cookie,
    );

    await verifyNoteRejected(response);
    expect(await loadTransactionList(fixture.userId)).toEqual([
      { amount: STORED_AMOUNT, note: STORED_NOTE },
    ]);
  });

  it('stores an empty note for a new transaction without a note', async () => {
    const { userId, cookie, categoryId } = await prepareFixture('note-create-missing');

    const response = await postJson(
      TRANSACTIONS_PATH,
      prepareRequestBody(categoryId, STORED_AMOUNT),
      cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
    expect(await readJson<TransactionBody>(response)).toMatchObject({ note: '' });
    expect(await loadTransactionList(userId)).toEqual([{ amount: STORED_AMOUNT, note: '' }]);
  });

  it('stores an empty note for a changed transaction without a note', async () => {
    const fixture = await prepareFixture('note-update-missing');
    const transactionId = await insertTransaction(fixture);

    const response = await patchJson(
      `${TRANSACTIONS_PATH}/${transactionId}`,
      prepareRequestBody(fixture.categoryId, CHANGED_AMOUNT),
      fixture.cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(await readJson<TransactionBody>(response)).toMatchObject({ note: '' });
    expect(await loadTransactionList(fixture.userId)).toEqual([
      { amount: CHANGED_AMOUNT, note: '' },
    ]);
  });
});
