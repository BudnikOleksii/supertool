import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CATEGORY_MONTHLY_LIMIT_REFUSAL_REASON } from '@supertool/config/src/api-limits/category';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { buildTestUser, createAuthClient } from '../helpers/auth-client.js';
import { holdStoredCategory } from '../helpers/hold-rows.js';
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
import { waitForBlockedConnections } from '../helpers/wait-for-blocked-connections.js';

const TEST_TIMEOUT_MS = 60_000;
const ONE_BLOCKED = 1;
const TWO_BLOCKED = 2;
const CATEGORIES_PATH = '/api/v1/transaction-categories';
const TRANSACTIONS_PATH = '/api/v1/transactions';
const PROFILE_PATH = '/api/v1/users/me';
const CHECK_VIOLATION = '23514';

const LIMIT = { amount: '5000', currency: 'UAH' };
const STORED_LIMIT = { amount: '5000.00', currency: 'UAH' };
const OTHER_LIMIT = { amount: '6000.5', currency: 'UAH' };
const STORED_OTHER_LIMIT = { amount: '6000.50', currency: 'UAH' };

interface MonthlyLimit {
  amount: string;
  currency: string;
}

interface CategoryBody {
  id: string;
  name: string;
  type: string;
  parentId: string | null;
  monthlyLimit: MonthlyLimit | null;
}

interface ErrorBody {
  code: string;
  details?: { reason?: string };
}

interface NewCategory {
  name: string;
  type?: string;
  parentId?: string;
  monthlyLimit?: unknown;
}

let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let pool: Pool | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { readJson, getJson, postJson, patchJson, deleteJson } = httpClient;
const { registerAndSignIn } = createAuthClient(httpClient);

const requirePool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }

  return pool;
};

const setDefaultCurrency = async (cookie: string, defaultCurrency: string): Promise<void> => {
  const response = await patchJson(PROFILE_PATH, { defaultCurrency }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
};

const signInWithCurrency = async (suffix: string, currency = 'UAH'): Promise<string> => {
  const cookie = await registerAndSignIn(buildTestUser(suffix));
  await setDefaultCurrency(cookie, currency);

  return cookie;
};

const postCategory = async (cookie: string, body: NewCategory): Promise<Response> =>
  postJson(CATEGORIES_PATH, { type: 'expense', ...body }, cookie);

const createCategory = async (cookie: string, body: NewCategory): Promise<CategoryBody> => {
  const response = await postCategory(cookie, body);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);

  return readJson<CategoryBody>(response);
};

const patchCategory = async (cookie: string, id: string, body: unknown): Promise<Response> =>
  patchJson(`${CATEGORIES_PATH}/${id}`, body, cookie);

const updateCategory = async (cookie: string, id: string, body: unknown): Promise<CategoryBody> => {
  const response = await patchCategory(cookie, id, body);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<CategoryBody>(response);
};

const listCategories = async (cookie: string): Promise<CategoryBody[]> =>
  readJson<CategoryBody[]>(await getJson(CATEGORIES_PATH, cookie));

const loadLimitByName = async (cookie: string): Promise<Record<string, MonthlyLimit | null>> => {
  const categoryList = await listCategories(cookie);

  return Object.fromEntries(categoryList.map(({ name, monthlyLimit }) => [name, monthlyLimit]));
};

const expectRefused = async ({
  cookie,
  send,
  status,
  code,
  reason,
}: {
  cookie: string;
  send: () => Promise<Response>;
  status: number;
  code: string;
  reason?: string;
}): Promise<void> => {
  const categoryListBefore = await listCategories(cookie);

  const response = await send();

  expect(response.status).toBe(status);
  const body = await readJson<ErrorBody>(response);
  expect(body.code).toBe(code);
  expect(body.details?.reason).toBe(reason);
  expect(await listCategories(cookie)).toEqual(categoryListBefore);
};

