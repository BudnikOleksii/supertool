import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DISH_MEASURE } from '@supertool/config/src/api-limits/dish';
import {
  DIARY_FOOD_MAX_CALORIES,
  DIARY_MAX_GRAMS,
  DIARY_MAX_PORTIONS,
} from '@supertool/config/src/api-limits/food-diary';
import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { buildTestUser } from '../helpers/auth-client.js';
import {
  authClient,
  httpClient,
  requirePool,
  startApiWithoutTimer,
  startDatabase,
  stopDatabase,
} from '../helpers/fixed-date-api.js';
import { holdDeletedDish } from '../helpers/hold-rows.js';
import { BOOT_TIMEOUT_MS } from '../helpers/postgres-container.js';
import { waitForBlockedConnections } from '../helpers/wait-for-blocked-connections.js';

interface EntryBody {
  id: string;
  name: string | null;
  calories: number;
}

interface DayBody {
  date: string;
  isToday: boolean;
  entryList: EntryBody[];
  calories: number;
}

interface ErrorBody {
  code: string;
  details?: { messages?: string[] };
}

type Values = Record<string, unknown>;

const ENTRIES_PATH = '/api/v1/diary-entries';
const DAYS_PATH = '/api/v1/diary-days';
const DISHES_PATH = '/api/v1/dishes';
const UNKNOWN_ID = 'unknown-id';
const MOMENT = '2026-12-28T22:30:00Z';
const TODAY = '2026-12-29';
const YESTERDAY = '2026-12-28';
const TOMORROW = '2026-12-30';
const SOUP = { name: 'Soup', measure: DISH_MEASURE.portion, calories: 125 };
const RICE = { name: 'Rice', measure: DISH_MEASURE.hundredGrams, calories: 85 };
const APPLE = { calories: 80, name: 'Apple' };
const LONG_NAME = 'ї'.repeat(NAME_MAX_LENGTH);

const WRONG_PORTION_LIST: Values[] = [
  { quantity: 0 },
  { quantity: -1 },
  { quantity: 100.01 },
  { quantity: 1.155 },
  { quantity: 1e-7 },
  { quantity: '1' },
  { quantity: null },
];
const WRONG_GRAM_LIST: Values[] = [
  { quantity: 0 },
  { quantity: 0.5 },
  { quantity: 150.5 },
  { quantity: DIARY_MAX_GRAMS + 1 },
];
const WRONG_FOOD_LIST: Values[] = [
  {},
  { name: 'Apple' },
  { calories: -1 },
  { calories: 10.5 },
  { calories: DIARY_FOOD_MAX_CALORIES + 1 },
  { calories: '80' },
  { calories: null },
  { ...APPLE, quantity: 1 },
  { ...APPLE, name: `${LONG_NAME}a` },
  { ...APPLE, name: 'a\u0000b' },
  { ...APPLE, name: null },
  { ...APPLE, date: TOMORROW },
  { ...APPLE, date: '1999-12-31' },
  { ...APPLE, date: '2026-02-30' },
  { ...APPLE, date: '2026-1-1' },
  { ...APPLE, date: null },
];

const { readJson, getJson, postJson, patchJson, deleteJson } = httpClient;

const createAccount = async (): Promise<string> =>
  authClient.registerAndSignIn(buildTestUser(`diary-${randomUUID()}`));

const createDish = async (cookie: string, dish: Values): Promise<string> => {
  const response = await postJson(DISHES_PATH, dish, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);
  const { id } = await readJson<{ id: string }>(response);

  return id;
};

const record = async (cookie: string, values: Values): Promise<EntryBody> => {
  const response = await postJson(ENTRIES_PATH, { date: TODAY, ...values }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);

  return readJson<EntryBody>(response);
};

