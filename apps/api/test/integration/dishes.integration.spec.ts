import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  DISH_MAX_CALORIES,
  DISH_MEASURE,
  DISH_MEASURE_LIST,
  DISH_MIN_CALORIES,
  DISH_SEARCH_MAX_LENGTH,
} from '@supertool/config/src/api-limits/dish';
import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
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

interface DishBody {
  id: string;
  name: string;
  measure: string;
  calories: number;
  createdAt: string;
  updatedAt: string;
}

interface ListBody {
  data: DishBody[];
  meta: { page: number; limit: number; total: number };
}

interface ErrorBody {
  code: string;
  details?: { messages?: string[] };
}

const DISHES_PATH = '/api/v1/dishes';
const VALID_DISH = { name: 'Borscht', measure: DISH_MEASURE.portion, calories: 250 };
const UNKNOWN_ID = 'unknown-id';
const FRACTIONAL_CALORIES = 10.5;
const WRONG_VALUE_LIST: [field: string, value: unknown][] = [
  ['name', ''],
  ['name', '   '],
  ['name', 'a'.repeat(NAME_MAX_LENGTH + 1)],
  ['name', 'a\u0000b'],
  ['name', ['Borscht']],
  ['name', null],
  ['measure', 'spoon'],
  ['measure', null],
  ['calories', DISH_MIN_CALORIES - 1],
  ['calories', DISH_MAX_CALORIES + 1],
  ['calories', FRACTIONAL_CALORIES],
  ['calories', '250'],
  ['calories', null],
];
const MISSING_FIELD_LIST = ['name', 'measure', 'calories'];
const NAME_LIST_IN_ORDER = [
  'Борщ',
  'груша',
  'Ґуляш',
  'дині',
  'Єгипетський суп',
  'ікра',
  'Їжа',
  'Яблуко',
  'apple',
  'Banana',
];

let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { readJson, getJson, postJson, patchJson, deleteJson } = httpClient;
const { registerAndSignIn } = createAuthClient(httpClient);

const createAccount = async (): Promise<string> =>
  registerAndSignIn(buildTestUser(`dishes-${randomUUID()}`));

const createDish = async (
  cookie: string,
  change: Record<string, unknown> = {},
): Promise<DishBody> => {
  const response = await postJson(DISHES_PATH, { ...VALID_DISH, ...change }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);

  return readJson<DishBody>(response);
};

const readDish = async (cookie: string, id: string): Promise<DishBody> => {
  const response = await getJson(`${DISHES_PATH}/${id}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<DishBody>(response);
};

const readList = async (cookie: string, query: Record<string, string> = {}): Promise<ListBody> => {
  const response = await getJson(`${DISHES_PATH}?${new URLSearchParams(query)}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<ListBody>(response);
};

const readDishList = async (cookie: string): Promise<DishBody[]> => {
  const { data } = await readList(cookie);

  return data;
};

const readNameList = async (cookie: string, search: string): Promise<string[]> => {
  const { data, meta } = await readList(cookie, { search });
  expect(meta.total).toBe(data.length);

  return data.map(({ name }) => name);
};

const expectRefusal = async (response: Response, status: number, code: string): Promise<void> => {
  expect(response.status).toBe(status);
  expect(await readJson<ErrorBody>(response)).toMatchObject({ code });
};

const expectFieldRefusal = async (response: Response, field: string): Promise<void> => {
  expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
  const { code, details } = await readJson<ErrorBody>(response);
  expect(code).toBe(ErrorCode.ValidationError);
  expect(details?.messages).not.toEqual([]);
  expect(details?.messages?.every((message) => message.startsWith(`${field} `))).toBe(true);
};

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrations(databaseUrl);
  ({ app, baseUrl } = await bootIntegrationApp());
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app, container });
});