const expectUnprocessable = async (
  cookie: string,
  send: () => Promise<Response>,
  reason?: string,
): Promise<void> =>
  expectRefused({
    cookie,
    send,
    status: HTTP_STATUS_CODE.UnprocessableEntity,
    code: ErrorCode.UnprocessableEntity,
    ...(reason === undefined ? {} : { reason }),
  });

const expectInvalid = async (cookie: string, send: () => Promise<Response>): Promise<void> =>
  expectRefused({
    cookie,
    send,
    status: HTTP_STATUS_CODE.BadRequest,
    code: ErrorCode.ValidationError,
  });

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

describe('a monthly limit is stored and returned (Testcontainers Postgres)', () => {
  it('creates a category with a limit, and one without', async () => {
    const cookie = await signInWithCurrency('limit-create');

    const food = await createCategory(cookie, { name: 'Food', monthlyLimit: LIMIT });
    const pets = await createCategory(cookie, { name: 'Pets' });

    expect(food.monthlyLimit).toEqual(STORED_LIMIT);
    expect(pets.monthlyLimit).toBeNull();
    expect(await loadLimitByName(cookie)).toEqual({ Food: STORED_LIMIT, Pets: null });
  });

  it('sets a limit on an old category and replaces it', async () => {
    const cookie = await signInWithCurrency('limit-replace');
    const { id } = await createCategory(cookie, { name: 'Food' });

    const limited = await updateCategory(cookie, id, { monthlyLimit: LIMIT });
    const replaced = await updateCategory(cookie, id, { monthlyLimit: OTHER_LIMIT });

    expect(limited.monthlyLimit).toEqual(STORED_LIMIT);
    expect(replaced).toMatchObject({ name: 'Food', monthlyLimit: STORED_OTHER_LIMIT });
    expect(await loadLimitByName(cookie)).toEqual({ Food: STORED_OTHER_LIMIT });
  });

  it('keeps the largest amount exactly', async () => {
    const cookie = await signInWithCurrency('limit-largest');
    const largestLimit = { amount: '999999999999.99', currency: 'UAH' };

    await createCategory(cookie, { name: 'Food', monthlyLimit: largestLimit });

    expect(await loadLimitByName(cookie)).toEqual({ Food: largestLimit });
  });
});

describe('a monthly limit changes only when a client changes it (Testcontainers Postgres)', () => {
  it('stays when the default currency changes and the category is renamed', async () => {
    const cookie = await signInWithCurrency('limit-rename');
    const { id } = await createCategory(cookie, { name: 'Food', monthlyLimit: LIMIT });
    await createCategory(cookie, { name: 'Travel', monthlyLimit: OTHER_LIMIT });

    await setDefaultCurrency(cookie, 'USD');
    expect(await loadLimitByName(cookie)).toEqual({
      Food: STORED_LIMIT,
      Travel: STORED_OTHER_LIMIT,
    });

    const renamed = await updateCategory(cookie, id, { name: 'Meals', parentId: null });
    expect(renamed).toMatchObject({ name: 'Meals', monthlyLimit: STORED_LIMIT });
    expect(await loadLimitByName(cookie)).toEqual({
      Meals: STORED_LIMIT,
      Travel: STORED_OTHER_LIMIT,
    });
  });

  it('is removed by null alone', async () => {
    const cookie = await signInWithCurrency('limit-remove');
    const { id } = await createCategory(cookie, { name: 'Food', monthlyLimit: LIMIT });

    const updated = await updateCategory(cookie, id, { monthlyLimit: null });

    expect(updated).toMatchObject({ name: 'Food', monthlyLimit: null });
    expect(await loadLimitByName(cookie)).toEqual({ Food: null });
  });

  it('refuses null in a new category', async () => {
    const cookie = await signInWithCurrency('limit-create-null');

    await expectInvalid(cookie, async () =>
      postCategory(cookie, { name: 'Food', monthlyLimit: null }),
    );
  });

  it('refuses a wrong amount on create and on update', async () => {
    const cookie = await signInWithCurrency('limit-wrong-amount');
    const { id } = await createCategory(cookie, { name: 'Food', monthlyLimit: LIMIT });
    const monthlyLimit = { amount: '1.234', currency: 'UAH' };

    await expectInvalid(cookie, async () => postCategory(cookie, { name: 'Pets', monthlyLimit }));
    await expectInvalid(cookie, async () => patchCategory(cookie, id, { monthlyLimit }));
  });
});

