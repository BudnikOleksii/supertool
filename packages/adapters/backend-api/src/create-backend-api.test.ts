import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  CreateDiaryEntryDto,
  CreateDishDto,
  CreateRecipeDto,
  CreateRecurringTransactionDto,
  CreateTransactionDto,
} from '@supertool/core/src/api-contract/types.gen';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import type { ErrorReporter } from '@supertool/core/src/ports/error-reporter';

import type { ReceivedRequest } from './testing/start-test-server';

import { createBackendApi } from './create-backend-api';
import { respondJson, startTestServer } from './testing/start-test-server';

const COOKIE_HEADER = 'better-auth.session_token=abc123';
const ID = '0190a1b2-0000-7000-8000-000000000001';
const DATE_RANGE = { dateFrom: '2025-02-01', dateTo: '2025-02-28' };
const DATE_RANGE_SEARCH = '?dateFrom=2025-02-01&dateTo=2025-02-28';
const MONEY_ANSWER = { amount: '0.10', total: '12345678901.10' };
const CSV_WITH_BOM = Buffer.from('\uFEFFdate,amount\r\n2025-02-03,1.10\r\n');

const TRANSACTION_BODY: CreateTransactionDto = {
  type: 'expense',
  amount: '12345678901.10',
  currency: 'UAH',
  categoryId: ID,
  date: '2025-02-03',
};

const RECURRING_TRANSACTION_BODY: CreateRecurringTransactionDto = {
  type: 'expense',
  amount: '12345678901.10',
  currency: 'UAH',
  categoryId: ID,
  startDate: '2025-02-03',
  interval: 'month',
  step: 2,
};

const RECIPE_BODY: CreateRecipeDto = {
  name: 'Борщ',
  ingredientList: [{ name: 'Сіль' }],
  stepList: ['Посолити'],
};
const DISH_BODY: CreateDishDto = { name: 'Борщ', measure: 'portion', calories: 250 };

const FOOD_BODY: CreateDiaryEntryDto = { date: '2026-12-31', calories: 80, name: 'Яблуко' };

interface RequestCase {
  name: string;
  call: (api: BackendApi) => Promise<unknown>;
  method: string;
  url: string;
  body?: unknown;
}