describe('dishes: store and read', () => {
  it.each(DISH_MEASURE_LIST)('stores a dish with the measure %s', async (measure) => {
    const cookie = await createAccount();
    const created = await createDish(cookie, { name: '  Борщ  ', measure });

    expect(created).toEqual({
      id: expect.any(String),
      name: 'Борщ',
      measure,
      calories: VALID_DISH.calories,
      recipeId: null,
      areCaloriesFromRecipe: false,
      isIngredient: false,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(await readDish(cookie, created.id)).toEqual(created);
  });

  it('accepts the bounds of the calories and the longest name', async () => {
    const cookie = await createAccount();
    const name = 'ї'.repeat(NAME_MAX_LENGTH);

    expect(await createDish(cookie, { calories: DISH_MIN_CALORIES })).toMatchObject({
      calories: DISH_MIN_CALORIES,
    });
    expect(await createDish(cookie, { calories: DISH_MAX_CALORIES, name })).toMatchObject({
      calories: DISH_MAX_CALORIES,
      name,
    });
  });

  it('refuses a wrong or missing value, names the field and stores nothing', async () => {
    const cookie = await createAccount();
    const caseList = [
      ...WRONG_VALUE_LIST,
      ...MISSING_FIELD_LIST.map((field): [string, unknown] => [field, undefined]),
    ];

    await Promise.all(
      caseList.map(async ([field, value]) =>
        expectFieldRefusal(
          await postJson(DISHES_PATH, { ...VALID_DISH, [field]: value }, cookie),
          field,
        ),
      ),
    );

    expect(await readDishList(cookie)).toEqual([]);
  });
});

describe('dishes: the list', () => {
  it('sorts by the alphabet without a difference between capital and small letters', async () => {
    const cookie = await createAccount();
    await Promise.all(
      NAME_LIST_IN_ORDER.toReversed().map(async (name) => createDish(cookie, { name })),
    );

    const { data } = await readList(cookie);

    expect(data.map(({ name }) => name)).toEqual(NAME_LIST_IN_ORDER);
  });

  it('gives dishes with the same name a fixed order over the pages', async () => {
    const cookie = await createAccount();
    const other = await createDish(cookie, { name: 'Soup' });
    const sameNameList = [
      await createDish(cookie, { name: 'SALAD' }),
      await createDish(cookie, { name: 'salad' }),
      await createDish(cookie, { name: 'Salad' }),
    ];
    const pageList = [
      await readList(cookie, { page: '1', limit: '3' }),
      await readList(cookie, { page: '2', limit: '3' }),
    ];

    expect(pageList.flatMap(({ data }) => data.map(({ id }) => id))).toEqual([
      ...sameNameList.map(({ id }) => id).toSorted(),
      other.id,
    ]);
    expect(pageList.map(({ meta }) => meta)).toEqual([
      { page: 1, limit: 3, total: 4 },
      { page: 2, limit: 3, total: 4 },
    ]);
  });

  it('keeps the dishes whose name contains the search text', async () => {
    const cookie = await createAccount();
    const nameList = ['Їжачок', 'Морозиво 5%', 'Морозиво 50', 'a_b', 'acb'];
    await Promise.all(nameList.map(async (name) => createDish(cookie, { name })));

    expect(await readNameList(cookie, 'їЖАЧ')).toEqual(['Їжачок']);
    expect(await readNameList(cookie, ' морозиво ')).toEqual(['Морозиво 5%', 'Морозиво 50']);
    expect(await readNameList(cookie, '5%')).toEqual(['Морозиво 5%']);
    expect(await readNameList(cookie, 'A_B')).toEqual(['a_b']);
    expect(await readNameList(cookie, 'pizza')).toEqual([]);
    expect(await readNameList(cookie, '  ')).toEqual(nameList);
  });

  it('refuses a search text that is too long or holds U+0000', async () => {
    const cookie = await createAccount();

    await Promise.all(
      ['a'.repeat(DISH_SEARCH_MAX_LENGTH + 1), 'a\u0000b'].map(async (search) => {
        const query = new URLSearchParams({ search });
        await expectFieldRefusal(await getJson(`${DISHES_PATH}?${query}`, cookie), 'search');
      }),
    );
  });
});

describe('dishes: change and delete', () => {
  it.each<[field: string, change: Record<string, unknown>]>([
    ['the name', { name: 'Green borscht' }],
    ['the measure', { measure: DISH_MEASURE.hundredGrams }],
    ['the calories', { calories: DISH_MIN_CALORIES }],
    ['nothing', {}],
  ])('changes %s and keeps the other values', async (_field, change) => {
    const cookie = await createAccount();
    const { updatedAt, ...created } = await createDish(cookie);
    const response = await patchJson(`${DISHES_PATH}/${created.id}`, change, cookie);
    const changed = await readJson<DishBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(changed).toEqual({ ...created, ...change, updatedAt: expect.any(String) });
    expect(changed.updatedAt).not.toBe(updatedAt);
    expect(await readDish(cookie, created.id)).toEqual(changed);
  });

  it('refuses a change with a wrong value, names the field and changes nothing', async () => {
    const cookie = await createAccount();
    const created = await createDish(cookie);

    await Promise.all(
      WRONG_VALUE_LIST.map(async ([field, value]) =>
        expectFieldRefusal(
          await patchJson(`${DISHES_PATH}/${created.id}`, { [field]: value }, cookie),
          field,
        ),
      ),
    );

    expect(await readDish(cookie, created.id)).toEqual(created);
  });

  it('deletes only the named dish', async () => {
    const cookie = await createAccount();
    const deleted = await createDish(cookie);
    const kept = await createDish(cookie);
    const response = await deleteJson(`${DISHES_PATH}/${deleted.id}`, undefined, cookie);

    expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
    expect(await readDishList(cookie)).toEqual([kept]);
    await expectRefusal(
      await getJson(`${DISHES_PATH}/${deleted.id}`, cookie),
      HTTP_STATUS_CODE.NotFound,
      ErrorCode.NotFound,
    );
  });
});

describe('dishes: access', () => {
  it('answers 404 for an unknown dish and for one of another person', async () => {
    const [ownerCookie, otherCookie] = [await createAccount(), await createAccount()];
    const dish = await createDish(ownerCookie);

    const pathList = [dish.id, UNKNOWN_ID].map((id) => `${DISHES_PATH}/${id}`);
    const responseList = await Promise.all(
      pathList.flatMap((path) => [
        getJson(path, otherCookie),
        patchJson(path, { name: 'Taken' }, otherCookie),
        deleteJson(path, undefined, otherCookie),
      ]),
    );

    await Promise.all(
      responseList.map(async (response) =>
        expectRefusal(response, HTTP_STATUS_CODE.NotFound, ErrorCode.NotFound),
      ),
    );

    expect(await readDishList(otherCookie)).toEqual([]);
    expect(await readDish(ownerCookie, dish.id)).toEqual(dish);
  });

  it('answers 401 without a session', async () => {
    const path = `${DISHES_PATH}/${UNKNOWN_ID}`;
    const responseList = await Promise.all([
      getJson(DISHES_PATH),
      postJson(DISHES_PATH, VALID_DISH),
      getJson(path),
      patchJson(path, { name: 'Soup' }),
      deleteJson(path, undefined),
    ]);

    expect(responseList.map(({ status }) => status)).toEqual(
      responseList.map(() => HTTP_STATUS_CODE.Unauthorized),
    );
  });
});