describe('a monthly limit is accepted only in the default currency (Testcontainers Postgres)', () => {
  it('refuses another known currency on create and on update', async () => {
    const cookie = await signInWithCurrency('limit-other-currency', 'USD');
    const { id } = await createCategory(cookie, { name: 'Food' });
    const reason = CATEGORY_MONTHLY_LIMIT_REFUSAL_REASON.currencyNotDefault;

    await expectUnprocessable(
      cookie,
      async () => postCategory(cookie, { name: 'Pets', monthlyLimit: LIMIT }),
      reason,
    );
    await expectUnprocessable(
      cookie,
      async () => patchCategory(cookie, id, { name: 'Meals', monthlyLimit: LIMIT }),
      reason,
    );
  });

  it('refuses every limit of a user without a default currency', async () => {
    const cookie = await registerAndSignIn(buildTestUser('limit-no-currency'));
    const { id } = await createCategory(cookie, { name: 'Food' });
    const reason = CATEGORY_MONTHLY_LIMIT_REFUSAL_REASON.currencyNotDefault;

    await expectUnprocessable(
      cookie,
      async () => postCategory(cookie, { name: 'Pets', monthlyLimit: LIMIT }),
      reason,
    );
    await expectUnprocessable(
      cookie,
      async () => patchCategory(cookie, id, { name: 'Meals', monthlyLimit: LIMIT }),
      reason,
    );
  });
});

describe('only a main expense category accepts a monthly limit (Testcontainers Postgres)', () => {
  it('refuses a limit of an income category on create and on update', async () => {
    const cookie = await signInWithCurrency('limit-income');
    const { id } = await createCategory(cookie, { name: 'Salary', type: 'income' });

    await expectUnprocessable(cookie, async () =>
      postCategory(cookie, { name: 'Bonus', type: 'income', monthlyLimit: LIMIT }),
    );
    await expectUnprocessable(cookie, async () =>
      patchCategory(cookie, id, { name: 'Wage', monthlyLimit: LIMIT }),
    );
  });

  it('refuses a limit of a new subcategory and of a stored one', async () => {
    const cookie = await signInWithCurrency('limit-subcategory');
    const food = await createCategory(cookie, { name: 'Food' });
    const groceries = await createCategory(cookie, { name: 'Groceries', parentId: food.id });

    await expectUnprocessable(cookie, async () =>
      postCategory(cookie, { name: 'Lunch', parentId: food.id, monthlyLimit: LIMIT }),
    );
    await expectUnprocessable(cookie, async () =>
      patchCategory(cookie, groceries.id, { name: 'Market', monthlyLimit: LIMIT }),
    );
  });

  it('answers a limit for the income category of another user with 404', async () => {
    const ownerCookie = await signInWithCurrency('limit-owner');
    const { id } = await createCategory(ownerCookie, { name: 'Salary', type: 'income' });
    const cookie = await signInWithCurrency('limit-stranger');

    await expectRefused({
      cookie: ownerCookie,
      send: async () => patchCategory(cookie, id, { monthlyLimit: LIMIT }),
      status: HTTP_STATUS_CODE.NotFound,
      code: ErrorCode.NotFound,
    });
  });

  it('refuses a limit together with a new parent', async () => {
    const cookie = await signInWithCurrency('limit-with-parent');
    const food = await createCategory(cookie, { name: 'Food' });
    const travel = await createCategory(cookie, { name: 'Travel', monthlyLimit: LIMIT });

    await expectUnprocessable(cookie, async () =>
      patchCategory(cookie, travel.id, { parentId: food.id, monthlyLimit: OTHER_LIMIT }),
    );
    expect(await loadLimitByName(cookie)).toEqual({ Food: null, Travel: STORED_LIMIT });
  });

  it('accepts a limit of a subcategory that the same update moves to the top level', async () => {
    const cookie = await signInWithCurrency('limit-with-move-up');
    const food = await createCategory(cookie, { name: 'Food' });
    const groceries = await createCategory(cookie, { name: 'Groceries', parentId: food.id });

    await updateCategory(cookie, groceries.id, { parentId: null, monthlyLimit: LIMIT });

    const categoryList = await listCategories(cookie);
    expect(categoryList.find(({ id }) => id === groceries.id)).toMatchObject({
      parentId: null,
      monthlyLimit: STORED_LIMIT,
    });
  });
});

