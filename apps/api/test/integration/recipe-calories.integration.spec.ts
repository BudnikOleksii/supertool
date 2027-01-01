import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { buildTestUser, createAuthClient } from '../helpers/auth-client.js';
import { holdPerson } from '../helpers/hold-rows.js';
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

interface DishBody {
  id: string;
  name: string;
  measure: string;
  calories: number;
  recipeId: string | null;
  areCaloriesFromRecipe: boolean;
}

interface IngredientBody {
  id: string;
  name: string;
  dishId: string | null;
  measure: string | null;
  caloriesPerMeasure: number | null;
  calories: number | null;
}

interface RecipeBody {
  id: string;
  name: string;
  ingredientList: IngredientBody[];
  calories: {
    wholeRecipe: number | null;
    perMeasure: number | null;
    measure: string | null;
    problemList: string[];
  };
  dishId: string | null;
}

interface ListBody<Item> {
  data: Item[];
}

interface EntryBody {
  id: string;
  name: string;
  calories: number;
}

interface PreparedRecipe {
  cookie: string;
  egg: DishBody;
  recipe: RecipeBody;
}

const DISHES_PATH = '/api/v1/dishes';
const RECIPES_PATH = '/api/v1/recipes';
const DIARY_PATH = '/api/v1/diary-entries';
const DAYS_PATH = '/api/v1/diary-days';
const ENTRY_DATE = '2026-01-15';
const TWO_PORTIONS = { quantity: 2, unit: 'portions' };
const TWO_EGGS = { quantity: 2, unit: 'portions' };
const EGG = { name: 'Egg', measure: 'portion', calories: 80 };
const CHANGED_EGG = { calories: 100 };
const REFUSED_CALORIES = 6666;
const TOTAL_CALORIES = 160;
const WAITING_COUNT = { first: 1, both: 2 };
const UNKNOWN_CALORIES = { perMeasure: null, measure: null };

let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let pool: Pool | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { readJson, getJson, postJson, patchJson, deleteJson } = httpClient;
const { registerAndSignIn } = createAuthClient(httpClient);

const requirePool = (): Pool => {
  if (!pool) {
    throw new Error('postgres pool is not initialized');
  }

  return pool;
};

const createAccount = async (): Promise<string> =>
  registerAndSignIn(buildTestUser(`recipe-calories-${randomUUID()}`));

const readBody = async <Body>(response: Response, status: number): Promise<Body> => {
  expect(response.status).toBe(status);

  return readJson<Body>(response);
};

const createDish = async (cookie: string, change: object = {}): Promise<DishBody> =>
  readBody(await postJson(DISHES_PATH, { ...EGG, ...change }, cookie), HTTP_STATUS_CODE.Created);

const readDish = async (cookie: string, id: string): Promise<DishBody> =>
  readBody(await getJson(`${DISHES_PATH}/${id}`, cookie), HTTP_STATUS_CODE.Ok);

const changeDish = async (cookie: string, id: string, change: object): Promise<DishBody> =>
  readBody(await patchJson(`${DISHES_PATH}/${id}`, change, cookie), HTTP_STATUS_CODE.Ok);

const deleteDish = async (cookie: string, id: string): Promise<void> => {
  const { status } = await deleteJson(`${DISHES_PATH}/${id}`, undefined, cookie);
  expect(status).toBe(HTTP_STATUS_CODE.NoContent);
};

const createRecipe = async (cookie: string, change: object): Promise<RecipeBody> =>
  readBody(
    await postJson(
      RECIPES_PATH,
      { name: 'Omelette', stepList: ['Fry'], yield: TWO_PORTIONS, ...change },
      cookie,
    ),
    HTTP_STATUS_CODE.Created,
  );

const readRecipe = async (cookie: string, id: string): Promise<RecipeBody> =>
  readBody(await getJson(`${RECIPES_PATH}/${id}`, cookie), HTTP_STATUS_CODE.Ok);

const changeRecipe = async (cookie: string, id: string, change: object): Promise<RecipeBody> =>
  readBody(await patchJson(`${RECIPES_PATH}/${id}`, change, cookie), HTTP_STATUS_CODE.Ok);

const readList = async <Item>(cookie: string, path: string): Promise<Item[]> => {
  const { data } = await readBody<ListBody<Item>>(await getJson(path, cookie), HTTP_STATUS_CODE.Ok);

  return data;
};

