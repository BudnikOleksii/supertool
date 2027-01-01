import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  DIARY_MAX_GRAMS,
  DIARY_MAX_PORTIONS,
  DIARY_MIN_GRAMS,
  DIARY_MIN_PORTIONS,
} from '@supertool/config/src/api-limits/food-diary';
import {
  RECIPE_QUANTITY_UNIT,
  RECIPE_MAX_INGREDIENTS,
  RECIPE_MAX_STEPS,
  RECIPE_SEARCH_MAX_LENGTH,
  RECIPE_STEP_MAX_LENGTH,
  RECIPE_YIELD_MAX_GRAMS,
  RECIPE_YIELD_MIN_GRAMS,
} from '@supertool/config/src/api-limits/recipe';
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

interface IngredientBody {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
}

interface RecipeBody {
  id: string;
  name: string;
  ingredientList: IngredientBody[];
  stepList: string[];
  createdAt: string;
  updatedAt: string;
}

interface ListBody {
  data: { id: string; name: string }[];
  meta: { page: number; limit: number; total: number };
}

interface ErrorBody {
  code: string;
  details?: { messages?: string[] };
}

type WrongValue = [field: string, value: unknown];

const RECIPES_PATH = '/api/v1/recipes';
const VALID_RECIPE = {
  name: 'Borscht',
  ingredientList: [
    { name: 'Beetroot', quantity: 300, unit: RECIPE_QUANTITY_UNIT.grams },
    { name: 'Egg', quantity: 0.5, unit: RECIPE_QUANTITY_UNIT.portions },
    { name: 'Salt' },
  ],
  stepList: ['Chop the beetroot', 'Boil it\nfor an hour', 'Add salt'],
};
const PLAIN_INGREDIENT = {
  id: expect.any(String),
  dishId: null,
  measure: null,
  caloriesPerMeasure: null,
  calories: null,
};
const UNKNOWN_ID = 'unknown-id';
const REFUSED_INGREDIENT_NAME = 'Refused by the database';
const WRONG_NAME_LIST = ['', '   ', 'a'.repeat(NAME_MAX_LENGTH + 1), 'a\u0000b', ['Salt'], null];
const WRONG_STEP_LIST = ['', '   ', 'a'.repeat(RECIPE_STEP_MAX_LENGTH + 1), 'a\u0000b', 1, null];
const WRONG_QUANTITY_LIST = [
  { name: 'Flour', quantity: DIARY_MIN_GRAMS - 1, unit: RECIPE_QUANTITY_UNIT.grams },
  { name: 'Flour', quantity: DIARY_MAX_GRAMS + 1, unit: RECIPE_QUANTITY_UNIT.grams },
  { name: 'Flour', quantity: 1.5, unit: RECIPE_QUANTITY_UNIT.grams },
  { name: 'Flour', quantity: 0, unit: RECIPE_QUANTITY_UNIT.portions },
  { name: 'Flour', quantity: -1, unit: RECIPE_QUANTITY_UNIT.portions },
  {
    name: 'Flour',
    quantity: DIARY_MAX_PORTIONS + DIARY_MIN_PORTIONS,
    unit: RECIPE_QUANTITY_UNIT.portions,
  },
  { name: 'Flour', quantity: 0.125, unit: RECIPE_QUANTITY_UNIT.portions },
  { name: 'Flour', quantity: '300', unit: RECIPE_QUANTITY_UNIT.grams },
  { name: 'Flour', quantity: null, unit: null },
  { name: 'Flour', quantity: 300 },
  { name: 'Flour', unit: RECIPE_QUANTITY_UNIT.grams },
  { name: 'Flour', quantity: 300, unit: 'spoons' },
];
const WRONG_YIELD_LIST: unknown[] = [
  'two portions',
  {},
  { quantity: 2 },
  { unit: RECIPE_QUANTITY_UNIT.portions },
  { quantity: '2', unit: RECIPE_QUANTITY_UNIT.portions },
  { quantity: 2, unit: 'spoons' },
  { quantity: 0, unit: RECIPE_QUANTITY_UNIT.portions },
  { quantity: 0.125, unit: RECIPE_QUANTITY_UNIT.portions },
  { quantity: DIARY_MAX_PORTIONS + DIARY_MIN_PORTIONS, unit: RECIPE_QUANTITY_UNIT.portions },
  { quantity: RECIPE_YIELD_MIN_GRAMS - 1, unit: RECIPE_QUANTITY_UNIT.grams },
  { quantity: 1.5, unit: RECIPE_QUANTITY_UNIT.grams },
  { quantity: RECIPE_YIELD_MAX_GRAMS + 1, unit: RECIPE_QUANTITY_UNIT.grams },
];
const WRONG_INGREDIENT_LIST: unknown[] = [
  null,
  'Salt',
  [{ name: 'Salt' }],
  {},
  ...WRONG_NAME_LIST.map((name) => ({ name })),
  ...WRONG_QUANTITY_LIST,
];
const WRONG_VALUE_LIST: WrongValue[] = [
  ...WRONG_NAME_LIST.map((name): WrongValue => ['name', name]),
  ['ingredientList', null],
  ['ingredientList', { 0: { name: 'Salt' } }],
  ['ingredientList', Array.from({ length: RECIPE_MAX_INGREDIENTS + 1 }, () => ({ name: 'Salt' }))],
  ...WRONG_INGREDIENT_LIST.map((ingredient): WrongValue => [
    'ingredientList',
    [{ name: 'Water' }, ingredient],
  ]),
  ...WRONG_YIELD_LIST.map((recipeYield): WrongValue => ['yield', recipeYield]),
  ['stepList', null],
  ['stepList', 'Boil'],
  ['stepList', Array(RECIPE_MAX_STEPS + 1).fill('Boil')],
  ...WRONG_STEP_LIST.map((step): WrongValue => ['stepList', ['Boil', step]]),
];
const MISSING_FIELD_LIST = ['name', 'ingredientList', 'stepList'];
const EMPTY_CONTENT = { ingredientList: [], stepList: [] };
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
  registerAndSignIn(buildTestUser(`recipes-${randomUUID()}`));

