import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { asc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { generateId } from '../../src/database/generate-id.js';
import { transactionCategories } from '../../src/database/schemas/transaction-categories.js';
import { transactions } from '../../src/database/schemas/transactions.js';
import { users } from '../../src/database/schemas/users.js';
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
const EXPORT_PATH = `${TRANSACTIONS_PATH}/export`;
const BULK_DELETE_PATH = `${TRANSACTIONS_PATH}/bulk-delete`;
const CATEGORIES_PATH = '/api/v1/transaction-categories';
const PROFILE_PATH = '/api/v1/users/me';

const NUL_TEXT = 'a\u0000b';
const ENCODED_NUL_TEXT = 'a%00b';
const UNKNOWN_ID = 'unknown-id';
const STORED_NOTE = 'Lunch';
const NOTE_WITH_CONTROL_CHARACTERS = 'a\tb\r\nc\nd\u0001e\u007Ff';
const NAME_WITH_CONTROL_CHARACTER = 'a\u0001b';

interface SessionBody {
  user: { id: string };
}

interface ErrorBody {
  code: string;
  details?: { messages?: string[] };
}

interface TransactionListBody {
  data: { id: string }[];
}

interface StoredIds {
  categoryId: string;
  childCategoryId: string;
  otherCategoryId: string;
  transactionId: string;
}

interface NulFixture extends StoredIds {
  userId: string;
  cookie: string;
}

interface RejectedWrite {
  name: string;
  field: string;
  send: (fixture: NulFixture) => Promise<Response>;
}

interface IdRequest {
  name: string;
  send: (id: string, fixture: NulFixture) => Promise<Response>;
}

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { readJson, getJson, postJson, patchJson, deleteJson } = httpClient;
const { signUp, signInForCookie } = createAuthClient(httpClient);

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const insertStoredData = async (userId: string): Promise<StoredIds> => {
  const storedIds = {
    categoryId: generateId(),
    childCategoryId: generateId(),
    otherCategoryId: generateId(),
    transactionId: generateId(),
  };
  const { categoryId, childCategoryId, otherCategoryId, transactionId } = storedIds;
  const database = drizzle(getPool());

  await database.insert(transactionCategories).values([
    { id: categoryId, userId, name: 'Food', type: 'expense' },
    { id: otherCategoryId, userId, name: 'Home', type: 'expense' },
    { id: childCategoryId, userId, name: 'Cafe', type: 'expense', parentId: categoryId },
  ]);
  await database.insert(transactions).values({
    id: transactionId,
    userId,
    categoryId,
    type: 'expense',
    amount: '12.34',
    currency: 'UAH',
    date: '2025-02-15',
    note: STORED_NOTE,
  });

  return storedIds;
};

const prepareFixture = async (): Promise<NulFixture> => {
  const user = buildTestUser(`nul-${generateId()}`);
  const signUpBody = await readJson<SessionBody>(await signUp(user));
  const userId = signUpBody.user.id;

  return {
    ...(await insertStoredData(userId)),
    userId,
    cookie: await signInForCookie(user),
  };
};

const prepareTransactionBody = ({ categoryId }: NulFixture) => ({
  type: 'expense',
  amount: '56.78',
  currency: 'UAH',
  categoryId,
  date: '2025-02-16',
  note: 'Changed',
});

const loadStoredData = async (userId: string) => {
  const database = drizzle(getPool());

  return {
    transactionList: await database
      .select()
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .orderBy(asc(transactions.id)),
    categoryList: await database
      .select()
      .from(transactionCategories)
      .where(eq(transactionCategories.userId, userId))
      .orderBy(asc(transactionCategories.id)),
    profileList: await database.select().from(users).where(eq(users.id, userId)),
  };
};

const verifyRejected = async (response: Response, field: string): Promise<void> => {
  expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);

  const body = await readJson<ErrorBody>(response);

  expect(body.code).toBe(ErrorCode.ValidationError);
  expect(body.details?.messages).toEqual([`${field} must not contain the character U+0000`]);
};