const DATA_REQUEST_CASE_LIST: RequestCase[] = [
  {
    name: 'foodDiary.getToday',
    call: (api) => api.foodDiary.getToday(),
    method: 'GET',
    url: '/api/v1/diary-days/today',
  },
  {
    name: 'foodDiary.getDay',
    call: (api) => api.foodDiary.getDay('2026-12-31'),
    method: 'GET',
    url: '/api/v1/diary-days/2026-12-31',
  },
  {
    name: 'foodDiary.getCurrentWeek',
    call: (api) => api.foodDiary.getCurrentWeek(),
    method: 'GET',
    url: '/api/v1/diary-weeks/current',
  },
  {
    name: 'foodDiary.getWeek',
    call: (api) => api.foodDiary.getWeek('2026-12-28'),
    method: 'GET',
    url: '/api/v1/diary-weeks/2026-12-28',
  },
  {
    name: 'foodDiary.createEntry',
    call: (api) => api.foodDiary.createEntry(FOOD_BODY),
    method: 'POST',
    url: '/api/v1/diary-entries',
    body: FOOD_BODY,
  },
  {
    name: 'foodDiary.updateEntry',
    call: (api) => api.foodDiary.updateEntry(ID, { quantity: 1.5 }),
    method: 'PATCH',
    url: `/api/v1/diary-entries/${ID}`,
    body: { quantity: 1.5 },
  },
  {
    name: 'foodDiary.setDailyLimit',
    call: (api) => api.foodDiary.setDailyLimit({ calories: 2000 }),
    method: 'PUT',
    url: '/api/v1/daily-limit',
    body: { calories: 2000 },
  },
  {
    name: 'dishes.findAll',
    call: (api) => api.dishes.findAll({ page: 2, limit: 50, search: 'a&b ї' }),
    method: 'GET',
    url: '/api/v1/dishes?page=2&limit=50&search=a%26b%20%D1%97',
  },
  {
    name: 'recipes.findAll',
    call: (api) => api.recipes.findAll({ page: 2, limit: 50 }),
    method: 'GET',
    url: '/api/v1/recipes?page=2&limit=50',
  },
  {
    name: 'recipes.findOne',
    call: (api) => api.recipes.findOne(ID),
    method: 'GET',
    url: `/api/v1/recipes/${ID}`,
  },
  {
    name: 'recipes.create',
    call: (api) => api.recipes.create(RECIPE_BODY),
    method: 'POST',
    url: '/api/v1/recipes',
    body: RECIPE_BODY,
  },
  {
    name: 'recipes.update',
    call: (api) => api.recipes.update(ID, { name: 'Борщ' }),
    method: 'PATCH',
    url: `/api/v1/recipes/${ID}`,
    body: { name: 'Борщ' },
  },
  {
    name: 'dishes.create',
    call: (api) => api.dishes.create(DISH_BODY),
    method: 'POST',
    url: '/api/v1/dishes',
    body: DISH_BODY,
  },
  {
    name: 'dishes.update',
    call: (api) => api.dishes.update(ID, DISH_BODY),
    method: 'PATCH',
    url: `/api/v1/dishes/${ID}`,
    body: DISH_BODY,
  },
  {
    name: 'transactions.findAll',
    call: (api) => api.transactions.findAll({ ...DATE_RANGE, page: 2, limit: 20, search: 'a&b ї' }),
    method: 'GET',
    url: `/api/v1/transactions${DATE_RANGE_SEARCH}&page=2&limit=20&search=a%26b%20%D1%97`,
  },
  {
    name: 'transactions.findOne',
    call: (api) => api.transactions.findOne(ID),
    method: 'GET',
    url: `/api/v1/transactions/${ID}`,
  },
  {
    name: 'transactions.create',
    call: (api) => api.transactions.create(TRANSACTION_BODY),
    method: 'POST',
    url: '/api/v1/transactions',
    body: TRANSACTION_BODY,
  },
  {
    name: 'transactions.update',
    call: (api) => api.transactions.update(ID, TRANSACTION_BODY),
    method: 'PATCH',
    url: `/api/v1/transactions/${ID}`,
    body: TRANSACTION_BODY,
  },
  {
    name: 'transactions.bulkDelete',
    call: (api) => api.transactions.bulkDelete({ idList: [ID] }),
    method: 'POST',
    url: '/api/v1/transactions/bulk-delete',
    body: { idList: [ID] },
  },
  {
    name: 'recurringTransactions.findAll',
    call: (api) => api.recurringTransactions.findAll({ status: 'paused', page: 2, limit: 50 }),
    method: 'GET',
    url: '/api/v1/recurring-transactions?status=paused&page=2&limit=50',
  },
  {
    name: 'recurringTransactions.findOne',
    call: (api) => api.recurringTransactions.findOne(ID),
    method: 'GET',
    url: `/api/v1/recurring-transactions/${ID}`,
  },
  {
    name: 'recurringTransactions.create',
    call: (api) => api.recurringTransactions.create(RECURRING_TRANSACTION_BODY),
    method: 'POST',
    url: '/api/v1/recurring-transactions',
    body: RECURRING_TRANSACTION_BODY,
  },
  {
    name: 'recurringTransactions.update',
    call: (api) => api.recurringTransactions.update(ID, RECURRING_TRANSACTION_BODY),
    method: 'PATCH',
    url: `/api/v1/recurring-transactions/${ID}`,
    body: RECURRING_TRANSACTION_BODY,
  },
  {
    name: 'recurringTransactions.pause',
    call: (api) => api.recurringTransactions.pause(ID),
    method: 'POST',
    url: `/api/v1/recurring-transactions/${ID}/pause`,
  },
  {
    name: 'recurringTransactions.resume',
    call: (api) => api.recurringTransactions.resume(ID),
    method: 'POST',
    url: `/api/v1/recurring-transactions/${ID}/resume`,
  },
  {
    name: 'recurringTransactions.bulkDelete',
    call: (api) => api.recurringTransactions.bulkDelete({ idList: [ID] }),
    method: 'POST',
    url: '/api/v1/recurring-transactions/bulk-delete',
    body: { idList: [ID] },
  },
  {
    name: 'categories.findAll',
    call: (api) => api.categories.findAll(),
    method: 'GET',
    url: '/api/v1/transaction-categories',
  },
  {
    name: 'categories.create',
    call: (api) => api.categories.create({ name: 'Їжа', type: 'expense' }),
    method: 'POST',
    url: '/api/v1/transaction-categories',
    body: { name: 'Їжа', type: 'expense' },
  },
  {
    name: 'categories.createDefaults',
    call: (api) => api.categories.createDefaults(),
    method: 'POST',
    url: '/api/v1/transaction-categories/defaults',
  },
  {
    name: 'categories.update',
    call: (api) => api.categories.update(ID, { name: 'Food', parentId: null }),
    method: 'PATCH',
    url: `/api/v1/transaction-categories/${ID}`,
    body: { name: 'Food', parentId: null },
  },
  {
    name: 'analytics.getMonthlySummary',
    call: (api) => api.analytics.getMonthlySummary(DATE_RANGE),
    method: 'GET',
    url: `/api/v1/analytics/summary${DATE_RANGE_SEARCH}`,
  },
  {
    name: 'analytics.getCategoryBreakdown',
    call: (api) => api.analytics.getCategoryBreakdown(DATE_RANGE),
    method: 'GET',
    url: `/api/v1/analytics/breakdown${DATE_RANGE_SEARCH}`,
  },
  {
    name: 'analytics.getMonthlyTrend',
    call: (api) => api.analytics.getMonthlyTrend(DATE_RANGE),
    method: 'GET',
    url: `/api/v1/analytics/trend${DATE_RANGE_SEARCH}`,
  },
  {
    name: 'analytics.getTopCategories',
    call: (api) => api.analytics.getTopCategories({ ...DATE_RANGE, limit: 5 }),
    method: 'GET',
    url: `/api/v1/analytics/top-categories${DATE_RANGE_SEARCH}&limit=5`,
  },
  {
    name: 'analytics.getDailySpending',
    call: (api) => api.analytics.getDailySpending(DATE_RANGE),
    method: 'GET',
    url: `/api/v1/analytics/daily-spending${DATE_RANGE_SEARCH}`,
  },
  {
    name: 'analytics.getByCategory',
    call: (api) => api.analytics.getByCategory(DATE_RANGE),
    method: 'GET',
    url: `/api/v1/analytics/by-category${DATE_RANGE_SEARCH}`,
  },
  {
    name: 'users.me',
    call: (api) => api.users.me(),
    method: 'GET',
    url: '/api/v1/users/me',
  },
  {
    name: 'users.updateMe',
    call: (api) => api.users.updateMe({ locale: 'uk' }),
    method: 'PATCH',
    url: '/api/v1/users/me',
    body: { locale: 'uk' },
  },
];

