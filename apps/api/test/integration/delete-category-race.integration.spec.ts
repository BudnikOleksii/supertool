import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CATEGORY_DELETE_REFUSAL_REASON } from '@supertool/config/src/api-limits/category';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { HeldRow } from '../helpers/hold-rows.js';
import type { ImportAccount } from '../helpers/import-client.js';

import {
  holdCategory,
  holdImportedTransaction,
  holdRecurringTransaction,
} from '../helpers/hold-rows.js';
import { createHttpClient } from '../helpers/http-client.js';
import { buildImportRecord, createImportClient } from '../helpers/import-client.js';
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
const CATEGORIES_PATH = '/api/v1/transaction-categories';
const TRANSACTIONS_PATH = '/api/v1/transactions';
const FOOD = 'Food';
const PETS = 'Pets';
const GROCERIES = 'Groceries';
const LUNCH = 'Lunch';

interface PreparedAccount {
  account: ImportAccount;
  foodId: string;
  petsId: string;
}

interface StoredItems {
  categoryList: { name: string; parent: string | null }[];
  transactionCategoryList: string[];
  recurringCategoryList: string[];
}

type HoldItem = (prepared: PreparedAccount) => Promise<HeldRow>;

let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let pool: Pool | undefined = undefined;
let baseUrl = '';

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const httpClient = createHttpClient(() => baseUrl);
const { signInNewUser } = createImportClient({ getBaseUrl: () => baseUrl, getPool });

const holdTransactionInFood: HoldItem = async ({ account: { userId }, foodId }) =>
  holdImportedTransaction(getPool(), {
    userId,
    categoryId: foodId,
    record: buildImportRecord({ Category: FOOD }),
  });

const holdRuleInFood: HoldItem = async ({ account: { userId }, foodId }) =>
  holdRecurringTransaction(getPool(), { userId, categoryId: foodId });

const holdLunchInFood: HoldItem = async ({ account: { userId }, foodId }) =>
  holdCategory(getPool(), { userId, name: LUNCH, parentId: foodId });

const holdLunchInPets: HoldItem = async ({ account: { userId }, petsId }) =>
  holdCategory(getPool(), { userId, name: LUNCH, parentId: petsId });

const createCategory = async (
  { cookie }: ImportAccount,
  body: { name: string; parentId?: string },
): Promise<string> => {
  const response = await httpClient.postJson(CATEGORIES_PATH, { ...body, type: 'expense' }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);
  const { id } = await httpClient.readJson<{ id: string }>(response);

  return id;
};

const createTransactionInFood = async ({ account, foodId }: PreparedAccount): Promise<void> => {
  const response = await httpClient.postJson(
    TRANSACTIONS_PATH,
    { type: 'expense', amount: '2.00', currency: 'UAH', categoryId: foodId, date: '2025-03-02' },
    account.cookie,
  );
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);
};

const prepareAccount = async (suffix: string): Promise<PreparedAccount> => {
  const account = await signInNewUser(suffix);

  return {
    account,
    foodId: await createCategory(account, { name: FOOD }),
    petsId: await createCategory(account, { name: PETS }),
  };
};

const loadCategoryNameListOf = async (
  table: 'transactions' | 'recurring_transactions',
  userId: string,
): Promise<string[]> => {
  const { rows } = await getPool().query<{ name: string }>(
    `SELECT c.name FROM ${table} item
     JOIN transaction_categories c ON c.id = item.category_id
     WHERE item.user_id = $1 ORDER BY c.name`,
    [userId],
  );

  return rows.map(({ name }) => name);
};

const loadItems = async ({ account: { userId } }: PreparedAccount): Promise<StoredItems> => {
  const { rows } = await getPool().query<{ name: string; parent: string | null }>(
    `SELECT c.name, p.name AS parent FROM transaction_categories c
     LEFT JOIN transaction_categories p ON p.id = c.parent_id
     WHERE c.user_id = $1 ORDER BY c.name`,
    [userId],
  );

  return {
    categoryList: rows,
    transactionCategoryList: await loadCategoryNameListOf('transactions', userId),
    recurringCategoryList: await loadCategoryNameListOf('recurring_transactions', userId),
  };
};

const deleteFoodWhileAdding = async (
  prepared: PreparedAccount,
  { holdItem, body }: { holdItem: HoldItem; body: Record<string, unknown> },
): Promise<Response> => {
  const heldRow = await holdItem(prepared);
  const deleting = httpClient.deleteJson(
    `${CATEGORIES_PATH}/${prepared.foodId}`,
    body,
    prepared.account.cookie,
  );

  try {
    await waitForBlockedConnections(getPool(), 1);
  } finally {
    await heldRow.commit();
  }

  return deleting;
};