const prepareRecipe = async (): Promise<PreparedRecipe> => {
  const cookie = await createAccount();
  const egg = await createDish(cookie);
  const recipe = await createRecipe(cookie, { ingredientList: [{ dishId: egg.id, ...TWO_EGGS }] });
  expect(recipe.calories).toEqual({
    wholeRecipe: 160,
    perMeasure: 80,
    measure: 'portion',
    problemList: [],
  });

  return { cookie, egg, recipe };
};

const getDishId = ({ dishId }: RecipeBody): string => {
  if (dishId === null) {
    throw new Error('the recipe has no dish');
  }

  return dishId;
};

const getFirstIngredient = ({ ingredientList }: RecipeBody): IngredientBody => {
  const [ingredient] = ingredientList;

  if (!ingredient) {
    throw new Error('the recipe has no ingredient');
  }

  return ingredient;
};

const expectRefusal = async (response: Response, status: number, code: string): Promise<string> => {
  const text = await response.text();
  expect(response.status).toBe(status);
  expect(JSON.parse(text)).toMatchObject({ code });

  return text;
};

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrations(databaseUrl);
  pool = new Pool({ connectionString: databaseUrl });
  await pool.query(
    `ALTER TABLE recipes ADD CONSTRAINT test_refusal CHECK (calories <> ${REFUSED_CALORIES})`,
  );
  ({ app, baseUrl } = await bootIntegrationApp());
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app, container, poolList: [pool] });
});

describe('recipe calories: calculate', () => {
  it('takes the name of a dish and rounds every value from its own exact one', async () => {
    const cookie = await createAccount();
    const egg = await createDish(cookie, { calories: 125 });
    const beetroot = await createDish(cookie, {
      name: 'Beetroot',
      measure: 'hundredGrams',
      calories: 85,
    });
    const recipe = await createRecipe(cookie, {
      ingredientList: [
        { dishId: egg.id, name: 'Ignored', quantity: 0.5, unit: 'portions' },
        { dishId: beetroot.id, quantity: 150, unit: 'grams' },
        { dishId: egg.id },
        { name: 'Salt' },
      ],
      yield: { quantity: 400, unit: 'grams' },
    });

    expect(recipe.ingredientList).toMatchObject([
      { name: 'Egg', dishId: egg.id, measure: 'portion', caloriesPerMeasure: 125, calories: 63 },
      { name: 'Beetroot', measure: 'hundredGrams', caloriesPerMeasure: 85, calories: 128 },
      { name: 'Egg', dishId: egg.id, calories: null },
      { name: 'Salt', dishId: null, calories: null },
    ]);
    expect(recipe.calories).toEqual({
      wholeRecipe: 190,
      perMeasure: 48,
      measure: 'hundredGrams',
      problemList: [],
    });
    expect(await readRecipe(cookie, recipe.id)).toEqual(recipe);
    expect(await readList(cookie, RECIPES_PATH)).toEqual([
      { id: recipe.id, name: 'Omelette', calories: 48, measure: 'hundredGrams' },
    ]);
  });

  it.each([
    ['noYield', { yield: null }, TOTAL_CALORIES],
    ['ingredientWithoutCalories', { ingredientList: [{ name: 'Milk', ...TWO_EGGS }] }, null],
    ['noCountedIngredient', { ingredientList: [{ name: 'Salt' }] }, null],
    ['tooManyCalories', { yield: { quantity: 0.01, unit: 'portions' } }, TOTAL_CALORIES],
  ])('says %s when the calories are not known', async (problem, change, wholeRecipe) => {
    const { cookie, recipe } = await prepareRecipe();
    const changed = await changeRecipe(cookie, recipe.id, change);

    expect(changed.calories).toMatchObject({ ...UNKNOWN_CALORIES, wholeRecipe });
    expect(changed.calories.problemList).toContain(problem);
    expect(await readList(cookie, RECIPES_PATH)).toEqual([
      { id: recipe.id, name: 'Omelette', calories: null, measure: null },
    ]);
  });
});

