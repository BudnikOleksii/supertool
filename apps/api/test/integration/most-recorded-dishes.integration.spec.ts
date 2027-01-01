import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DISH_MEASURE } from '@supertool/config/src/api-limits/dish';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { buildTestUser } from '../helpers/auth-client.js';
import {
  authClient,
  httpClient,
  startApiWithoutTimer,
  startDatabase,
  stopDatabase,
} from '../helpers/fixed-date-api.js';
import { BOOT_TIMEOUT_MS } from '../helpers/postgres-container.js';

interface DishPage {
  data: { id: string; name: string }[];
  meta: { total: number };
}

const DISHES_PATH = '/api/v1/dishes';
const MOMENT = '2026-12-28T22:30:00Z';
const TODAY = '2026-12-29';
const YESTERDAY = '2026-12-28';
const FIRST_COUNTED_DAY = '2026-11-29';
const LAST_IGNORED_DAY = '2026-11-28';

const { readJson, getJson, postJson, deleteJson } = httpClient;

const createAccount = async (): Promise<string> =>
  authClient.registerAndSignIn(buildTestUser(`use-${randomUUID()}`));

const createDish = async (cookie: string, name: string): Promise<string> => {
  const response = await postJson(
    DISHES_PATH,
    { name, measure: DISH_MEASURE.portion, calories: 100 },
    cookie,
  );
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);
  const { id } = await readJson<{ id: string }>(response);

  return id;
};

const recordOnDays = async (cookie: string, name: string, dateList: string[]): Promise<string> => {
  const dishId = await createDish(cookie, name);
  await dateList.reduce(async (previous, date) => {
    await previous;
    const entry = { date, dishId, quantity: 1 };
    const response = await postJson('/api/v1/diary-entries', entry, cookie);
    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
  }, Promise.resolve());

  return dishId;
};

const recordDish = async (cookie: string, dishId: string): Promise<void> => {
  const entry = { date: TODAY, dishId, quantity: 1.5 };
  const response = await postJson('/api/v1/diary-entries', entry, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);
};

const createRecipe = async (cookie: string, ingredientId: string): Promise<string> => {
  const recipe = {
    name: 'recipe',
    ingredientList: [{ dishId: ingredientId, quantity: 4, unit: 'portions' }],
    stepList: [],
    yield: { quantity: 2, unit: 'portions' },
  };
  const response = await postJson('/api/v1/recipes', recipe, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);
  const { dishId } = await readJson<{ dishId: string }>(response);

  return dishId;
};

const readNameList = async (cookie: string, query: string): Promise<string[]> => {
  const response = await getJson(`${DISHES_PATH}?${query}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
  const { data } = await readJson<DishPage>(response);

  return data.map(({ name }) => name);
};

beforeAll(async () => {
  await startDatabase();
  await startApiWithoutTimer(MOMENT);
}, BOOT_TIMEOUT_MS);

afterAll(stopDatabase);

describe('the dishes with the most entries first', () => {
  it('counts today and the 30 days before it, and sorts the others by name', async () => {
    const cookie = await createAccount();
    await recordOnDays(cookie, 'ignored', [LAST_IGNORED_DAY, LAST_IGNORED_DAY]);
    await recordOnDays(cookie, 'unused', []);
    await recordOnDays(cookie, 'counted', [FIRST_COUNTED_DAY]);
    await recordOnDays(cookie, 'twice', [FIRST_COUNTED_DAY, YESTERDAY]);

    expect(await readNameList(cookie, 'sortBy=mostRecorded')).toEqual([
      'twice',
      'counted',
      'ignored',
      'unused',
    ]);
    expect(await readNameList(cookie, 'sortBy=name')).toEqual([
      'counted',
      'ignored',
      'twice',
      'unused',
    ]);
  });

  it('puts the dish with the latest entry first when the number is equal', async () => {
    const cookie = await createAccount();
    await recordOnDays(cookie, 'b', [TODAY]);
    await recordOnDays(cookie, 'c', [TODAY]);
    await recordOnDays(cookie, 'a', [YESTERDAY]);

    expect(await readNameList(cookie, 'sortBy=mostRecorded')).toEqual(['c', 'b', 'a']);
  });

  it('offers the dish of a recipe in the same order', async () => {
    const cookie = await createAccount();
    await recordOnDays(cookie, 'dish', [YESTERDAY]);
    const ingredientId = await createDish(cookie, 'ingredient');
    const recipeDishId = await createRecipe(cookie, ingredientId);
    expect(await readNameList(cookie, 'sortBy=mostRecorded')).toEqual([
      'dish',
      'ingredient',
      'recipe',
    ]);

    await recordDish(cookie, recipeDishId);
    expect(await readNameList(cookie, 'sortBy=mostRecorded')).toEqual([
      'recipe',
      'dish',
      'ingredient',
    ]);
  });

  it('keeps the search and the pages', async () => {
    const cookie = await createAccount();
    await recordOnDays(cookie, 'soup 1', []);
    await recordOnDays(cookie, 'soup 2', [TODAY]);
    await recordOnDays(cookie, 'rice', [TODAY, TODAY]);
    const query = 'sortBy=mostRecorded&search=soup&limit=1';

    expect(await readNameList(cookie, `${query}&page=1`)).toEqual(['soup 2']);
    expect(await readNameList(cookie, `${query}&page=2`)).toEqual(['soup 1']);
  });

  it('never counts the entries of another person or of a deleted dish', async () => {
    const cookie = await createAccount();
    const deletedId = await recordOnDays(cookie, 'deleted', [TODAY, TODAY]);
    await recordOnDays(cookie, 'b', [TODAY]);
    await recordOnDays(cookie, 'a', []);
    await recordOnDays(await createAccount(), 'a', [TODAY, TODAY]);
    await deleteJson(`${DISHES_PATH}/${deletedId}`, undefined, cookie);

    expect(await readNameList(cookie, 'sortBy=mostRecorded')).toEqual(['b', 'a']);
  });

  it('refuses an unknown order', async () => {
    const response = await getJson(`${DISHES_PATH}?sortBy=calories`, await createAccount());

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
  });
});