const REJECTED_WRITE_LIST: RejectedWrite[] = [
  ...['note', 'categoryId'].flatMap((field): RejectedWrite[] => [
    {
      name: 'POST a transaction',
      field,
      send: async (fixture) =>
        postJson(
          TRANSACTIONS_PATH,
          { ...prepareTransactionBody(fixture), [field]: NUL_TEXT },
          fixture.cookie,
        ),
    },
    {
      name: 'PATCH a transaction',
      field,
      send: async (fixture) =>
        patchJson(
          `${TRANSACTIONS_PATH}/${fixture.transactionId}`,
          { ...prepareTransactionBody(fixture), [field]: NUL_TEXT },
          fixture.cookie,
        ),
    },
  ]),
  {
    name: 'POST a bulk delete',
    field: 'idList',
    send: async ({ transactionId, cookie }) =>
      postJson(BULK_DELETE_PATH, { idList: [transactionId, NUL_TEXT] }, cookie),
  },
  ...['name', 'parentId'].flatMap((field): RejectedWrite[] => [
    {
      name: 'POST a category',
      field,
      send: async ({ cookie }) =>
        postJson(CATEGORIES_PATH, { name: 'New', type: 'expense', [field]: NUL_TEXT }, cookie),
    },
    {
      name: 'PATCH a category',
      field,
      send: async ({ childCategoryId, cookie }) =>
        patchJson(
          `${CATEGORIES_PATH}/${childCategoryId}`,
          { name: 'Changed', [field]: NUL_TEXT },
          cookie,
        ),
    },
  ]),
  ...['reassignTransactionsToCategoryId', 'reassignChildrenToParentId'].map(
    (field): RejectedWrite => ({
      name: 'DELETE a category',
      field,
      send: async ({ categoryId, otherCategoryId, cookie }) =>
        deleteJson(
          `${CATEGORIES_PATH}/${categoryId}`,
          {
            reassignTransactionsToCategoryId: otherCategoryId,
            reassignChildrenToParentId: otherCategoryId,
            [field]: NUL_TEXT,
          },
          cookie,
        ),
    }),
  ),
  ...['firstName', 'lastName'].map((field): RejectedWrite => ({
    name: 'PATCH the profile',
    field,
    send: async ({ cookie }) =>
      patchJson(PROFILE_PATH, { onboardingCompleted: true, [field]: NUL_TEXT }, cookie),
  })),
];