const createRecipe = async (
  cookie: string,
  change: Record<string, unknown> = {},
): Promise<RecipeBody> => {
  const response = await postJson(RECIPES_PATH, { ...VALID_RECIPE, ...change }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);

  return readJson<RecipeBody>(response);
};

const readRecipe = async (cookie: string, id: string): Promise<RecipeBody> => {
  const response = await getJson(`${RECIPES_PATH}/${id}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<RecipeBody>(response);
};

const readList = async (cookie: string, query: Record<string, string> = {}): Promise<ListBody> => {
  const response = await getJson(`${RECIPES_PATH}?${new URLSearchParams(query)}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<ListBody>(response);
};

const readRecipeList = async (cookie: string): Promise<ListBody['data']> => {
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
  expect(details?.messages?.every((message) => message.includes(field))).toBe(true);
};

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrations(databaseUrl);
  pool = new Pool({ connectionString: databaseUrl });
  await pool.query(
    `ALTER TABLE recipe_ingredients ADD CONSTRAINT test_refusal CHECK (name <> '${REFUSED_INGREDIENT_NAME}')`,
  );
  ({ app, baseUrl } = await bootIntegrationApp());
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app, container, poolList: [pool] });
});

describe('recipes: store and read', () => {
  it('stores a recipe and keeps the order of its ingredients and steps', async () => {
    const cookie = await createAccount();
    const created = await createRecipe(cookie, {
      name: '  Борщ  ',
      ingredientList: [{ name: ' Сіль ' }, ...VALID_RECIPE.ingredientList],
      stepList: [' Посолити ', ...VALID_RECIPE.stepList],
    });

    expect(created).toEqual({
      id: expect.any(String),
      name: 'Борщ',
      ingredientList: [
        { ...PLAIN_INGREDIENT, name: 'Сіль', quantity: null, unit: null },
        { ...PLAIN_INGREDIENT, name: 'Beetroot', quantity: 300, unit: 'grams' },
        { ...PLAIN_INGREDIENT, name: 'Egg', quantity: 0.5, unit: 'portions' },
        { ...PLAIN_INGREDIENT, name: 'Salt', quantity: null, unit: null },
      ],
      stepList: ['Посолити', ...VALID_RECIPE.stepList],
      yield: null,
      calories: {
        wholeRecipe: null,
        perMeasure: null,
        measure: null,
        problemList: ['noYield', 'noCountedIngredient', 'ingredientWithoutCalories'],
      },
      dishId: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(await readRecipe(cookie, created.id)).toEqual(created);
  });

  it('accepts the longest texts, the longest lists and the bounds of the quantities', async () => {
    const cookie = await createAccount();
    const name = 'ї'.repeat(NAME_MAX_LENGTH);
    const quantityList = [
      { quantity: DIARY_MIN_GRAMS, unit: RECIPE_QUANTITY_UNIT.grams },
      { quantity: DIARY_MAX_GRAMS, unit: RECIPE_QUANTITY_UNIT.grams },
      { quantity: DIARY_MIN_PORTIONS, unit: RECIPE_QUANTITY_UNIT.portions },
      { quantity: DIARY_MAX_PORTIONS, unit: RECIPE_QUANTITY_UNIT.portions },
    ];
    const ingredientList = Array.from({ length: RECIPE_MAX_INGREDIENTS }, (_item, index) => ({
      name,
      ...quantityList[index % quantityList.length],
    }));
    const stepList = Array<string>(RECIPE_MAX_STEPS).fill('ї'.repeat(RECIPE_STEP_MAX_LENGTH));

    expect(await createRecipe(cookie, { name, ingredientList, stepList })).toMatchObject({
      name,
      ingredientList,
      stepList,
    });
  });

  it.each([
    { quantity: 0.01, unit: 'portions' },
    { quantity: 100, unit: 'portions' },
    { quantity: 1, unit: 'grams' },
    { quantity: 100_000, unit: 'grams' },
  ])('stores the yield $quantity $unit at the edge of its bounds', async (recipeYield) => {
    const recipe = await createRecipe(await createAccount(), { yield: recipeYield });

    expect(recipe).toMatchObject({ yield: recipeYield });
  });

  it('stores a recipe with only ingredients or only steps', async () => {
    const cookie = await createAccount();

    expect(await createRecipe(cookie, { stepList: [] })).toMatchObject({ stepList: [] });
    expect(await createRecipe(cookie, { ingredientList: [] })).toMatchObject({
      ingredientList: [],
      stepList: VALID_RECIPE.stepList,
    });
  });

  it('refuses a wrong or missing value, names the field and stores nothing', async () => {
    const cookie = await createAccount();
    const caseList = [
      ...WRONG_VALUE_LIST,
      ...MISSING_FIELD_LIST.map((field): WrongValue => [field, undefined]),
    ];

    await Promise.all(
      caseList.map(async ([field, value]) =>
        expectFieldRefusal(
          await postJson(RECIPES_PATH, { ...VALID_RECIPE, [field]: value }, cookie),
          field,
        ),
      ),
    );

    expect(await readRecipeList(cookie)).toEqual([]);
  });

  it('refuses a recipe without ingredients and steps', async () => {
    const cookie = await createAccount();

    await expectFieldRefusal(
      await postJson(RECIPES_PATH, { ...VALID_RECIPE, ...EMPTY_CONTENT }, cookie),
      'ingredientList',
    );
    expect(await readRecipeList(cookie)).toEqual([]);
  });

  it('stores nothing when the ingredients cannot be written', async () => {
    const cookie = await createAccount();
    const response = await postJson(
      RECIPES_PATH,
      { ...VALID_RECIPE, ingredientList: [{ name: REFUSED_INGREDIENT_NAME }] },
      cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.InternalServerError);
    expect(await readRecipeList(cookie)).toEqual([]);
  });
});

describe('recipes: the list', () => {
  it('answers with the id and the name of each recipe', async () => {
    const cookie = await createAccount();
    const { id, name } = await createRecipe(cookie);

    expect(await readRecipeList(cookie)).toEqual([{ id, name, calories: null, measure: null }]);
  });

  it('sorts by the alphabet without a difference between capital and small letters', async () => {
    const cookie = await createAccount();
    await Promise.all(
      NAME_LIST_IN_ORDER.toReversed().map(async (name) => createRecipe(cookie, { name })),
    );

    const { data } = await readList(cookie);

    expect(data.map(({ name }) => name)).toEqual(NAME_LIST_IN_ORDER);
  });

  it('gives recipes with the same name a fixed order over the pages', async () => {
    const cookie = await createAccount();
    const other = await createRecipe(cookie, { name: 'Soup' });
    const sameNameList = [
      await createRecipe(cookie, { name: 'SALAD' }),
      await createRecipe(cookie, { name: 'salad' }),
      await createRecipe(cookie, { name: 'Salad' }),
    ];
    await patchJson(`${RECIPES_PATH}/${sameNameList[0]?.id}`, {}, cookie);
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

  it('keeps the recipes whose name contains the search text', async () => {
    const cookie = await createAccount();
    const nameList = ['Їжачок', 'Морозиво 5%', 'Морозиво 50', 'a_b', 'acb'];
    await Promise.all(nameList.map(async (name) => createRecipe(cookie, { name })));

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
      ['a'.repeat(RECIPE_SEARCH_MAX_LENGTH + 1), 'a\u0000b'].map(async (search) => {
        const query = new URLSearchParams({ search });
        await expectFieldRefusal(await getJson(`${RECIPES_PATH}?${query}`, cookie), 'search');
      }),
    );
  });
});

describe('recipes: change', () => {
  it.each<[field: string, change: Record<string, unknown>]>([
    ['the name', { name: 'Green borscht' }],
    ['the steps', { stepList: ['Only one step'] }],
    ['nothing', {}],
  ])('changes %s and keeps the other values', async (_field, change) => {
    const cookie = await createAccount();
    const { updatedAt, ...created } = await createRecipe(cookie);
    const response = await patchJson(`${RECIPES_PATH}/${created.id}`, change, cookie);
    const changed = await readJson<RecipeBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(changed).toEqual({ ...created, ...change, updatedAt: expect.any(String) });
    expect(changed.updatedAt).not.toBe(updatedAt);
    expect(await readRecipe(cookie, created.id)).toEqual(changed);
  });

  it('replaces the whole list of ingredients', async () => {
    const cookie = await createAccount();
    const created = await createRecipe(cookie);
    const ingredientList = [{ name: 'Salt' }, { name: 'Salt', quantity: 5, unit: 'grams' }];
    const response = await patchJson(`${RECIPES_PATH}/${created.id}`, { ingredientList }, cookie);
    const changed = await readJson<RecipeBody>(response);

    expect(changed).toEqual({
      ...created,
      ingredientList: [
        { ...PLAIN_INGREDIENT, name: 'Salt', quantity: null, unit: null },
        { ...PLAIN_INGREDIENT, name: 'Salt', quantity: 5, unit: 'grams' },
      ],
      updatedAt: expect.any(String),
    });
    expect(await readRecipe(cookie, created.id)).toEqual(changed);
  });

  it('refuses a change with a wrong value, names the field and changes nothing', async () => {
    const cookie = await createAccount();
    const created = await createRecipe(cookie);

    await Promise.all(
      WRONG_VALUE_LIST.map(async ([field, value]) =>
        expectFieldRefusal(
          await patchJson(`${RECIPES_PATH}/${created.id}`, { [field]: value }, cookie),
          field,
        ),
      ),
    );

    expect(await readRecipe(cookie, created.id)).toEqual(created);
  });

  it.each<[text: string, content: object, change: object]>([
    ['both lists', {}, EMPTY_CONTENT],
    ['the only steps', { ingredientList: [] }, { stepList: [] }],
    ['the only ingredients', { stepList: [] }, { ingredientList: [] }],
  ])('refuses a change that removes %s', async (_text, content, change) => {
    const cookie = await createAccount();
    const created = await createRecipe(cookie, { ...content });

    await expectFieldRefusal(
      await patchJson(`${RECIPES_PATH}/${created.id}`, change, cookie),
      'ingredientList',
    );
    expect(await readRecipe(cookie, created.id)).toEqual(created);
  });

  it('refuses one of two changes at once that together would empty the recipe', async () => {
    const cookie = await createAccount();
    const { id } = await createRecipe(cookie);
    const responseList = await Promise.all(
      [{ ingredientList: [] }, { stepList: [] }].map(async (change) =>
        patchJson(`${RECIPES_PATH}/${id}`, change, cookie),
      ),
    );

    expect(responseList.map(({ status }) => status).toSorted()).toEqual([
      HTTP_STATUS_CODE.Ok,
      HTTP_STATUS_CODE.BadRequest,
    ]);
    const { ingredientList, stepList } = await readRecipe(cookie, id);
    expect(ingredientList.length + stepList.length).toBeGreaterThan(0);
  });

  it('keeps the old recipe complete when the new ingredients cannot be written', async () => {
    const cookie = await createAccount();
    const created = await createRecipe(cookie);
    const response = await patchJson(
      `${RECIPES_PATH}/${created.id}`,
      {
        name: 'Green borscht',
        ingredientList: [{ name: 'Sorrel' }, { name: REFUSED_INGREDIENT_NAME }],
        stepList: ['Boil the sorrel'],
      },
      cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.InternalServerError);
    expect(await readRecipe(cookie, created.id)).toEqual(created);
  });
});

describe('recipes: delete', () => {
  it('deletes only the named recipe, with its ingredients', async () => {
    const cookie = await createAccount();
    const deleted = await createRecipe(cookie);
    const kept = await createRecipe(cookie);
    const response = await deleteJson(`${RECIPES_PATH}/${deleted.id}`, undefined, cookie);
    const { rows } = await requirePool().query(
      'SELECT id FROM recipe_ingredients WHERE recipe_id = $1',
      [deleted.id],
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
    expect(rows).toEqual([]);
    expect(await readRecipeList(cookie)).toMatchObject([{ id: kept.id }]);
    expect(await readRecipe(cookie, kept.id)).toEqual(kept);
    await expectRefusal(
      await getJson(`${RECIPES_PATH}/${deleted.id}`, cookie),
      HTTP_STATUS_CODE.NotFound,
      ErrorCode.NotFound,
    );
  });
});

describe('recipes: access', () => {
  it('answers 404 for an unknown recipe and for one of another person', async () => {
    const [ownerCookie, otherCookie] = [await createAccount(), await createAccount()];
    const recipe = await createRecipe(ownerCookie);

    const pathList = [recipe.id, UNKNOWN_ID].map((id) => `${RECIPES_PATH}/${id}`);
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

    expect(await readRecipeList(otherCookie)).toEqual([]);
    expect(await readRecipe(ownerCookie, recipe.id)).toEqual(recipe);
  });

  it('answers 401 without a session', async () => {
    const path = `${RECIPES_PATH}/${UNKNOWN_ID}`;
    const responseList = await Promise.all([
      getJson(RECIPES_PATH),
      postJson(RECIPES_PATH, VALID_RECIPE),
      getJson(path),
      patchJson(path, { name: 'Soup' }),
      deleteJson(path, undefined),
    ]);

    expect(responseList.map(({ status }) => status)).toEqual(
      responseList.map(() => HTTP_STATUS_CODE.Unauthorized),
    );
  });
});