const DELETE_REQUEST_CASE_LIST: RequestCase[] = [
  {
    name: 'foodDiary.removeEntry',
    call: (api) => api.foodDiary.removeEntry(ID),
    method: 'DELETE',
    url: `/api/v1/diary-entries/${ID}`,
  },
  {
    name: 'recipes.remove',
    call: (api) => api.recipes.remove(ID),
    method: 'DELETE',
    url: `/api/v1/recipes/${ID}`,
  },
  {
    name: 'dishes.remove',
    call: (api) => api.dishes.remove(ID),
    method: 'DELETE',
    url: `/api/v1/dishes/${ID}`,
  },
  {
    name: 'transactions.remove',
    call: (api) => api.transactions.remove(ID),
    method: 'DELETE',
    url: `/api/v1/transactions/${ID}`,
  },
  {
    name: 'recurringTransactions.remove',
    call: (api) => api.recurringTransactions.remove(ID),
    method: 'DELETE',
    url: `/api/v1/recurring-transactions/${ID}`,
  },
  {
    name: 'categories.remove',
    call: (api) => api.categories.remove(ID, { reassignChildrenToParentId: null }),
    method: 'DELETE',
    url: `/api/v1/transaction-categories/${ID}`,
    body: { reassignChildrenToParentId: null },
  },
  {
    name: 'categories.remove without a reassignment',
    call: (api) => api.categories.remove(ID, {}),
    method: 'DELETE',
    url: `/api/v1/transaction-categories/${ID}`,
    body: {},
  },
  {
    name: 'users.deleteMe',
    call: (api) => api.users.deleteMe(),
    method: 'DELETE',
    url: '/api/v1/users/me',
  },
];