const ID_REQUEST_LIST: IdRequest[] = [
  {
    name: 'GET /transactions/:id',
    send: async (id, { cookie }) => getJson(`${TRANSACTIONS_PATH}/${id}`, cookie),
  },
  {
    name: 'PATCH /transactions/:id',
    send: async (id, fixture) =>
      patchJson(`${TRANSACTIONS_PATH}/${id}`, prepareTransactionBody(fixture), fixture.cookie),
  },
  {
    name: 'DELETE /transactions/:id',
    send: async (id, { cookie }) => deleteJson(`${TRANSACTIONS_PATH}/${id}`, {}, cookie),
  },
  {
    name: 'PATCH /transaction-categories/:id',
    send: async (id, { cookie }) =>
      patchJson(`${CATEGORIES_PATH}/${id}`, { name: 'Changed' }, cookie),
  },
  {
    name: 'DELETE /transaction-categories/:id',
    send: async (id, { cookie }) => deleteJson(`${CATEGORIES_PATH}/${id}`, {}, cookie),
  },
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

describe('the character U+0000 in a request body over HTTP (Testcontainers Postgres)', () => {
  it.each(REJECTED_WRITE_LIST)(
    '$name with U+0000 in $field answers 400 and changes nothing',
    async ({ field, send }) => {
      const fixture = await prepareFixture();
      const storedData = await loadStoredData(fixture.userId);

      await verifyRejected(await send(fixture), field);
      expect(await loadStoredData(fixture.userId)).toEqual(storedData);
    },
  );

  it('stores a note with other control characters and line breaks unchanged', async () => {
    const fixture = await prepareFixture();

    const response = await postJson(
      TRANSACTIONS_PATH,
      { ...prepareTransactionBody(fixture), note: NOTE_WITH_CONTROL_CHARACTERS },
      fixture.cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
    expect(await readJson(response)).toMatchObject({ note: NOTE_WITH_CONTROL_CHARACTERS });

    const { transactionList } = await loadStoredData(fixture.userId);

    expect(transactionList.map(({ note }) => note)).toContain(NOTE_WITH_CONTROL_CHARACTERS);
  });

  it('stores a category name with another control character unchanged', async () => {
    const { userId, cookie } = await prepareFixture();

    const response = await postJson(
      CATEGORIES_PATH,
      { name: NAME_WITH_CONTROL_CHARACTER, type: 'expense' },
      cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
    expect(await readJson(response)).toMatchObject({ name: NAME_WITH_CONTROL_CHARACTER });

    const { categoryList } = await loadStoredData(userId);

    expect(categoryList.map(({ name }) => name)).toContain(NAME_WITH_CONTROL_CHARACTER);
  });

  it('stores a first name with another control character unchanged', async () => {
    const { userId, cookie } = await prepareFixture();

    const response = await patchJson(
      PROFILE_PATH,
      { firstName: NAME_WITH_CONTROL_CHARACTER },
      cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(await readJson(response)).toMatchObject({ firstName: NAME_WITH_CONTROL_CHARACTER });

    const { profileList } = await loadStoredData(userId);

    expect(profileList).toMatchObject([{ firstName: NAME_WITH_CONTROL_CHARACTER }]);
  });
});

describe('the character U+0000 in a query over HTTP (Testcontainers Postgres)', () => {
  it.each([
    { path: TRANSACTIONS_PATH, query: '', field: 'search' },
    { path: TRANSACTIONS_PATH, query: '', field: 'categoryId' },
    { path: EXPORT_PATH, query: 'format=csv&', field: 'categoryId' },
    { path: EXPORT_PATH, query: 'format=csv&', field: 'search' },
  ])('GET $path with U+0000 in $field answers 400', async ({ path, query, field }) => {
    const { cookie } = await prepareFixture();

    const response = await getJson(`${path}?${query}${field}=${ENCODED_NUL_TEXT}`, cookie);

    await verifyRejected(response, field);
  });

  it.each(['dateFrom', 'type', 'page'])(
    'names %s, which accepts a closed set of values',
    async (field) => {
      const { cookie } = await prepareFixture();

      const response = await getJson(`${TRANSACTIONS_PATH}?${field}=${ENCODED_NUL_TEXT}`, cookie);
      const body = await readJson<ErrorBody>(response);

      expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
      expect(body.code).toBe(ErrorCode.ValidationError);
      expect(body.details?.messages).toContainEqual(expect.stringContaining(field));
    },
  );

  it('ignores an unknown parameter with U+0000', async () => {
    const { cookie, transactionId } = await prepareFixture();

    const response = await getJson(`${TRANSACTIONS_PATH}?unknown=${ENCODED_NUL_TEXT}`, cookie);
    const body = await readJson<TransactionListBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(body.data.map(({ id }) => id)).toEqual([transactionId]);
  });

  it('finds a transaction with a search without U+0000', async () => {
    const { cookie, transactionId } = await prepareFixture();

    const response = await getJson(`${TRANSACTIONS_PATH}?search=${STORED_NOTE}`, cookie);
    const body = await readJson<TransactionListBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(body.data.map(({ id }) => id)).toEqual([transactionId]);
  });
});

describe('the character U+0000 in an id over HTTP (Testcontainers Postgres)', () => {
  it.each(ID_REQUEST_LIST)(
    '$name with U+0000 answers 400 and changes nothing',
    async ({ send }) => {
      const fixture = await prepareFixture();
      const storedData = await loadStoredData(fixture.userId);

      await verifyRejected(await send(ENCODED_NUL_TEXT, fixture), 'id');
      expect(await loadStoredData(fixture.userId)).toEqual(storedData);
    },
  );

  it.each(ID_REQUEST_LIST)('$name with an unknown id answers 404', async ({ send }) => {
    const response = await send(UNKNOWN_ID, await prepareFixture());

    expect(response.status).toBe(HTTP_STATUS_CODE.NotFound);
    expect(await readJson<ErrorBody>(response)).toMatchObject({ code: ErrorCode.NotFound });
  });
});
