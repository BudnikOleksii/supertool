import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  RECURRING_TRANSACTION_MAX_STEP,
  RECURRING_TRANSACTION_REFUSAL_REASON,
} from '@supertool/config/src/api-limits/recurring-transaction';
import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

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

interface RuleBody {
  id: string;
  createdAt: string;
  nextDate: string | null;
}

interface ListBody {
  data: RuleBody[];
  meta: { page: number; limit: number; total: number };
}

interface ErrorBody {
  code: string;
  details?: { reason?: string; messages?: string[] };
}

interface Account {
  cookie: string;
  userId: string;
  categoryId: string;
}

const RULES_PATH = '/api/v1/recurring-transactions';
const BULK_DELETE_PATH = `${RULES_PATH}/bulk-delete`;
const CATEGORIES_PATH = '/api/v1/transaction-categories';
const WRONG_VALUE_LIST: [field: string, value: unknown][] = [
  ['amount', '1.234'],
  ['type', 'transfer'],
  ['currency', 'XXX'],
  ['interval', 'hour'],
  ['step', 0],
  ['step', '2'],
  ['startDate', '2027-02-30'],
  ['endDate', '2099-01-04'],
  ['endDate', null],
  ['note', 'a\u0000b'],
  ['categoryId', 'a\u0000b'],
];
const PAGE_LIMIT = 2;
const SECOND_PAGE = 2;
const THIRD_PAGE = 3;
const NOT_FOUND_ANSWER = { status: HTTP_STATUS_CODE.NotFound, code: ErrorCode.NotFound };
const BAD_REQUEST_ANSWER = {
  status: HTTP_STATUS_CODE.BadRequest,
  code: ErrorCode.ValidationError,
};
const PAGE_LIST = [1, SECOND_PAGE, THIRD_PAGE];

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let app: INestApplication | undefined = undefined;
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

const createCategory = async (
  cookie: string,
  body: { name: string; type: string; parentId?: string },
): Promise<string> => {
  const category = await readJson<{ id: string }>(await postJson(CATEGORIES_PATH, body, cookie));

  return category.id;
};

const createAccount = async (suffix: string): Promise<Account> => {
  const cookie = await registerAndSignIn(buildTestUser(suffix));
  const user = await readJson<{ id: string }>(await getJson('/api/v1/users/me', cookie));
  const parentId = await createCategory(cookie, { name: 'Housing', type: 'expense' });
  const categoryId = await createCategory(cookie, { name: 'Rent', type: 'expense', parentId });

  return { cookie, userId: user.id, categoryId };
};

const buildRule = (categoryId: string, change: Record<string, unknown> = {}) => ({
  type: 'expense',
  amount: '15000',
  currency: 'UAH',
  categoryId,
  startDate: '2099-01-05',
  interval: 'month',
  step: 1,
  ...change,
});

const createRule = async (
  { cookie, categoryId }: Account,
  change: Record<string, unknown> = {},
): Promise<RuleBody> => {
  const response = await postJson(RULES_PATH, buildRule(categoryId, change), cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);

  return readJson<RuleBody>(response);
};

const insertEndedRule = async ({ userId, categoryId }: Account, id: string): Promise<void> => {
  await requirePool().query(
    `INSERT INTO recurring_transactions
       (id, user_id, category_id, type, amount, currency, start_date, interval, step, end_date)
     VALUES ($1, $2, $3, 'expense', '10.00', 'UAH', '2020-01-05', 'month', 1, '2020-12-05')`,
    [id, userId, categoryId],
  );
};

const countRows = async (table: string, userId: string): Promise<number> => {
  const result = await requirePool().query<{ count: number }>(
    `SELECT count(*)::int AS count FROM ${table} WHERE user_id = $1`,
    [userId],
  );

  return result.rows[0]?.count ?? 0;
};

