import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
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

interface DishBody {
  id: string;
  name: string;
  calories: number;
  recipeId: string | null;
  isIngredient: boolean;
}

interface RecipeBody {
  id: string;
  dishId: string | null;
}

interface PreparedDishes {
  cookie: string;
  borscht: DishBody;
  beetroot: DishBody;
}

const DISHES_PATH = '/api/v1/dishes';
const RECIPES_PATH = '/api/v1/recipes';
const DIARY_PATH = '/api/v1/diary-entries';
const MOMENT = '2026-12-28T22:30:00Z';
const TODAY = '2026-12-29';
const TWO_PORTIONS = { quantity: 2, unit: 'portions' };
const TYPED = { measure: 'hundredGrams', calories: 250 };
const CALCULATED = { measure: 'portion', calories: 310 };

const { readJson, getJson, postJson, patchJson, deleteJson } = httpClient;

const readBody = async <Body>(response: Response, status: number): Promise<Body> => {
  expect(response.status).toBe(status);

  return readJson<Body>(response);
};

const createAccount = async (): Promise<string> =>
  authClient.registerAndSignIn(buildTestUser(`recipe-for-dish-${randomUUID()}`));

const createDish = async (cookie: string, values: object): Promise<DishBody> =>
  readBody(await postJson(DISHES_PATH, values, cookie), HTTP_STATUS_CODE.Created);

const readDishList = async (cookie: string): Promise<DishBody[]> => {
  const { data } = await readBody<{ data: DishBody[] }>(
    await getJson(`${DISHES_PATH}?sortBy=mostRecorded`, cookie),
    HTTP_STATUS_CODE.Ok,
  );

  return data;
};

const prepareDishes = async (): Promise<PreparedDishes> => {
  const cookie = await createAccount();
  const beetroot = await createDish(cookie, {
    name: 'Beetroot',
    measure: 'portion',
    calories: 310,
  });
  const borscht = await createDish(cookie, { name: 'Borscht', ...TYPED });
  expect(borscht).toMatchObject({ recipeId: null, isIngredient: false });

  return { cookie, borscht, beetroot };
};

const buildRecipe = ({ borscht, beetroot }: PreparedDishes, change: object = {}): object => ({
  name: 'Borscht',
  dishId: borscht.id,
  ingredientList: [{ dishId: beetroot.id, ...TWO_PORTIONS }],
  stepList: ['Boil'],
  yield: TWO_PORTIONS,
  ...change,
});

const createRecipe = async (prepared: PreparedDishes, change: object = {}): Promise<RecipeBody> =>
  readBody(
    await postJson(RECIPES_PATH, buildRecipe(prepared, change), prepared.cookie),
    HTTP_STATUS_CODE.Created,
  );

const expectRefusal = async (response: Response, status: number, text: string): Promise<void> => {
  const body = await response.text();
  expect(response.status).toBe(status);
  expect(body).toContain(text);
};

beforeAll(async () => {
  await startDatabase();
  await startApiWithoutTimer(MOMENT);
}, BOOT_TIMEOUT_MS);

afterAll(stopDatabase);