const readFormFile = async (request: ReceivedRequest): Promise<File> => {
  const formData = await readFormData(request);

  return formData.get('file') as File;
};

const UPLOAD_CASE_LIST = [
  {
    name: 'importPreview',
    call: async (api: BackendApi, file: File) => api.transactions.importPreview(file),
    url: '/api/v1/transactions/import/preview',
    previewTokenList: [],
  },
  {
    name: 'importExecute',
    call: async (api: BackendApi, file: File) => api.transactions.importExecute(file, 'token'),
    url: '/api/v1/transactions/import',
    previewTokenList: ['token'],
  },
];

const server = await startTestServer();
const report = vi.fn<ErrorReporter['report']>();

const createApi = (cookieHeader = COOKIE_HEADER): BackendApi =>
  createBackendApi({ apiUrl: server.origin, cookieHeader, errorReporter: { report } });

const expectRequest = ({ method, url, body }: RequestCase): void => {
  const request = server.getLastRequest();

  expect(server.requestList).toEqual([request]);
  expect(request).toMatchObject({ method, url });
  expect(request.headers.cookie).toBe(COOKIE_HEADER);
  expect(request.headers['content-type']).toBe(body === undefined ? undefined : 'application/json');
  expect(request.body.toString()).toBe(body === undefined ? '' : JSON.stringify(body));
};

const readFormData = async ({ headers, body }: ReceivedRequest): Promise<FormData> =>
  new Response(new Uint8Array(body), {
    headers: { 'Content-Type': headers['content-type'] ?? '' },
  }).formData();

beforeEach(() => {
  report.mockReset();
  server.requestList.length = 0;
});

afterAll(async () => {
  await server.close();
});

describe('createBackendApi', () => {
  it.each(DATA_REQUEST_CASE_LIST)('$name resolves with the answer', async (requestCase) => {
    server.respondWith(respondJson(MONEY_ANSWER));

    await expect(requestCase.call(createApi())).resolves.toEqual(MONEY_ANSWER);

    expectRequest(requestCase);
    expect(report).not.toHaveBeenCalled();
  });

  it.each(DELETE_REQUEST_CASE_LIST)('$name resolves with nothing on a 204', async (requestCase) => {
    server.respondWith((response) => {
      response.writeHead(HTTP_STATUS_CODE.NoContent).end();
    });

    await expect(requestCase.call(createApi())).resolves.toBeUndefined();

    expectRequest(requestCase);
    expect(report).not.toHaveBeenCalled();
  });

  it('resolves with an empty list', async () => {
    server.respondWith(respondJson([]));

    await expect(createApi().categories.findAll()).resolves.toEqual([]);
  });

  it('keeps the cookies of two instances apart', async () => {
    server.respondWith(respondJson([]));

    await createApi('session=first').categories.findAll();
    await createApi('session=second').categories.findAll();

    expect(server.requestList.map(({ headers }) => headers.cookie)).toEqual([
      'session=first',
      'session=second',
    ]);
  });

  it.each(UPLOAD_CASE_LIST)(
    'transactions.$name uploads the file as multipart form data',
    async ({ call, url }) => {
      const file = new File(['date,amount\n2025-02-03,"1,10"'], 'виписка.csv', {
        type: 'text/csv',
      });
      server.respondWith(respondJson(MONEY_ANSWER, HTTP_STATUS_CODE.Created));

      await expect(call(createApi(), file)).resolves.toEqual(MONEY_ANSWER);

      const request = server.getLastRequest();
      const receivedFile = await readFormFile(request);

      expect(request).toMatchObject({ method: 'POST', url, headers: { cookie: COOKIE_HEADER } });
      expect(request.headers['content-type']).toMatch(/^multipart\/form-data; boundary=/u);
      expect(receivedFile).toMatchObject({ name: 'виписка.csv', type: 'text/csv' });
      await expect(receivedFile.text()).resolves.toBe(await file.text());
    },
  );

  it.each(UPLOAD_CASE_LIST)(
    'transactions.$name sends the preview tokens $previewTokenList',
    async ({ call, previewTokenList }) => {
      server.respondWith(respondJson(MONEY_ANSWER, HTTP_STATUS_CODE.Created));

      await call(createApi(), new File(['[]'], 'transactions.json'));

      const formData = await readFormData(server.getLastRequest());
      expect(formData.getAll('previewToken')).toEqual(previewTokenList);
    },
  );
});