const storeRulesInMixedOrder = async (account: Account): Promise<string[]> => {
  await insertEndedRule(account, 'rule-list-ended-b');
  await insertEndedRule(account, 'rule-list-ended-a');
  const latest = await createRule(account, { startDate: '2099-03-05' });
  const equalList = [await createRule(account), await createRule(account)];
  const equalIdList = equalList.map(({ id }) => id).toSorted();

  return [...equalIdList, latest.id, 'rule-list-ended-a', 'rule-list-ended-b'];
};

const readPage = async (cookie: string, page: number): Promise<ListBody> => {
  const response = await getJson(`${RULES_PATH}?page=${page}&limit=${PAGE_LIMIT}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<ListBody>(response);
};

const readRule = async (cookie: string, id: string): Promise<RuleBody> => {
  const response = await getJson(`${RULES_PATH}/${id}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<RuleBody>(response);
};

const readRefusal = async (response: Response): Promise<{ status: number; code: string }> => {
  const { code } = await readJson<ErrorBody>(response);

  return { status: response.status, code };
};

const buildIdList = (size: number): string[] =>
  Array.from({ length: size }, (_value, index) => `unknown-${index}`);

const bulkDelete = async (idList: string[], cookie: string): Promise<Response> =>
  postJson(BULK_DELETE_PATH, { idList }, cookie);

const expectWrongValueAnswers = async (
  send: (change: Record<string, unknown>) => Promise<Response>,
): Promise<void> => {
  const answerList = await Promise.all(
    WRONG_VALUE_LIST.map(async ([field, value]) => {
      const response = await send({ [field]: value });
      const body = await readJson<ErrorBody>(response);
      const isFieldNamed = body.details?.messages?.some((text) => text.startsWith(`${field} `));

      return { field, status: response.status, code: body.code, isFieldNamed };
    }),
  );

  expect(answerList).toEqual(
    WRONG_VALUE_LIST.map(([field]) => ({
      field,
      status: HTTP_STATUS_CODE.BadRequest,
      code: ErrorCode.ValidationError,
      isFieldNamed: true,
    })),
  );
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

describe('storing a recurring transaction (Testcontainers Postgres)', () => {
  it('stores a rule with all values and reads the same rule back', async () => {
    const account = await createAccount('rule-all-values');
    const response = await postJson(
      RULES_PATH,
      buildRule(account.categoryId, { note: 'Flat', endDate: '2099-12-05' }),
      account.cookie,
    );
    const body = await readJson<RuleBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
    expect(body).toEqual({
      id: expect.any(String),
      type: 'expense',
      amount: '15000.00',
      currency: 'UAH',
      note: 'Flat',
      categoryId: account.categoryId,
      categoryName: 'Rent',
      categoryParentName: 'Housing',
      startDate: '2099-01-05',
      interval: 'month',
      step: 1,
      endDate: '2099-12-05',
      nextDate: '2099-01-05',
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });

    const readResponse = await getJson(`${RULES_PATH}/${body.id}`, account.cookie);
    expect(readResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(await readJson(readResponse)).toEqual(body);
  });

  it('stores the amount as a text value and creates no transaction', async () => {
    const account = await createAccount('rule-stored-row');
    const { id } = await createRule(account);

    const stored = await requirePool().query<{ amount: unknown }>(
      'SELECT amount FROM recurring_transactions WHERE id = $1',
      [id],
    );

    expect(stored.rows).toEqual([{ amount: '15000.00' }]);
    expect(await countRows('transactions', account.userId)).toBe(0);
  });

  it('stores a rule without a note and an end date', async () => {
    const account = await createAccount('rule-few-values');

    expect(await createRule(account)).toMatchObject({
      note: '',
      endDate: null,
      nextDate: '2099-01-05',
    });
  });

  it('accepts the highest step and an end date equal to the start date', async () => {
    const account = await createAccount('rule-limits');

    await createRule(account, { step: RECURRING_TRANSACTION_MAX_STEP });
    await createRule(account, { endDate: '2099-01-05' });

    expect(await readPage(account.cookie, 1)).toMatchObject({ meta: { total: 2 } });
  });
});

describe('refusing a recurring transaction (Testcontainers Postgres)', () => {
  it('answers 400 for each kind of wrong value and stores nothing', async () => {
    const account = await createAccount('rule-wrong-values');
    await createRule(account);
    await expectWrongValueAnswers(async (change) =>
      postJson(RULES_PATH, buildRule(account.categoryId, change), account.cookie),
    );
    expect(await countRows('recurring_transactions', account.userId)).toBe(1);
  });

  it('answers 404 for an unknown category and for one of another user', async () => {
    const account = await createAccount('rule-category-own');
    const otherAccount = await createAccount('rule-category-other');

    const responseList = await Promise.all(
      ['unknown', otherAccount.categoryId].map(async (categoryId) =>
        postJson(RULES_PATH, buildRule(categoryId), account.cookie),
      ),
    );
    const bodyList = await Promise.all(responseList.map(readJson<ErrorBody>));

    expect(responseList.map(({ status }) => status)).toEqual([
      HTTP_STATUS_CODE.NotFound,
      HTTP_STATUS_CODE.NotFound,
    ]);
    expect(bodyList.map(({ code }) => code)).toEqual([ErrorCode.NotFound, ErrorCode.NotFound]);
    expect(await countRows('recurring_transactions', account.userId)).toBe(0);
  });

  it.each([
    ['income', '2099-12-05', RECURRING_TRANSACTION_REFUSAL_REASON.categoryTypeMismatch],
    ['expense', '2020-12-05', RECURRING_TRANSACTION_REFUSAL_REASON.noDateLeft],
    ['income', '2020-12-05', RECURRING_TRANSACTION_REFUSAL_REASON.categoryTypeMismatch],
  ])('answers 422 for the type %s and the end date %s with %s', async (type, endDate, reason) => {
    const account = await createAccount(`rule-refused-${type}-${endDate}`);
    const response = await postJson(
      RULES_PATH,
      buildRule(account.categoryId, { type, startDate: '2020-01-05', endDate }),
      account.cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
    expect(await readJson<ErrorBody>(response)).toMatchObject({
      code: ErrorCode.UnprocessableEntity,
      details: { reason },
    });
    expect(await countRows('recurring_transactions', account.userId)).toBe(0);
  });
});

describe('reading recurring transactions (Testcontainers Postgres)', () => {
  it('holds every rule of the user once, in order, over all pages', async () => {
    const account = await createAccount('rule-list');
    await createRule(await createAccount('rule-list-other'));
    const expectedIdList = await storeRulesInMixedOrder(account);

    const pageList = await Promise.all(
      PAGE_LIST.map(async (page) => readPage(account.cookie, page)),
    );

    expect(pageList.flatMap(({ data }) => data.map(({ id }) => id))).toEqual(expectedIdList);
    expect(pageList.flatMap(({ data }) => data.map(({ nextDate }) => nextDate))).toEqual([
      '2099-01-05',
      '2099-01-05',
      '2099-03-05',
      null,
      null,
    ]);
    expect(pageList.map(({ meta }) => meta)).toEqual(
      PAGE_LIST.map((page) => ({ page, limit: PAGE_LIMIT, total: 5 })),
    );
  });

  it('answers a page after the last one with no rules and the total', async () => {
    const account = await createAccount('rule-page-after-last');
    await createRule(account);

    expect(await readPage(account.cookie, SECOND_PAGE)).toEqual({
      data: [],
      meta: { page: 2, limit: PAGE_LIMIT, total: 1 },
    });
  });

  it('answers 404 for an unknown rule and for one of another user', async () => {
    const account = await createAccount('rule-read-own');
    const otherRule = await createRule(await createAccount('rule-read-other'));

    const responseList = await Promise.all(
      ['unknown', otherRule.id].map(async (id) => getJson(`${RULES_PATH}/${id}`, account.cookie)),
    );
    const bodyList = await Promise.all(responseList.map(readJson<ErrorBody>));

    expect(responseList.map(({ status }) => status)).toEqual([
      HTTP_STATUS_CODE.NotFound,
      HTTP_STATUS_CODE.NotFound,
    ]);
    expect(bodyList.map(({ code }) => code)).toEqual([ErrorCode.NotFound, ErrorCode.NotFound]);
  });

  it.each(['/a%00b', '?page=0', '?limit=101'])('answers 400 for the read %s', async (suffix) => {
    const cookie = await registerAndSignIn(
      buildTestUser(`rule-read-${suffix.replace(/\W/gu, '')}`),
    );
    const response = await getJson(`${RULES_PATH}${suffix}`, cookie);

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
    expect(await readJson<ErrorBody>(response)).toMatchObject({ code: ErrorCode.ValidationError });
  });

  it('answers 401 on every endpoint without a session', async () => {
    const responseList = await Promise.all([
      postJson(RULES_PATH, buildRule('category-id')),
      getJson(RULES_PATH),
      getJson(`${RULES_PATH}/rule-id`),
      patchJson(`${RULES_PATH}/rule-id`, buildRule('category-id')),
      deleteJson(`${RULES_PATH}/rule-id`, {}),
      postJson(BULK_DELETE_PATH, { idList: ['rule-id'] }),
    ]);

    expect(responseList.map(({ status }) => status)).toEqual(
      responseList.map(() => HTTP_STATUS_CODE.Unauthorized),
    );
  });
});

describe('changing a recurring transaction (Testcontainers Postgres)', () => {
  it('stores every new value and reads the same rule back', async () => {
    const account = await createAccount('rule-change-all');
    const rule = await createRule(account, { note: 'Flat', endDate: '2099-12-05' });
    const parentId = await createCategory(account.cookie, { name: 'Work', type: 'income' });
    const categoryId = await createCategory(account.cookie, {
      name: 'Salary',
      type: 'income',
      parentId,
    });
    const values = {
      type: 'income',
      amount: '20.5',
      currency: 'USD',
      categoryId,
      note: 'Changed',
      startDate: '2098-02-01',
      interval: 'week',
      step: 2,
      endDate: '2098-06-01',
    };

    const response = await patchJson(`${RULES_PATH}/${rule.id}`, values, account.cookie);
    const body = await readJson<RuleBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(body).toEqual({
      ...values,
      id: rule.id,
      amount: '20.50',
      categoryName: 'Salary',
      categoryParentName: 'Work',
      nextDate: '2098-02-01',
      createdAt: rule.createdAt,
      updatedAt: expect.any(String),
    });
    expect(await readRule(account.cookie, rule.id)).toEqual(body);
  });

  it('takes the note and the end date away when they are left out', async () => {
    const account = await createAccount('rule-change-few');
    const { id } = await createRule(account, { note: 'Flat', endDate: '2099-12-05' });

    const response = await patchJson(
      `${RULES_PATH}/${id}`,
      buildRule(account.categoryId),
      account.cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(await readJson(response)).toMatchObject({ note: '', endDate: null });
  });

  it('answers 400 for each kind of wrong value and keeps the rule', async () => {
    const account = await createAccount('rule-change-wrong');
    const rule = await createRule(account);

    await expectWrongValueAnswers(async (change) =>
      patchJson(
        `${RULES_PATH}/${rule.id}`,
        buildRule(account.categoryId, { amount: '1.00', ...change }),
        account.cookie,
      ),
    );

    expect(await readRule(account.cookie, rule.id)).toEqual(rule);
  });

  it('answers 404 for a category that the user does not have and keeps the rule', async () => {
    const account = await createAccount('rule-change-category');
    const otherAccount = await createAccount('rule-change-category-other');
    const rule = await createRule(account);

    const answerList = await Promise.all(
      ['unknown', otherAccount.categoryId].map(async (categoryId) =>
        readRefusal(
          await patchJson(`${RULES_PATH}/${rule.id}`, buildRule(categoryId), account.cookie),
        ),
      ),
    );

    expect(answerList).toEqual([NOT_FOUND_ANSWER, NOT_FOUND_ANSWER]);
    expect(await readRule(account.cookie, rule.id)).toEqual(rule);
  });

  it('answers 422 for a category of the other type and keeps the rule', async () => {
    const account = await createAccount('rule-change-type');
    const rule = await createRule(account);

    const response = await patchJson(
      `${RULES_PATH}/${rule.id}`,
      buildRule(account.categoryId, { type: 'income' }),
      account.cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
    expect(await readJson<ErrorBody>(response)).toMatchObject({
      code: ErrorCode.UnprocessableEntity,
      details: { reason: RECURRING_TRANSACTION_REFUSAL_REASON.categoryTypeMismatch },
    });
    expect(await readRule(account.cookie, rule.id)).toEqual(rule);
  });

  it('answers 400 for U+0000 in the id of a change and of a delete', async () => {
    const account = await createAccount('rule-change-nul');
    const path = `${RULES_PATH}/a%00b`;

    const responseList = await Promise.all([
      patchJson(path, buildRule(account.categoryId), account.cookie),
      deleteJson(path, {}, account.cookie),
    ]);

    expect(await Promise.all(responseList.map(readRefusal))).toEqual([
      BAD_REQUEST_ANSWER,
      BAD_REQUEST_ANSWER,
    ]);
  });
});

describe('deleting recurring transactions (Testcontainers Postgres)', () => {
  it('answers 404 for a rule that the user does not have and keeps it', async () => {
    const account = await createAccount('rule-foreign-own');
    const otherAccount = await createAccount('rule-foreign-other');
    const otherRule = await createRule(otherAccount);

    const responseList = await Promise.all(
      ['unknown', otherRule.id].flatMap((id) => [
        patchJson(`${RULES_PATH}/${id}`, buildRule(account.categoryId), account.cookie),
        deleteJson(`${RULES_PATH}/${id}`, {}, account.cookie),
      ]),
    );

    expect(await Promise.all(responseList.map(readRefusal))).toEqual(
      responseList.map(() => NOT_FOUND_ANSWER),
    );
    expect(await readRule(otherAccount.cookie, otherRule.id)).toEqual(otherRule);
  });

  it('deletes the found rules of a bulk delete and lists the others', async () => {
    const account = await createAccount('rule-bulk-own');
    const otherAccount = await createAccount('rule-bulk-other');
    const [first, second] = [await createRule(account), await createRule(account)];
    const third = await createRule(account);
    const otherRule = await createRule(otherAccount);

    const response = await bulkDelete(
      ['unknown', first.id, otherRule.id, second.id],
      account.cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(await readJson(response)).toEqual({
      deletedCount: 2,
      failedList: [
        { id: 'unknown', reason: ErrorCode.NotFound },
        { id: otherRule.id, reason: ErrorCode.NotFound },
      ],
    });
    expect(await readPage(account.cookie, 1)).toMatchObject({
      data: [third],
      meta: { total: 1 },
    });
    expect(await readRule(otherAccount.cookie, otherRule.id)).toEqual(otherRule);
  });

  it('accepts the highest number of ids', async () => {
    const account = await createAccount('rule-bulk-limit');
    const { id } = await createRule(account);
    const unknownIdList = buildIdList(MAX_BULK_DELETE_IDS - 1);

    const response = await bulkDelete([...unknownIdList, id], account.cookie);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(await readJson(response)).toEqual({
      deletedCount: 1,
      failedList: unknownIdList.map((unknownId) => ({
        id: unknownId,
        reason: ErrorCode.NotFound,
      })),
    });
  });

  it('answers 400 for no id, too many ids and one id twice, and deletes nothing', async () => {
    const account = await createAccount('rule-bulk-refused');
    const { id } = await createRule(account);

    const responseList = await Promise.all(
      [[], [...buildIdList(MAX_BULK_DELETE_IDS), id], [id, id]].map(async (idList) =>
        bulkDelete(idList, account.cookie),
      ),
    );

    expect(await Promise.all(responseList.map(readRefusal))).toEqual(
      responseList.map(() => BAD_REQUEST_ANSWER),
    );
    expect(await countRows('recurring_transactions', account.userId)).toBe(1);
  });
});