const SQL_CASE_LIST: {
  title: string;
  name: string;
  amount: string | null;
  currency: string | null;
  constraint: string;
}[] = [
  {
    title: 'an amount of zero',
    name: 'Food',
    amount: '0',
    currency: 'UAH',
    constraint: 'transaction_categories_monthly_limit_positive',
  },
  {
    title: 'a negative amount',
    name: 'Food',
    amount: '-1',
    currency: 'UAH',
    constraint: 'transaction_categories_monthly_limit_positive',
  },
  {
    title: 'an amount without a currency',
    name: 'Food',
    amount: '5000',
    currency: null,
    constraint: 'transaction_categories_monthly_limit_with_currency',
  },
  {
    title: 'a currency without an amount',
    name: 'Food',
    amount: null,
    currency: 'UAH',
    constraint: 'transaction_categories_monthly_limit_with_currency',
  },
  {
    title: 'a limit of an income category',
    name: 'Salary',
    amount: '5000',
    currency: 'UAH',
    constraint: 'transaction_categories_monthly_limit_main_expense',
  },
  {
    title: 'a limit of a subcategory',
    name: 'Groceries',
    amount: '5000',
    currency: 'UAH',
    constraint: 'transaction_categories_monthly_limit_main_expense',
  },
];

describe('the database refuses a wrong monthly limit (Testcontainers Postgres)', () => {
  it.each(SQL_CASE_LIST)('$title', async ({ title, name, amount, currency, constraint }) => {
    const cookie = await signInWithCurrency(`limit-sql-${title.replaceAll(' ', '-')}`);
    const food = await createCategory(cookie, { name: 'Food' });
    await createCategory(cookie, { name: 'Groceries', parentId: food.id });
    await createCategory(cookie, { name: 'Salary', type: 'income' });
    const categoryList = await listCategories(cookie);
    const category = categoryList.find((item) => item.name === name);

    await expect(
      requirePool().query(
        `UPDATE transaction_categories
         SET monthly_limit_amount = $1, monthly_limit_currency = $2 WHERE id = $3`,
        [amount, currency, category?.id],
      ),
    ).rejects.toMatchObject({ code: CHECK_VIOLATION, constraint });
  });
});

describe('a category that gets a parent loses its monthly limit (Testcontainers Postgres)', () => {
  it('does not get it back at the top level', async () => {
    const cookie = await signInWithCurrency('limit-move');
    const food = await createCategory(cookie, { name: 'Food' });
    const travel = await createCategory(cookie, { name: 'Travel', monthlyLimit: LIMIT });

    const moved = await updateCategory(cookie, travel.id, { parentId: food.id });
    const returned = await updateCategory(cookie, travel.id, { parentId: null });

    expect(moved).toMatchObject({ parentId: food.id, monthlyLimit: null });
    expect(returned).toMatchObject({ parentId: null, monthlyLimit: null });
  });
});

const sendInOrder = async (
  cookie: string,
  id: string,
  [firstBody, secondBody]: [unknown, unknown],
): Promise<number[]> => {
  const held = await holdStoredCategory(requirePool(), id);
  const first = patchCategory(cookie, id, firstBody);
  await waitForBlockedConnections(requirePool(), ONE_BLOCKED);
  const second = patchCategory(cookie, id, secondBody);
  await waitForBlockedConnections(requirePool(), TWO_BLOCKED);
  await held.rollback();
  const responseList = await Promise.all([first, second]);

  return responseList.map(({ status }) => status);
};