describe('recipe calories: refuse an ingredient', () => {
  it('refuses a unit that does not fit the dish', async () => {
    const { cookie, egg, recipe } = await prepareRecipe();
    const body = { ingredientList: [{ dishId: egg.id, quantity: 100, unit: 'grams' }] };

    const text = await expectRefusal(
      await patchJson(`${RECIPES_PATH}/${recipe.id}`, body, cookie),
      HTTP_STATUS_CODE.BadRequest,
      ErrorCode.ValidationError,
    );
    expect(text).toContain('ingredientList.0.unit');
    expect(await readRecipe(cookie, recipe.id)).toEqual(recipe);
  });

  it('refuses the dish of a recipe and an id that is sent twice', async () => {
    const { cookie, recipe } = await prepareRecipe();
    const { id } = getFirstIngredient(recipe);
    const wrongList = [
      [{ dishId: recipe.dishId, ...TWO_EGGS }],
      [
        { id, name: 'Egg' },
        { id, name: 'Egg' },
      ],
    ];

    await Promise.all(
      wrongList.map(async (ingredientList) =>
        expectRefusal(
          await patchJson(`${RECIPES_PATH}/${recipe.id}`, { ingredientList }, cookie),
          HTTP_STATUS_CODE.BadRequest,
          ErrorCode.ValidationError,
        ),
      ),
    );
    expect(await readRecipe(cookie, recipe.id)).toEqual(recipe);
  });

  it('answers 404 for an unknown dish and for one of another person, with their places', async () => {
    const { cookie, egg } = await prepareRecipe();
    const foreignDish = await createDish(await createAccount());
    const body = {
      name: 'Pancakes',
      ingredientList: [{ dishId: egg.id }, { dishId: foreignDish.id }, { dishId: 'unknown-id' }],
      stepList: [],
    };

    const text = await expectRefusal(
      await postJson(RECIPES_PATH, body, cookie),
      HTTP_STATUS_CODE.NotFound,
      ErrorCode.NotFound,
    );
    expect(text).toContain('ingredientList.1.dishId');
    expect(text).toContain('ingredientList.2.dishId');
    expect(text).not.toContain('ingredientList.0');
    expect(await readList(cookie, RECIPES_PATH)).toHaveLength(1);
  });
});

describe('recipe calories: the dish of a recipe', () => {
  it('appears when a stored recipe gets its yield', async () => {
    const cookie = await createAccount();
    const egg = await createDish(cookie);
    const recipe = await createRecipe(cookie, {
      ingredientList: [{ dishId: egg.id, ...TWO_EGGS }],
      yield: null,
    });
    expect(recipe.dishId).toBeNull();
    expect(await readList(cookie, DISHES_PATH)).toEqual([{ ...egg, isIngredient: true }]);

    const { dishId } = await changeRecipe(cookie, recipe.id, { yield: TWO_PORTIONS });

    expect(await readList(cookie, DISHES_PATH)).toMatchObject([
      { id: egg.id },
      { id: dishId, name: 'Omelette', measure: 'portion', calories: 80, recipeId: recipe.id },
    ]);
  });

  it('appears with the first known calories and follows the recipe', async () => {
    const { cookie, egg, recipe } = await prepareRecipe();
    const dishId = getDishId(recipe);

    expect(await readDish(cookie, dishId)).toMatchObject({
      name: 'Omelette',
      measure: 'portion',
      calories: 80,
      recipeId: recipe.id,
      areCaloriesFromRecipe: true,
    });
    expect(egg).toMatchObject({ recipeId: null, areCaloriesFromRecipe: false });

    const changed = await changeRecipe(cookie, recipe.id, {
      name: 'Big omelette',
      yield: { quantity: 200, unit: 'grams' },
    });
    expect(changed.dishId).toBe(dishId);
    expect(await readList(cookie, DISHES_PATH)).toMatchObject([
      { id: dishId, name: 'Big omelette', measure: 'hundredGrams', calories: 80 },
      { id: egg.id },
    ]);
  });

  it('keeps its last calories, and lets them change, while those of the recipe are unknown', async () => {
    const { cookie, recipe } = await prepareRecipe();
    const dishId = getDishId(recipe);

    await changeRecipe(cookie, recipe.id, { yield: null, name: 'Scrambled eggs' });
    expect(await readDish(cookie, dishId)).toMatchObject({
      name: 'Scrambled eggs',
      calories: 80,
      recipeId: recipe.id,
      areCaloriesFromRecipe: false,
    });
    await changeDish(cookie, dishId, { calories: 300, measure: 'hundredGrams' });

    await changeRecipe(cookie, recipe.id, { yield: TWO_PORTIONS });
    expect(await readDish(cookie, dishId)).toMatchObject({ calories: 80, measure: 'portion' });
  });

  it('shares its name with the recipe and refuses other calories or a deletion', async () => {
    const { cookie, recipe } = await prepareRecipe();
    const path = `${DISHES_PATH}/${getDishId(recipe)}`;

    await changeDish(cookie, getDishId(recipe), { name: 'Breakfast', calories: 80 });
    expect(await readRecipe(cookie, recipe.id)).toMatchObject({ name: 'Breakfast' });

    const before = await getJson(path, cookie);
    const responseList = [
      await patchJson(path, { calories: 81 }, cookie),
      await patchJson(path, { measure: 'hundredGrams' }, cookie),
      await deleteJson(path, undefined, cookie),
    ];
    await Promise.all(
      responseList.map(async (response) =>
        expectRefusal(response, HTTP_STATUS_CODE.Conflict, ErrorCode.Conflict),
      ),
    );
    expect(await readJson(await getJson(path, cookie))).toEqual(await readJson(before));
  });

  it('stays in the list as an ordinary dish when the recipe is deleted', async () => {
    const { cookie, recipe } = await prepareRecipe();
    const dishId = getDishId(recipe);
    await deleteJson(`${RECIPES_PATH}/${recipe.id}`, undefined, cookie);

    expect(await readDish(cookie, dishId)).toMatchObject({
      calories: 80,
      recipeId: null,
      areCaloriesFromRecipe: false,
    });
    await changeDish(cookie, dishId, { calories: 81 });
    await deleteDish(cookie, dishId);
  });
});

