import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { buildTestUser } from '../helpers/auth-client.js';
import {
  authClient,
  httpClient,
  setNow,
  startApiWithoutTimer,
  startDatabase,
  stopDatabase,
} from '../helpers/fixed-date-api.js';
import { BOOT_TIMEOUT_MS } from '../helpers/postgres-container.js';

interface DateRange {
  dateFrom: string;
  dateTo: string;
}

interface Node {
  categoryId: string;
  total: string;
  monthlyLimit: unknown;
}

interface NewCategory {
  name?: string;
  type?: string;
  parentId?: string;
  monthlyLimit?: { amount: string; currency: string };
}

interface NewExpense {
  amount: string;
  categoryId: string;
  currency?: string;
  date?: string;
}

const CATEGORIES_PATH = '/api/v1/transaction-categories';
const TRANSACTIONS_PATH = '/api/v1/transactions';
const MIDDLE_OF_JANUARY = '2027-01-15T10:00:00Z';
const TODAY = '2027-01-15';
const DECEMBER = { dateFrom: '2026-12-01', dateTo: '2026-12-31' };
const JANUARY = { dateFrom: '2027-01-01', dateTo: '2027-01-31' };
const FEBRUARY = { dateFrom: '2027-02-01', dateTo: '2027-02-28' };
const LARGEST_AMOUNT = '999999999999.99';
const LIMIT = { amount: '5000.00', currency: 'UAH' };
const WHOLE_LIMIT_LEFT = { ...LIMIT, comparison: { result: 'left', amount: '5000.00' } };

const { readJson, getJson, postJson, patchJson, deleteJson } = httpClient;