describe('createBackendApi refusals', () => {
  it('recurringTransactions.create rejects with the reason of a refusal', async () => {
    const refusal = {
      statusCode: HTTP_STATUS_CODE.UnprocessableEntity,
      code: 'UNPROCESSABLE_ENTITY',
      message: 'No date left',
      details: { reason: 'NO_DATE_LEFT' },
    };
    server.respondWith(respondJson(refusal, HTTP_STATUS_CODE.UnprocessableEntity));

    await expect(
      createApi().recurringTransactions.create(RECURRING_TRANSACTION_BODY),
    ).rejects.toMatchObject({ name: 'AppError', ...refusal });
  });

  it.each(['pause', 'resume'] as const)(
    'recurringTransactions.%s rejects with the conflict of a finished rule',
    async (method) => {
      const conflict = {
        statusCode: HTTP_STATUS_CODE.Conflict,
        code: 'CONFLICT',
        message: 'The rule is finished',
      };
      server.respondWith(respondJson(conflict, HTTP_STATUS_CODE.Conflict));

      await expect(createApi().recurringTransactions[method](ID)).rejects.toMatchObject({
        name: 'AppError',
        ...conflict,
      });
    },
  );
});

describe('createBackendApi files', () => {
  it('transactions.export resolves with the untouched bytes, the type and the file name', async () => {
    server.respondWith((response) => {
      response.writeHead(HTTP_STATUS_CODE.Ok, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="transactions.csv"',
      });
      response.end(CSV_WITH_BOM);
    });

    const file = await createApi().transactions.export({ format: 'csv', ...DATE_RANGE });

    expect(server.getLastRequest()).toMatchObject({
      method: 'GET',
      url: '/api/v1/transactions/export?format=csv&dateFrom=2025-02-01&dateTo=2025-02-28',
      headers: { cookie: COOKIE_HEADER },
    });
    expect(file.fileName).toBe('transactions.csv');
    expect(file.isTruncated).toBe(false);
    expect(file.content.type).toMatch(/^text\/csv; ?charset=utf-8$/u);
    expect(Buffer.from(await file.content.arrayBuffer())).toEqual(CSV_WITH_BOM);
  });

  it('transactions.export does not parse JSON and has no file name without the header', async () => {
    server.respondWith(respondJson([{ amount: '1.10' }]));

    const file = await createApi().transactions.export({ format: 'json' });

    expect(file.fileName).toBeUndefined();
    await expect(file.content.text()).resolves.toBe('[{"amount":"1.10"}]');
  });

  it('transactions.export says when the API cut the file', async () => {
    server.respondWith((response) => {
      response.writeHead(HTTP_STATUS_CODE.Ok, {
        'Content-Type': 'text/csv; charset=utf-8',
        'X-Result-Truncated': 'true',
      });
      response.end(CSV_WITH_BOM);
    });

    const file = await createApi().transactions.export({ format: 'csv' });

    expect(file.isTruncated).toBe(true);
    expect(Buffer.from(await file.content.arrayBuffer())).toEqual(CSV_WITH_BOM);
  });

  it('transactions.export resolves with an empty file', async () => {
    server.respondWith((response) => {
      response.writeHead(HTTP_STATUS_CODE.Ok, { 'Content-Length': '0' }).end();
    });

    const file = await createApi().transactions.export({ format: 'csv' });

    await expect(file.content.text()).resolves.toBe('');
  });
});