describe('a recipe for a dish of the list', () => {
  it('takes the dish, which keeps its place and its entries', async () => {
    const prepared = await prepareDishes();
    const { cookie, borscht, beetroot } = prepared;
    const entry = { date: TODAY, dishId: borscht.id, quantity: 200 };
    const recorded = await readBody(
      await postJson(DIARY_PATH, entry, cookie),
      HTTP_STATUS_CODE.Created,
    );
    expect(recorded).toMatchObject({ calories: 500 });

    const recipe = await createRecipe(prepared, { name: 'Green borscht' });

    expect(recipe.dishId).toBe(borscht.id);
    expect(await readDishList(cookie)).toMatchObject([
      { id: borscht.id, name: 'Green borscht', recipeId: recipe.id, ...CALCULATED },
      { id: beetroot.id, recipeId: null, isIngredient: true },
    ]);
    const day = await readBody<{ entryList: object[] }>(
      await getJson(`/api/v1/diary-days/${TODAY}`, cookie),
      HTTP_STATUS_CODE.Ok,
    );
    expect(day.entryList).toMatchObject([{ name: 'Borscht', calories: 500 }]);
  });

  it('leaves the typed calories until its own ones are known', async () => {
    const prepared = await prepareDishes();
    const { cookie, borscht } = prepared;
    const recipe = await createRecipe(prepared, { yield: null, name: 'Green borscht' });
    const path = `${DISHES_PATH}/${borscht.id}`;

    expect(await readBody(await getJson(path, cookie), HTTP_STATUS_CODE.Ok)).toMatchObject({
      name: 'Green borscht',
      ...TYPED,
      areCaloriesFromRecipe: false,
    });
    await readBody(await patchJson(path, { calories: 260 }, cookie), HTTP_STATUS_CODE.Ok);
    await readBody(
      await patchJson(`${RECIPES_PATH}/${recipe.id}`, { yield: TWO_PORTIONS }, cookie),
      HTTP_STATUS_CODE.Ok,
    );

    expect(await readBody(await getJson(path, cookie), HTTP_STATUS_CODE.Ok)).toMatchObject({
      ...CALCULATED,
      areCaloriesFromRecipe: true,
    });
  });

  it('leaves the dish with its last calories when it is deleted, and another one can follow', async () => {
    const prepared = await prepareDishes();
    const { cookie, borscht } = prepared;
    const { id } = await createRecipe(prepared);
    await deleteJson(`${RECIPES_PATH}/${id}`, undefined, cookie);
    const [, dish] = await readDishList(cookie);
    expect(dish).toMatchObject({ id: borscht.id, recipeId: null, ...CALCULATED });

    await createRecipe(prepared);
  });
});

describe('a recipe for a dish that cannot have one', () => {
  it('is refused for a dish with a recipe and for an ingredient', async () => {
    const prepared = await prepareDishes();
    const { cookie, beetroot } = prepared;
    await createRecipe(prepared);
    const dishList = await readDishList(cookie);

    await expectRefusal(
      await postJson(RECIPES_PATH, buildRecipe(prepared), cookie),
      HTTP_STATUS_CODE.Conflict,
      'dishId must not have a recipe',
    );
    await expectRefusal(
      await postJson(
        RECIPES_PATH,
        buildRecipe(prepared, { dishId: beetroot.id, ingredientList: [] }),
        cookie,
      ),
      HTTP_STATUS_CODE.Conflict,
      'dishId must not be an ingredient',
    );
    expect(await readDishList(cookie)).toEqual(dishList);
  });

  it('is refused when the dish is its own ingredient', async () => {
    const prepared = await prepareDishes();
    const ingredientList = [{ name: 'Salt' }, { dishId: prepared.borscht.id }];

    await expectRefusal(
      await postJson(RECIPES_PATH, buildRecipe(prepared, { ingredientList }), prepared.cookie),
      HTTP_STATUS_CODE.BadRequest,
      'ingredientList.1.dishId',
    );
  });

  it('is refused for an unknown dish and for one of another person', async () => {
    const prepared = await prepareDishes();
    const { borscht: foreignDish } = await prepareDishes();

    await Promise.all(
      ['unknown-id', foreignDish.id].map(async (dishId) =>
        expectRefusal(
          await postJson(RECIPES_PATH, buildRecipe(prepared, { dishId }), prepared.cookie),
          HTTP_STATUS_CODE.NotFound,
          ErrorCode.NotFound,
        ),
      ),
    );
  });

  it.each<[text: string, secondRefusal: number, buildSecond: (prepared: PreparedDishes) => object]>(
    [
      ['the same recipe', HTTP_STATUS_CODE.Conflict, buildRecipe],
      [
        'a recipe with the dish as an ingredient',
        HTTP_STATUS_CODE.BadRequest,
        ({ borscht }) => ({ name: 'Soup', ingredientList: [{ dishId: borscht.id }], stepList: [] }),
      ],
    ],
  )(
    'is stored once when %s comes at the same moment',
    async (_text, secondRefusal, buildSecond) => {
      const prepared = await prepareDishes();
      const { cookie, borscht } = prepared;
      const responseList = await Promise.all(
        [buildRecipe(prepared), buildSecond(prepared)].map(async (body) =>
          postJson(RECIPES_PATH, body, cookie),
        ),
      );

      expect([
        [HTTP_STATUS_CODE.Created, secondRefusal],
        [HTTP_STATUS_CODE.Conflict, HTTP_STATUS_CODE.Created],
      ]).toContainEqual(responseList.map(({ status }) => status));
      const dishList = await readDishList(cookie);
      const dish = dishList.find(({ id }) => id === borscht.id);
      expect(dish?.isIngredient).toBe(dish?.recipeId === null);
    },
  );
});