describe('recipe calories: a dish that is an ingredient', () => {
  it('changes every recipe with it and their dishes', async () => {
    const { cookie, egg, recipe } = await prepareRecipe();
    const second = await createRecipe(cookie, {
      name: 'Boiled egg',
      ingredientList: [{ dishId: egg.id, quantity: 1, unit: 'portions' }],
      yield: { quantity: 1, unit: 'portions' },
    });

    await changeDish(cookie, egg.id, { ...CHANGED_EGG, name: 'Big egg' });

    const changed = await readRecipe(cookie, recipe.id);
    expect(changed.ingredientList).toMatchObject([{ name: 'Big egg', calories: 200 }]);
    expect(changed.calories).toMatchObject({ wholeRecipe: 200, perMeasure: 100 });
    expect(await readDish(cookie, getDishId(recipe))).toMatchObject({ calories: 100 });
    expect(await readDish(cookie, getDishId(second))).toMatchObject({ calories: 100 });
  });

  it('changes no entry of the diary', async () => {
    const { cookie, egg, recipe } = await prepareRecipe();
    const entry = await readBody<EntryBody>(
      await postJson(DIARY_PATH, { date: ENTRY_DATE, dishId: recipe.dishId, quantity: 1 }, cookie),
      HTTP_STATUS_CODE.Created,
    );
    expect(entry).toMatchObject({ name: 'Omelette', calories: 80 });

    await changeDish(cookie, egg.id, CHANGED_EGG);

    const { entryList } = await readBody<{ entryList: EntryBody[] }>(
      await getJson(`${DAYS_PATH}/${ENTRY_DATE}`, cookie),
      HTTP_STATUS_CODE.Ok,
    );
    expect(entryList).toEqual([entry]);
  });

  it('is stored with the new calories of its recipes or not at all', async () => {
    const { cookie, egg, recipe } = await prepareRecipe();
    const response = await patchJson(
      `${DISHES_PATH}/${egg.id}`,
      { calories: REFUSED_CALORIES },
      cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.InternalServerError);
    expect(await readDish(cookie, egg.id)).toEqual({ ...egg, isIngredient: true });
    expect(await readRecipe(cookie, recipe.id)).toEqual(recipe);
  });

  it.each<[text: string, leave: (cookie: string, id: string) => Promise<unknown>]>([
    ['deleted', deleteDish],
    [
      'changed to another measure',
      async (cookie, id) =>
        changeDish(cookie, id, { name: 'Egg mass', measure: 'hundredGrams', calories: 150 }),
    ],
  ])('leaves its last values in the recipe when it is %s', async (_text, leave) => {
    const { cookie, egg, recipe } = await prepareRecipe();
    await leave(cookie, egg.id);

    const kept = await readRecipe(cookie, recipe.id);
    const ingredient = getFirstIngredient(kept);
    expect(ingredient).toEqual({ ...getFirstIngredient(recipe), dishId: null });
    expect(kept.calories).toEqual(recipe.calories);

    const { id } = ingredient;
    const saved = await changeRecipe(cookie, recipe.id, {
      ingredientList: [{ name: 'Salt' }, { id, name: 'Egg', quantity: 3, unit: 'portions' }],
    });
    expect(saved.ingredientList).toMatchObject([
      { name: 'Salt' },
      { id, name: 'Egg', measure: 'portion', caloriesPerMeasure: 80, calories: 240 },
    ]);
    expect(saved.calories).toMatchObject({ wholeRecipe: 240, perMeasure: 120 });
  });

  it('takes the new measure of its dish when it is sent without an amount', async () => {
    const { cookie, egg, recipe } = await prepareRecipe();
    await changeDish(cookie, egg.id, { measure: 'hundredGrams', calories: 150 });

    const changed = await changeRecipe(cookie, recipe.id, { ingredientList: [{ dishId: egg.id }] });

    expect(changed.ingredientList).toMatchObject([
      { dishId: egg.id, quantity: null, measure: 'hundredGrams', calories: null },
    ]);
  });

  it('is a plain ingredient when it is sent without the dish that still exists', async () => {
    const { cookie, recipe } = await prepareRecipe();
    const { id } = getFirstIngredient(recipe);

    const changed = await changeRecipe(cookie, recipe.id, {
      ingredientList: [{ id, name: 'Egg', ...TWO_EGGS }],
    });

    expect(changed.ingredientList).toMatchObject([
      { id, name: 'Egg', dishId: null, measure: null, calories: null },
    ]);
  });

  it('refuses another unit for the kept values and forgets them with a new name', async () => {
    const { cookie, egg, recipe } = await prepareRecipe();
    await deleteDish(cookie, egg.id);
    const { id } = getFirstIngredient(recipe);

    await expectRefusal(
      await patchJson(
        `${RECIPES_PATH}/${recipe.id}`,
        { ingredientList: [{ id, name: 'Egg', quantity: 100, unit: 'grams' }] },
        cookie,
      ),
      HTTP_STATUS_CODE.BadRequest,
      ErrorCode.ValidationError,
    );

    const renamed = await changeRecipe(cookie, recipe.id, {
      ingredientList: [{ id, name: 'Duck egg', quantity: 100, unit: 'grams' }],
    });
    expect(renamed.ingredientList).toMatchObject([
      { id, name: 'Duck egg', measure: null, caloriesPerMeasure: null, calories: null },
    ]);
  });
});