const expectRefused = async (response: Response): Promise<void> => {
  expect(response.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
  expect(await httpClient.readJson(response)).toMatchObject({
    code: ErrorCode.UnprocessableEntity,
  });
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

describe(
  'an item that gets into a category while its delete runs',
  { timeout: TEST_TIMEOUT_MS },
  () => {
    it.each([
      {
        kind: 'transaction',
        holdItem: holdTransactionInFood,
        expected: { transactionCategoryList: [FOOD], recurringCategoryList: [] },
      },
      {
        kind: 'recurring transaction',
        holdItem: holdRuleInFood,
        expected: { transactionCategoryList: [], recurringCategoryList: [FOOD] },
      },
    ])(
      'refuses a delete without a target for a new $kind',
      async ({ kind, holdItem, expected }) => {
        const prepared = await prepareAccount(`race-refused-${kind.replace(' ', '-')}`);

        const response = await deleteFoodWhileAdding(prepared, { holdItem, body: {} });

        await expectRefused(response);
        expect(await loadItems(prepared)).toEqual({
          ...expected,
          categoryList: [
            { name: FOOD, parent: null },
            { name: PETS, parent: null },
          ],
        });
      },
    );

    it('moves no subcategory when only the new transaction has no target', async () => {
      const prepared = await prepareAccount('race-one-target');
      await createCategory(prepared.account, { name: GROCERIES, parentId: prepared.foodId });

      const response = await deleteFoodWhileAdding(prepared, {
        holdItem: holdTransactionInFood,
        body: { reassignChildrenToParentId: prepared.petsId },
      });

      await expectRefused(response);
      expect(await loadItems(prepared)).toEqual({
        categoryList: [
          { name: FOOD, parent: null },
          { name: GROCERIES, parent: FOOD },
          { name: PETS, parent: null },
        ],
        transactionCategoryList: [FOOD],
        recurringCategoryList: [],
      });
    });

    it.each([
      {
        kind: 'transaction',
        holdItem: holdTransactionInFood,
        expected: { transactionCategoryList: [PETS, PETS], recurringCategoryList: [] },
      },
      {
        kind: 'recurring transaction',
        holdItem: holdRuleInFood,
        expected: { transactionCategoryList: [PETS], recurringCategoryList: [PETS] },
      },
    ])(
      'moves a new $kind to the target with the stored one',
      async ({ kind, holdItem, expected }) => {
        const prepared = await prepareAccount(`race-moved-${kind.replace(' ', '-')}`);
        await createTransactionInFood(prepared);

        const response = await deleteFoodWhileAdding(prepared, {
          holdItem,
          body: { reassignTransactionsToCategoryId: prepared.petsId },
        });

        expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
        expect(await loadItems(prepared)).toEqual({
          ...expected,
          categoryList: [{ name: PETS, parent: null }],
        });
      },
    );

    it('refuses a delete without a target for a new subcategory', async () => {
      const prepared = await prepareAccount('race-refused-subcategory');

      const response = await deleteFoodWhileAdding(prepared, {
        holdItem: holdLunchInFood,
        body: {},
      });

      await expectRefused(response);
      expect(await loadItems(prepared)).toEqual({
        categoryList: [
          { name: FOOD, parent: null },
          { name: LUNCH, parent: FOOD },
          { name: PETS, parent: null },
        ],
        transactionCategoryList: [],
        recurringCategoryList: [],
      });
    });

    it.each([{ parent: PETS }, { parent: null }])(
      'moves a new subcategory to the target (its new parent: $parent)',
      async ({ parent }) => {
        const prepared = await prepareAccount(`race-moved-to-${parent ?? 'top'}`.toLowerCase());

        const response = await deleteFoodWhileAdding(prepared, {
          holdItem: holdLunchInFood,
          body: { reassignChildrenToParentId: parent === null ? null : prepared.petsId },
        });

        expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
        expect(await loadItems(prepared)).toEqual({
          categoryList: [
            { name: LUNCH, parent },
            { name: PETS, parent: null },
          ],
          transactionCategoryList: [],
          recurringCategoryList: [],
        });
      },
    );

    it('moves nothing when the name of a subcategory is taken in the target meanwhile', async () => {
      const prepared = await prepareAccount('race-name-taken');
      await createCategory(prepared.account, { name: LUNCH, parentId: prepared.foodId });
      await createTransactionInFood(prepared);

      const response = await deleteFoodWhileAdding(prepared, {
        holdItem: holdLunchInPets,
        body: {
          reassignTransactionsToCategoryId: prepared.petsId,
          reassignChildrenToParentId: prepared.petsId,
        },
      });

      expect(response.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
      expect(await httpClient.readJson(response)).toMatchObject({
        code: ErrorCode.UnprocessableEntity,
        details: { reason: CATEGORY_DELETE_REFUSAL_REASON.subcategoryNameTaken },
      });
      const { categoryList, ...itemLists } = await loadItems(prepared);
      expect(new Set(categoryList)).toEqual(
        new Set([
          { name: FOOD, parent: null },
          { name: PETS, parent: null },
          { name: LUNCH, parent: FOOD },
          { name: LUNCH, parent: PETS },
        ]),
      );
      expect(itemLists).toEqual({ transactionCategoryList: [FOOD], recurringCategoryList: [] });
    });
  },
);