const setDefaultCurrency = async (cookie: string, defaultCurrency: string): Promise<void> => {
  const response = await patchJson('/api/v1/users/me', { defaultCurrency }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
};

const createAccount = async (): Promise<string> => {
  const cookie = await authClient.registerAndSignIn(buildTestUser(`limit-view-${randomUUID()}`));
  await setDefaultCurrency(cookie, 'UAH');

  return cookie;
};

const createItem = async (path: string, body: unknown, cookie: string): Promise<string> => {
  const response = await postJson(path, body, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);
  const { id } = await readJson<{ id: string }>(response);

  return id;
};

const createCategory = async (cookie: string, body: NewCategory = {}): Promise<string> =>
  createItem(CATEGORIES_PATH, { name: 'Food', type: 'expense', ...body }, cookie);

const buildExpense = (body: NewExpense) => ({
  type: 'expense',
  currency: 'UAH',
  date: TODAY,
  ...body,
});

const createExpense = async (cookie: string, body: NewExpense): Promise<string> =>
  createItem(TRANSACTIONS_PATH, buildExpense(body), cookie);

const updateExpense = async (cookie: string, id: string, body: NewExpense): Promise<void> => {
  const response = await patchJson(`${TRANSACTIONS_PATH}/${id}`, buildExpense(body), cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
};

const deleteExpense = async (cookie: string, id: string): Promise<void> => {
  const response = await deleteJson(`${TRANSACTIONS_PATH}/${id}`, {}, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
};

const updateCategory = async (cookie: string, id: string, body: unknown): Promise<void> => {
  const response = await patchJson(`${CATEGORIES_PATH}/${id}`, body, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
};

const readNode = async (
  cookie: string,
  id: string,
  { dateFrom, dateTo }: DateRange = JANUARY,
): Promise<Node> => {
  const response = await getJson(
    `/api/v1/analytics/by-category?dateFrom=${dateFrom}&dateTo=${dateTo}`,
    cookie,
  );
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
  const { categories } = await readJson<{ categories: Node[] }>(response);
  const node = categories.find(({ categoryId }) => categoryId === id);

  if (!node) {
    throw new Error(`the answer does not hold the category ${id}`);
  }

  return node;
};

const readLimit = async (cookie: string, id: string, range?: DateRange): Promise<unknown> => {
  const { monthlyLimit } = await readNode(cookie, id, range);

  return monthlyLimit;
};

const prepareCategoryWithLimit = async (
  monthlyLimit = LIMIT,
): Promise<{ cookie: string; categoryId: string }> => {
  const cookie = await createAccount();
  const categoryId = await createCategory(cookie, { monthlyLimit });

  return { cookie, categoryId };
};

beforeAll(async () => {
  await startDatabase();
  await startApiWithoutTimer(MIDDLE_OF_JANUARY);
}, BOOT_TIMEOUT_MS);

beforeEach(() => {
  setNow(MIDDLE_OF_JANUARY);
});

afterAll(stopDatabase);

describe('the comparison with the monthly limit (Testcontainers Postgres)', () => {
  it.each([
    { limit: '5000.00', amountList: [], result: 'left', amount: '5000.00' },
    { limit: '5000.00', amountList: ['3800.00'], result: 'left', amount: '1200.00' },
    { limit: '0.30', amountList: ['0.10', '0.20'], result: 'left', amount: '0.00' },
    { limit: '0.30', amountList: ['0.10', '0.21'], result: 'over', amount: '0.01' },
    { limit: '5000.00', amountList: ['5300.00'], result: 'over', amount: '300.00' },
    {
      limit: LARGEST_AMOUNT,
      amountList: [LARGEST_AMOUNT, LARGEST_AMOUNT],
      result: 'over',
      amount: LARGEST_AMOUNT,
    },
  ])(
    'a limit of $limit and the expenses $amountList: $amount $result',
    async ({ limit, amountList, result, amount }) => {
      const monthlyLimit = { amount: limit, currency: 'UAH' };
      const { cookie, categoryId } = await prepareCategoryWithLimit(monthlyLimit);
      await Promise.all(
        amountList.map((expense) => createExpense(cookie, { amount: expense, categoryId })),
      );

      expect(await readLimit(cookie, categoryId)).toEqual({
        ...monthlyLimit,
        comparison: { result, amount },
      });
    },
  );

  it('counts the subcategories and the whole month, but no other currency and no planned payment', async () => {
    const { cookie, categoryId } = await prepareCategoryWithLimit();
    const subcategoryId = await createCategory(cookie, { name: 'Cafe', parentId: categoryId });
    await createExpense(cookie, { amount: '100.00', categoryId: subcategoryId });
    await createExpense(cookie, { amount: '20.50', categoryId, date: JANUARY.dateTo });
    await createExpense(cookie, { amount: '3.00', categoryId, currency: 'USD' });
    await createItem(
      '/api/v1/recurring-transactions',
      {
        type: 'expense',
        amount: '400.00',
        currency: 'UAH',
        categoryId,
        startDate: '2027-01-20',
        interval: 'month',
        step: 1,
      },
      cookie,
    );

    expect(await readNode(cookie, categoryId)).toMatchObject({
      total: '120.50',
      monthlyLimit: { ...LIMIT, comparison: { result: 'left', amount: '4879.50' } },
    });
  });

  it('compares nothing while the limit has another currency than the default one', async () => {
    const { cookie, categoryId } = await prepareCategoryWithLimit();

    await setDefaultCurrency(cookie, 'USD');
    expect(await readLimit(cookie, categoryId)).toEqual({ ...LIMIT, comparison: null });

    await setDefaultCurrency(cookie, 'UAH');
    expect(await readLimit(cookie, categoryId)).toEqual(WHOLE_LIMIT_LEFT);
  });

  it('has null for income, a subcategory and a category without a limit', async () => {
    const { cookie, categoryId } = await prepareCategoryWithLimit();
    const idList = [
      await createCategory(cookie, { name: 'Salary', type: 'income' }),
      await createCategory(cookie, { name: 'Cafe', parentId: categoryId }),
      await createCategory(cookie, { name: 'Travel' }),
    ];
    const limitList = await Promise.all(idList.map((id) => readLimit(cookie, id)));

    expect(limitList).toEqual([null, null, null]);
  });
});

describe('the month of the comparison (Testcontainers Postgres)', () => {
  it.each([
    { title: 'the previous month', range: DECEMBER },
    { title: 'the next month', range: FEBRUARY },
    { title: 'a range that starts a day later', range: { ...JANUARY, dateFrom: '2027-01-02' } },
    { title: 'a range that ends a day earlier', range: { ...JANUARY, dateTo: '2027-01-30' } },
    { title: 'this month and the one before', range: { ...JANUARY, dateFrom: DECEMBER.dateFrom } },
    { title: 'this month and the next one', range: { ...JANUARY, dateTo: FEBRUARY.dateTo } },
  ])('has null for $title', async ({ range }) => {
    const { cookie, categoryId } = await prepareCategoryWithLimit();

    expect(await readLimit(cookie, categoryId, range)).toBeNull();
    expect(await readLimit(cookie, categoryId)).toEqual(WHOLE_LIMIT_LEFT);
  });

  it('follows the time zone of the API', async () => {
    setNow('2027-01-31T22:30:00Z');
    const { cookie, categoryId } = await prepareCategoryWithLimit();

    expect(await readLimit(cookie, categoryId, FEBRUARY)).toEqual(WHOLE_LIMIT_LEFT);
    expect(await readLimit(cookie, categoryId, JANUARY)).toBeNull();
  });

  it('changes at once when a new month begins', async () => {
    setNow('2027-01-31T21:59:00Z');
    const { cookie, categoryId } = await prepareCategoryWithLimit();
    expect(await readLimit(cookie, categoryId, JANUARY)).toEqual(WHOLE_LIMIT_LEFT);
    expect(await readLimit(cookie, categoryId, FEBRUARY)).toBeNull();

    setNow('2027-01-31T22:01:00Z');

    expect(await readLimit(cookie, categoryId, JANUARY)).toBeNull();
    expect(await readLimit(cookie, categoryId, FEBRUARY)).toEqual(WHOLE_LIMIT_LEFT);
  });
});

describe('a change before the next read (Testcontainers Postgres)', () => {
  it('shows a limit that was set, changed and removed', async () => {
    const cookie = await createAccount();
    const categoryId = await createCategory(cookie);
    expect(await readLimit(cookie, categoryId)).toBeNull();

    await updateCategory(cookie, categoryId, { monthlyLimit: LIMIT });
    expect(await readLimit(cookie, categoryId)).toEqual(WHOLE_LIMIT_LEFT);

    await updateCategory(cookie, categoryId, { monthlyLimit: { ...LIMIT, amount: '700.00' } });
    expect(await readLimit(cookie, categoryId)).toEqual({
      amount: '700.00',
      currency: 'UAH',
      comparison: { result: 'left', amount: '700.00' },
    });

    await updateCategory(cookie, categoryId, { monthlyLimit: null });
    expect(await readLimit(cookie, categoryId)).toBeNull();
  });

  it('shows a transaction that was created, changed and deleted', async () => {
    const { cookie, categoryId } = await prepareCategoryWithLimit();
    expect(await readLimit(cookie, categoryId)).toEqual(WHOLE_LIMIT_LEFT);

    const id = await createExpense(cookie, { amount: '5001.00', categoryId });
    expect(await readLimit(cookie, categoryId)).toMatchObject({
      comparison: { result: 'over', amount: '1.00' },
    });

    await updateExpense(cookie, id, { amount: '4999.00', categoryId });
    expect(await readLimit(cookie, categoryId)).toMatchObject({
      comparison: { result: 'left', amount: '1.00' },
    });

    await deleteExpense(cookie, id);
    expect(await readLimit(cookie, categoryId)).toEqual(WHOLE_LIMIT_LEFT);
  });
});