const prepareMove = async (
  suffix: string,
): Promise<{ cookie: string; foodId: string; travelId: string }> => {
  const cookie = await signInWithCurrency(suffix);
  const food = await createCategory(cookie, { name: 'Food' });
  const travel = await createCategory(cookie, { name: 'Travel' });

  return { cookie, foodId: food.id, travelId: travel.id };
};

const expectMovedWithoutLimit = async (
  cookie: string,
  travelId: string,
  foodId: string,
): Promise<void> => {
  const categoryList = await listCategories(cookie);

  expect(categoryList.find(({ id }) => id === travelId)).toMatchObject({
    parentId: foodId,
    monthlyLimit: null,
  });
};

describe('a monthly limit and a move at the same moment (Testcontainers Postgres)', () => {
  it(
    'removes a limit that was set just before the move',
    async () => {
      const { cookie, foodId, travelId } = await prepareMove('limit-race-limit-first');

      const statusList = await sendInOrder(cookie, travelId, [
        { monthlyLimit: LIMIT },
        { parentId: foodId },
      ]);

      expect(statusList).toEqual([HTTP_STATUS_CODE.Ok, HTTP_STATUS_CODE.Ok]);
      await expectMovedWithoutLimit(cookie, travelId, foodId);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'refuses a limit that is set just after the move',
    async () => {
      const { cookie, foodId, travelId } = await prepareMove('limit-race-move-first');

      const statusList = await sendInOrder(cookie, travelId, [
        { parentId: foodId },
        { monthlyLimit: LIMIT },
      ]);

      expect(statusList).toEqual([HTTP_STATUS_CODE.Ok, HTTP_STATUS_CODE.UnprocessableEntity]);
      await expectMovedWithoutLimit(cookie, travelId, foodId);
    },
    TEST_TIMEOUT_MS,
  );
});

const createTransactionIn = async (cookie: string, categoryId: string): Promise<void> => {
  const response = await postJson(
    TRANSACTIONS_PATH,
    { type: 'expense', amount: '2.00', currency: 'UAH', categoryId, date: '2025-03-02' },
    cookie,
  );
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);
};

const prepareDelete = async (
  suffix: string,
): Promise<{ cookie: string; foodId: string; travelId: string; petsId: string }> => {
  const cookie = await signInWithCurrency(suffix);
  const food = await createCategory(cookie, { name: 'Food', monthlyLimit: LIMIT });
  await createCategory(cookie, { name: 'Groceries', parentId: food.id });
  await createTransactionIn(cookie, food.id);
  const travel = await createCategory(cookie, { name: 'Travel', monthlyLimit: OTHER_LIMIT });
  const pets = await createCategory(cookie, { name: 'Pets' });

  return { cookie, foodId: food.id, travelId: travel.id, petsId: pets.id };
};

describe('the delete of a category and the monthly limits (Testcontainers Postgres)', () => {
  it.each(['Travel', 'Pets'])(
    'changes no limit when the transactions go to %s and the subcategories to the other one',
    async (transactionTarget) => {
      const { cookie, foodId, travelId, petsId } = await prepareDelete(
        `limit-delete-${transactionTarget}`,
      );
      const isToTravel = transactionTarget === 'Travel';

      const response = await deleteJson(
        `${CATEGORIES_PATH}/${foodId}`,
        {
          reassignTransactionsToCategoryId: isToTravel ? travelId : petsId,
          reassignChildrenToParentId: isToTravel ? petsId : travelId,
        },
        cookie,
      );

      expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
      expect(await loadLimitByName(cookie)).toEqual({
        Groceries: null,
        Pets: null,
        Travel: STORED_OTHER_LIMIT,
      });
    },
  );
});