const sendDishChange = async ({ cookie, egg }: PreparedRecipe): Promise<Response> =>
  patchJson(`${DISHES_PATH}/${egg.id}`, CHANGED_EGG, cookie);

const sendNewRecipe = async ({ cookie, egg }: PreparedRecipe): Promise<Response> =>
  postJson(
    RECIPES_PATH,
    {
      name: 'Fried eggs',
      ingredientList: [{ dishId: egg.id, ...TWO_EGGS }],
      stepList: [],
      yield: TWO_PORTIONS,
    },
    cookie,
  );

const sendInOrder = async (
  prepared: PreparedRecipe,
  [sendFirst, sendSecond]: [typeof sendDishChange, typeof sendDishChange],
): Promise<Response[]> => {
  const { id } = await readBody<{ id: string }>(
    await getJson('/api/v1/users/me', prepared.cookie),
    HTTP_STATUS_CODE.Ok,
  );
  const held = await holdPerson(requirePool(), id);
  const first = sendFirst(prepared);
  await waitForBlockedConnections(requirePool(), WAITING_COUNT.first);
  const second = sendSecond(prepared);
  await waitForBlockedConnections(requirePool(), WAITING_COUNT.both);
  await held.commit();

  return Promise.all([first, second]);
};

describe('recipe calories: two requests at once', () => {
  it.each<[text: string, order: [typeof sendDishChange, typeof sendDishChange]]>([
    ['the dish first', [sendDishChange, sendNewRecipe]],
    ['the recipe first', [sendNewRecipe, sendDishChange]],
  ])('leaves the recipe with the new calories: %s', async (_text, order) => {
    const prepared = await prepareRecipe();
    const responseList = await sendInOrder(prepared, order);

    expect(responseList.every(({ ok }) => ok)).toBe(true);
    expect(await readList(prepared.cookie, RECIPES_PATH)).toMatchObject([
      { name: 'Fried eggs', calories: 100 },
      { name: 'Omelette', calories: 100 },
    ]);
  });
});