const change = async (cookie: string, id: string, values: Values): Promise<EntryBody> => {
  const response = await patchJson(`${ENTRIES_PATH}/${id}`, values, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<EntryBody>(response);
};

const changeDish = async (cookie: string, dishId: string): Promise<void> => {
  const values = { name: 'Stew', measure: DISH_MEASURE.hundredGrams, calories: 999 };
  const response = await patchJson(`${DISHES_PATH}/${dishId}`, values, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
};

const deleteDish = async (cookie: string, dishId: string): Promise<void> => {
  const response = await deleteJson(`${DISHES_PATH}/${dishId}`, undefined, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
};

const readDay = async (cookie: string, day: string): Promise<DayBody> => {
  const response = await getJson(`${DAYS_PATH}/${day}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<DayBody>(response);
};

const expectRefusal = async (response: Response, status: number, code: string): Promise<void> => {
  expect(response.status).toBe(status);
  expect(await readJson<ErrorBody>(response)).toMatchObject({ code });
};

const expectWrongValue = async (response: Response): Promise<void> => {
  expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
  const { code, details } = await readJson<ErrorBody>(response);
  expect(code).toBe(ErrorCode.ValidationError);
  expect(details?.messages).toEqual(expect.arrayContaining([expect.any(String)]));
};

beforeAll(async () => {
  await startDatabase();
  await startApiWithoutTimer(MOMENT);
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopDatabase();
});

describe('food diary: record and read', () => {
  it.each([
    { dish: SOUP, quantity: 0.5, calories: 63 },
    { dish: RICE, quantity: 150, calories: 128 },
    { dish: SOUP, quantity: DIARY_MAX_PORTIONS, calories: 12_500 },
    { dish: RICE, quantity: DIARY_MAX_GRAMS, calories: 8500 },
  ])('records $quantity of $dish.name as $calories kcal', async ({ dish, quantity, calories }) => {
    const cookie = await createAccount();
    const dishId = await createDish(cookie, dish);
    const entry = await record(cookie, { dishId, quantity });

    expect(entry).toEqual({
      id: expect.any(String),
      date: TODAY,
      dishId,
      name: dish.name,
      measure: dish.measure,
      caloriesPerMeasure: dish.calories,
      quantity,
      calories,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(await readDay(cookie, TODAY)).toEqual({
      date: TODAY,
      isToday: true,
      entryList: [entry],
      calories,
      dailyLimit: null,
    });
  });

  it.each([
    [{ calories: 0 }, null],
    [{ calories: DIARY_FOOD_MAX_CALORIES, name: ` ${LONG_NAME} ` }, LONG_NAME],
    [{ calories: 80, name: '  ' }, null],
  ])('records one-off food without a dish (%#)', async (values, name) => {
    const cookie = await createAccount();

    expect(await record(cookie, values)).toMatchObject({
      dishId: null,
      name,
      measure: null,
      caloriesPerMeasure: null,
      quantity: null,
      calories: values.calories,
    });
    const dishList = await readJson<{ data: unknown[] }>(await getJson(DISHES_PATH, cookie));
    expect(dishList.data).toEqual([]);
  });

  it('answers with the entries in the order of the recording', async () => {
    const cookie = await createAccount();
    await record(cookie, { calories: 100, name: 'a' });
    await record(cookie, { calories: 100, name: 'b' });
    const { id: earliestId } = await record(cookie, { calories: 100, name: 'c' });
    await requirePool().query(
      "UPDATE diary_entries SET created_at = created_at - interval '1 hour' WHERE id = $1",
      [earliestId],
    );

    const { entryList } = await readDay(cookie, TODAY);

    expect(entryList.map(({ name }) => name)).toEqual(['c', 'a', 'b']);
  });

  it('keeps the days apart', async () => {
    const cookie = await createAccount();
    await record(cookie, { calories: 100 });
    await record(cookie, { calories: 200 });
    await record(cookie, { ...APPLE, date: YESTERDAY });

    expect(await readDay(cookie, 'today')).toMatchObject({
      date: TODAY,
      isToday: true,
      entryList: [{ calories: 100 }, { calories: 200 }],
      calories: 300,
    });
    expect(await readDay(cookie, YESTERDAY)).toMatchObject({
      isToday: false,
      entryList: [APPLE],
      calories: APPLE.calories,
    });
    expect(await readDay(cookie, '2000-01-01')).toEqual({
      date: '2000-01-01',
      isToday: false,
      entryList: [],
      calories: 0,
      dailyLimit: null,
    });
  });
});

describe('food diary: a dish that is deleted at the same moment', () => {
  it('answers 404 and stores nothing when the dish goes before the entry is stored', async () => {
    const cookie = await createAccount();
    const dishId = await createDish(cookie, SOUP);
    const { commit } = await holdDeletedDish(requirePool(), dishId);

    const [response] = await Promise.all([
      postJson(ENTRIES_PATH, { date: TODAY, dishId, quantity: 1 }, cookie),
      waitForBlockedConnections(requirePool(), 1).finally(commit),
    ]);

    await expectRefusal(response, HTTP_STATUS_CODE.NotFound, ErrorCode.NotFound);
    expect(await readDay(cookie, TODAY)).toMatchObject({ entryList: [], calories: 0 });
  });
});

describe('food diary: change and delete', () => {
  it('keeps an entry as it was after its dish is changed and deleted', async () => {
    const cookie = await createAccount();
    const dishId = await createDish(cookie, SOUP);
    const entry = await record(cookie, { dishId, quantity: 2 });
    const day = await readDay(cookie, TODAY);

    await changeDish(cookie, dishId);
    expect(await readDay(cookie, TODAY)).toEqual(day);
    await deleteDish(cookie, dishId);

    expect(await readDay(cookie, TODAY)).toEqual({
      ...day,
      entryList: [{ ...entry, dishId: null }],
    });
  });

  it('corrects a quantity with the old calories after its dish is changed and deleted', async () => {
    const cookie = await createAccount();
    const dishId = await createDish(cookie, SOUP);
    const { id } = await record(cookie, { dishId, quantity: 2 });

    await changeDish(cookie, dishId);
    expect(await change(cookie, id, { quantity: 3 })).toMatchObject({
      name: SOUP.name,
      measure: SOUP.measure,
      caloriesPerMeasure: SOUP.calories,
      calories: 375,
    });
    await deleteDish(cookie, dishId);
    expect(await change(cookie, id, { quantity: 0.5 })).toMatchObject({ calories: 63 });
  });

  it('changes the calories and the name of one-off food', async () => {
    const cookie = await createAccount();
    const { id } = await record(cookie, APPLE);

    expect(await change(cookie, id, { calories: 90 })).toMatchObject({ ...APPLE, calories: 90 });
    expect(await change(cookie, id, { name: ' Pear ' })).toMatchObject({
      calories: 90,
      name: 'Pear',
    });
    expect(await change(cookie, id, { name: '' })).toMatchObject({ calories: 90, name: null });
  });

  it('deletes only the named entry, also after the deletion of its dish', async () => {
    const cookie = await createAccount();
    const dishId = await createDish(cookie, SOUP);
    const { id } = await record(cookie, { dishId, quantity: 1 });
    const kept = await record(cookie, APPLE);
    await deleteDish(cookie, dishId);

    const response = await deleteJson(`${ENTRIES_PATH}/${id}`, undefined, cookie);

    expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
    expect(await readDay(cookie, TODAY)).toMatchObject({
      entryList: [kept],
      calories: APPLE.calories,
    });
  });
});

describe('food diary: wrong values', () => {
  it('refuses a wrong new entry and stores nothing', async () => {
    const cookie = await createAccount();
    const soup = { dishId: await createDish(cookie, SOUP) };
    const rice = { dishId: await createDish(cookie, RICE) };
    const wrongList: Values[] = [
      ...WRONG_PORTION_LIST.map(({ quantity }) => ({ dishId: soup.dishId, quantity })),
      ...WRONG_GRAM_LIST.map(({ quantity }) => ({ dishId: rice.dishId, quantity })),
      ...WRONG_FOOD_LIST,
      { ...soup, quantity: 1, calories: 80 },
      { ...soup, quantity: 1, name: 'Apple' },
      soup,
    ];

    await Promise.all(
      wrongList.map(async (values) =>
        expectWrongValue(await postJson(ENTRIES_PATH, { date: TODAY, ...values }, cookie)),
      ),
    );

    expect(await readDay(cookie, TODAY)).toMatchObject({ entryList: [], calories: 0 });
  });

  it('refuses a change that does not fit the entry and changes nothing', async () => {
    const cookie = await createAccount();
    const dishId = await createDish(cookie, SOUP);
    const soup = await record(cookie, { dishId, quantity: 1 });
    const apple = await record(cookie, APPLE);
    const wrongList: [id: string, values: Values][] = [
      [soup.id, { calories: 80 }],
      [soup.id, { name: 'Stew' }],
      [soup.id, { quantity: 0 }],
      [soup.id, { quantity: 1.155 }],
      [soup.id, { quantity: null }],
      [apple.id, { quantity: 1 }],
      [apple.id, { calories: -1 }],
      [apple.id, { calories: null }],
      [apple.id, { name: `${LONG_NAME}a` }],
    ];

    await Promise.all(
      wrongList.map(async ([id, values]) =>
        expectWrongValue(await patchJson(`${ENTRIES_PATH}/${id}`, values, cookie)),
      ),
    );

    expect(await readDay(cookie, TODAY)).toMatchObject({ entryList: [soup, apple] });
  });

  it.each([TOMORROW, '1999-12-31', '2026-02-30', 'tomorrow', '%00'])(
    'refuses to read the day %s',
    async (day) => {
      const cookie = await createAccount();

      await expectWrongValue(await getJson(`${DAYS_PATH}/${day}`, cookie));
    },
  );
});

describe('food diary: access', () => {
  it('answers 404 for a dish or an entry that is unknown or of another person', async () => {
    const [ownerCookie, otherCookie] = [await createAccount(), await createAccount()];
    const dishId = await createDish(ownerCookie, SOUP);
    const entry = await record(ownerCookie, { dishId, quantity: 1 });
    const responseList = await Promise.all([
      ...[dishId, UNKNOWN_ID].map(async (id) =>
        postJson(ENTRIES_PATH, { date: TODAY, dishId: id, quantity: 1 }, otherCookie),
      ),
      ...[entry.id, UNKNOWN_ID].flatMap((id) => [
        patchJson(`${ENTRIES_PATH}/${id}`, { quantity: 2 }, otherCookie),
        deleteJson(`${ENTRIES_PATH}/${id}`, undefined, otherCookie),
      ]),
    ]);

    await Promise.all(
      responseList.map(async (response) =>
        expectRefusal(response, HTTP_STATUS_CODE.NotFound, ErrorCode.NotFound),
      ),
    );
    expect(await readDay(otherCookie, TODAY)).toMatchObject({ entryList: [] });
    expect(await readDay(ownerCookie, TODAY)).toMatchObject({ entryList: [entry] });
  });

  it('answers 401 without a session', async () => {
    const path = `${ENTRIES_PATH}/${UNKNOWN_ID}`;
    const responseList = await Promise.all([
      postJson(ENTRIES_PATH, { date: TODAY, ...APPLE }),
      patchJson(path, { calories: 1 }),
      deleteJson(path, undefined),
      getJson(`${DAYS_PATH}/today`),
      getJson(`${DAYS_PATH}/${TODAY}`),
    ]);

    expect(responseList.map(({ status }) => status)).toEqual(
      responseList.map(() => HTTP_STATUS_CODE.Unauthorized),
    );
  });
});
