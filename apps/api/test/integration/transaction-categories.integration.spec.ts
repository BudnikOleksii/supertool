import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CATEGORY_DELETE_REFUSAL_REASON } from '@supertool/config/src/api-limits/category';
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

const NO_ROWS = 0;
const ONE_TRANSACTION = 1;
const EXPECTED_TARGET_TRANSACTIONS = 2;
const EXPECTED_GRANDCHILD_TRANSACTIONS = 1;
const EXPECTED_TOP_LEVEL_COUNT = 18;
const EXPECTED_CHILDREN_COUNT = 39;
const EXPECTED_TOTAL_COUNT = EXPECTED_TOP_LEVEL_COUNT + EXPECTED_CHILDREN_COUNT;
const ONE_EXISTING_TOP_LEVEL = 1;

const CATEGORIES_PATH = '/api/v1/transaction-categories';
const RULES_PATH = '/api/v1/recurring-transactions';
const DEFAULTS_PATH = '/api/v1/transaction-categories/defaults';

interface CategoryBody {
  id: string;
  name: string;
  type: string;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ErrorBody {
  code: string;
  details?: { messages?: string[]; reason?: string };
}

interface DefaultCountsBody {
  topLevelCreated: number;
  childrenCreated: number;
}

let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let pool: Pool | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { readJson, getJson, postJson, patchJson, deleteJson } = httpClient;
const { registerAndSignIn } = createAuthClient(httpClient);

const requirePool = (): Pool => {
  if (pool === undefined) {
    throw new Error('expected the test database pool to be initialised');
  }

  return pool;
};

const createCategory = async (
  cookie: string,
  body: { name: string; type: string; parentId?: string },
): Promise<CategoryBody> => readJson<CategoryBody>(await postJson(CATEGORIES_PATH, body, cookie));

const listCategories = async (cookie: string): Promise<CategoryBody[]> =>
  readJson<CategoryBody[]>(await getJson(CATEGORIES_PATH, cookie));

const listCategoryIds = async (cookie: string): Promise<string[]> => {
  const categoryList = await listCategories(cookie);

  return categoryList.map((category) => category.id);
};

const partitionByLevel = (
  list: CategoryBody[],
): { topLevelList: CategoryBody[]; childList: CategoryBody[] } => ({
  topLevelList: list.filter((category) => category.parentId === null),
  childList: list.filter((category) => category.parentId !== null),
});

const resolveUserId = async (email: string): Promise<string> => {
  const result = await requirePool().query<{ id: string }>(
    'SELECT id FROM users WHERE email = $1',
    [email],
  );
  const userId = result.rows[0]?.id;

  if (userId === undefined) {
    throw new Error(`expected a user row for ${email}`);
  }

  return userId;
};

const insertTransaction = async (input: {
  userId: string;
  categoryId: string;
  type: string;
}): Promise<void> => {
  await requirePool().query(
    `INSERT INTO transactions (id, user_id, category_id, type, amount, currency, date)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [randomUUID(), input.userId, input.categoryId, input.type, '10.00', 'USD', '2026-01-01'],
  );
};

const insertThirdLevelCategory = async (input: {
  userId: string;
  name: string;
  parentId: string;
}): Promise<string> => {
  const id = randomUUID();
  await requirePool().query(
    `INSERT INTO transaction_categories (id, user_id, name, type, parent_id)
     VALUES ($1, $2, $3, 'expense', $4)`,
    [id, input.userId, input.name, input.parentId],
  );

  return id;
};

const countTransactionsForCategory = async (categoryId: string): Promise<number> => {
  const result = await requirePool().query<{ count: string }>(
    'SELECT COUNT(*)::int AS count FROM transactions WHERE category_id = $1',
    [categoryId],
  );

  return Number(result.rows[0]?.count ?? NO_ROWS);
};

const countChildrenForParent = async (parentId: string): Promise<number> => {
  const result = await requirePool().query<{ count: string }>(
    'SELECT COUNT(*)::int AS count FROM transaction_categories WHERE parent_id = $1',
    [parentId],
  );

  return Number(result.rows[0]?.count ?? NO_ROWS);
};

interface ReassignScenario {
  parent: CategoryBody;
  branchToDelete: CategoryBody;
  reassignTarget: CategoryBody;
  grandchildId: string;
}

const seedReassignScenario = async (cookie: string, userId: string): Promise<ReassignScenario> => {
  const parent = await createCategory(cookie, { name: 'Bills', type: 'expense' });
  const branchToDelete = await createCategory(cookie, {
    name: 'Utilities',
    type: 'expense',
    parentId: parent.id,
  });
  const reassignTarget = await createCategory(cookie, {
    name: 'Subscriptions',
    type: 'expense',
    parentId: parent.id,
  });
  const grandchildId = await insertThirdLevelCategory({
    userId,
    name: 'Water',
    parentId: branchToDelete.id,
  });

  await insertTransaction({ userId, categoryId: branchToDelete.id, type: 'expense' });
  await insertTransaction({ userId, categoryId: branchToDelete.id, type: 'expense' });
  await insertTransaction({ userId, categoryId: grandchildId, type: 'expense' });

  return { parent, branchToDelete, reassignTarget, grandchildId };
};

const verifyReassignIntegrity = async (
  scenario: ReassignScenario,
  cookie: string,
): Promise<void> => {
  const remainingList = await listCategories(cookie);
  const movedGrandchild = remainingList.find((category) => category.id === scenario.grandchildId);

  expect(remainingList.map((category) => category.id)).not.toContain(scenario.branchToDelete.id);
  expect(await countTransactionsForCategory(scenario.branchToDelete.id)).toBe(NO_ROWS);
  expect(await countTransactionsForCategory(scenario.reassignTarget.id)).toBe(
    EXPECTED_TARGET_TRANSACTIONS,
  );
  expect(await countTransactionsForCategory(scenario.grandchildId)).toBe(
    EXPECTED_GRANDCHILD_TRANSACTIONS,
  );
  expect(await countChildrenForParent(scenario.branchToDelete.id)).toBe(NO_ROWS);
  expect(movedGrandchild?.parentId).toBe(scenario.parent.id);
};

interface ParentAndChild {
  parent: CategoryBody;
  child: CategoryBody;
}

const seedParentAndChild = async (cookie: string): Promise<ParentAndChild> => {
  const parent = await createCategory(cookie, { name: 'Travel', type: 'expense' });
  const child = await createCategory(cookie, {
    name: 'Flights',
    type: 'expense',
    parentId: parent.id,
  });

  return { parent, child };
};

interface DependentsScenario {
  withTransactions: CategoryBody;
  withChildrenParent: CategoryBody;
}

const seedDependentsScenario = async (
  cookie: string,
  userId: string,
): Promise<DependentsScenario> => {
  const withTransactions = await createCategory(cookie, { name: 'Groceries', type: 'expense' });
  const withChildrenParent = await createCategory(cookie, { name: 'Income', type: 'income' });

  await insertTransaction({ userId, categoryId: withTransactions.id, type: 'expense' });
  await createCategory(cookie, {
    name: 'Salary',
    type: 'income',
    parentId: withChildrenParent.id,
  });

  return { withTransactions, withChildrenParent };
};

const verifyTargetRequired = async (response: Response): Promise<void> => {
  const body = await readJson<ErrorBody>(response);

  expect(response.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
  expect(body.code).toBe(ErrorCode.UnprocessableEntity);
};

const verifyFieldRejected = async (response: Response, fieldName: string): Promise<void> => {
  expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);

  const body = await readJson<ErrorBody>(response);

  expect(body.code).toBe(ErrorCode.ValidationError);
  expect(body.details?.messages).toContainEqual(expect.stringContaining(fieldName));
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

describe('transaction categories (Testcontainers Postgres)', () => {
  it('conserves transactions and children with zero orphans on delete-with-reassignment', async () => {
    const user = buildTestUser('reassign');
    const cookie = await registerAndSignIn(user);
    const userId = await resolveUserId(user.email);
    const scenario = await seedReassignScenario(cookie, userId);

    const response = await deleteJson(
      `${CATEGORIES_PATH}/${scenario.branchToDelete.id}`,
      {
        reassignTransactionsToCategoryId: scenario.reassignTarget.id,
        reassignChildrenToParentId: scenario.parent.id,
      },
      cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
    await verifyReassignIntegrity(scenario, cookie);
  });

  it('rejects deleting a category with dependents when targets are missing (422)', async () => {
    const user = buildTestUser('dependents');
    const cookie = await registerAndSignIn(user);
    const userId = await resolveUserId(user.email);
    const scenario = await seedDependentsScenario(cookie, userId);

    const transactionResponse = await deleteJson(
      `${CATEGORIES_PATH}/${scenario.withTransactions.id}`,
      {},
      cookie,
    );
    const childrenResponse = await deleteJson(
      `${CATEGORIES_PATH}/${scenario.withChildrenParent.id}`,
      {},
      cookie,
    );

    await verifyTargetRequired(transactionResponse);
    await verifyTargetRequired(childrenResponse);
    expect(await listCategoryIds(cookie)).toEqual(
      expect.arrayContaining([scenario.withTransactions.id, scenario.withChildrenParent.id]),
    );
    expect(await countTransactionsForCategory(scenario.withTransactions.id)).toBe(ONE_TRANSACTION);
  });

  it('keeps the transactions in their category when the delete fails after moving them (422)', async () => {
    const user = buildTestUser('rollback');
    const cookie = await registerAndSignIn(user);
    const userId = await resolveUserId(user.email);
    const { parent } = await seedParentAndChild(cookie);
    const target = await createCategory(cookie, { name: 'Leisure', type: 'expense' });
    await insertTransaction({ userId, categoryId: parent.id, type: 'expense' });

    const response = await deleteJson(
      `${CATEGORIES_PATH}/${parent.id}`,
      { reassignTransactionsToCategoryId: target.id },
      cookie,
    );

    await verifyTargetRequired(response);
    expect(await countTransactionsForCategory(parent.id)).toBe(ONE_TRANSACTION);
    expect(await countTransactionsForCategory(target.id)).toBe(NO_ROWS);
  });

  it('prevents moving a category under one of its descendants (409)', async () => {
    const cookie = await registerAndSignIn(buildTestUser('cycle'));
    const parent = await createCategory(cookie, { name: 'Travel', type: 'expense' });
    const child = await createCategory(cookie, {
      name: 'Flights',
      type: 'expense',
      parentId: parent.id,
    });

    const response = await patchJson(
      `${CATEGORIES_PATH}/${parent.id}`,
      { parentId: child.id },
      cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.Conflict);
  });

  it('scopes reads, updates, and deletes to the owning user (404 across users)', async () => {
    const ownerCookie = await registerAndSignIn(buildTestUser('owner'));
    const intruderCookie = await registerAndSignIn(buildTestUser('intruder'));
    const ownerCategory = await createCategory(ownerCookie, { name: 'Private', type: 'expense' });

    const intruderList = await listCategories(intruderCookie);
    const renameResponse = await patchJson(
      `${CATEGORIES_PATH}/${ownerCategory.id}`,
      { name: 'Hijacked' },
      intruderCookie,
    );
    const deleteResponse = await deleteJson(
      `${CATEGORIES_PATH}/${ownerCategory.id}`,
      {},
      intruderCookie,
    );

    expect(intruderList.map((category) => category.id)).not.toContain(ownerCategory.id);
    expect(renameResponse.status).toBe(HTTP_STATUS_CODE.NotFound);
    expect(deleteResponse.status).toBe(HTTP_STATUS_CODE.NotFound);
  });

  it('creates and lists a category for the owner', async () => {
    const cookie = await registerAndSignIn(buildTestUser('create-list'));

    const created = await postJson(CATEGORIES_PATH, { name: 'Salary', type: 'income' }, cookie);
    const listResponse = await getJson(CATEGORIES_PATH, cookie);
    const list = await readJson<CategoryBody[]>(listResponse);

    expect(created.status).toBe(HTTP_STATUS_CODE.Created);
    expect(listResponse.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(list.some((category) => category.name === 'Salary')).toBe(true);
  });

  it('creates the two-level default catalog scoped to the user', async () => {
    const cookie = await registerAndSignIn(buildTestUser('defaults-create'));

    const response = await postJson(DEFAULTS_PATH, {}, cookie);
    const body = await readJson<DefaultCountsBody>(response);
    const { topLevelList, childList } = partitionByLevel(await listCategories(cookie));

    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
    expect(body).toEqual({
      topLevelCreated: EXPECTED_TOP_LEVEL_COUNT,
      childrenCreated: EXPECTED_CHILDREN_COUNT,
    });
    expect(topLevelList).toHaveLength(EXPECTED_TOP_LEVEL_COUNT);
    expect(childList).toHaveLength(EXPECTED_CHILDREN_COUNT);
    expect(
      topLevelList.some((category) => category.name === 'Food' && category.type === 'expense'),
    ).toBe(true);
  });

  it('creates an independent default set for a second user', async () => {
    const cookieA = await registerAndSignIn(buildTestUser('defaults-user-a'));
    const cookieB = await registerAndSignIn(buildTestUser('defaults-user-b'));

    await postJson(DEFAULTS_PATH, {}, cookieA);
    const responseB = await postJson(DEFAULTS_PATH, {}, cookieB);
    const bodyB = await readJson<DefaultCountsBody>(responseB);

    expect(bodyB).toEqual({
      topLevelCreated: EXPECTED_TOP_LEVEL_COUNT,
      childrenCreated: EXPECTED_CHILDREN_COUNT,
    });
    expect(await listCategories(cookieB)).toHaveLength(EXPECTED_TOTAL_COUNT);
  });

  it('is idempotent: a repeat call creates nothing and reports zero counts', async () => {
    const cookie = await registerAndSignIn(buildTestUser('defaults-idempotent'));

    await postJson(DEFAULTS_PATH, {}, cookie);
    const secondResponse = await postJson(DEFAULTS_PATH, {}, cookie);
    const secondBody = await readJson<DefaultCountsBody>(secondResponse);

    expect(secondBody).toEqual({ topLevelCreated: NO_ROWS, childrenCreated: NO_ROWS });
    expect(await listCategories(cookie)).toHaveLength(EXPECTED_TOTAL_COUNT);
  });

  it('coexists with a pre-existing same-named category without duplicating it', async () => {
    const cookie = await registerAndSignIn(buildTestUser('defaults-coexist'));
    await createCategory(cookie, { name: 'Food', type: 'expense' });

    const response = await postJson(DEFAULTS_PATH, {}, cookie);
    const body = await readJson<DefaultCountsBody>(response);
    const list = await listCategories(cookie);
    const foodMatches = list.filter(
      (category) => category.name === 'Food' && category.type === 'expense',
    );

    expect(body.topLevelCreated).toBe(EXPECTED_TOP_LEVEL_COUNT - ONE_EXISTING_TOP_LEVEL);
    expect(body.childrenCreated).toBe(EXPECTED_CHILDREN_COUNT);
    expect(foodMatches).toHaveLength(ONE_EXISTING_TOP_LEVEL);
  });
});

describe('transaction category partial update (Testcontainers Postgres)', () => {
  it('rejects a null name with a 400 VALIDATION_ERROR and keeps the category', async () => {
    const cookie = await registerAndSignIn(buildTestUser('null-name'));
    const { parent, child } = await seedParentAndChild(cookie);

    const response = await patchJson(`${CATEGORIES_PATH}/${child.id}`, { name: null }, cookie);
    const body = await readJson<ErrorBody>(response);
    const categoryList = await listCategories(cookie);

    expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
    expect(body.code).toBe(ErrorCode.ValidationError);
    expect(categoryList.find((category) => category.id === child.id)).toMatchObject({
      name: 'Flights',
      parentId: parent.id,
    });
  });

  it('keeps the parent when only the name is sent', async () => {
    const cookie = await registerAndSignIn(buildTestUser('name-only'));
    const { parent, child } = await seedParentAndChild(cookie);

    const response = await patchJson(`${CATEGORIES_PATH}/${child.id}`, { name: 'Trains' }, cookie);
    const body = await readJson<CategoryBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(body).toMatchObject({ name: 'Trains', parentId: parent.id });
  });

  it('moves a category to the top level and keeps its name when only a null parent is sent', async () => {
    const cookie = await registerAndSignIn(buildTestUser('null-parent'));
    const { child } = await seedParentAndChild(cookie);

    const response = await patchJson(`${CATEGORIES_PATH}/${child.id}`, { parentId: null }, cookie);
    const body = await readJson<CategoryBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(body).toMatchObject({ name: 'Flights', parentId: null });
  });
});

interface ThirdLevelScenario {
  top: CategoryBody;
  middle: CategoryBody;
  thirdLevelId: string;
  otherTop: CategoryBody;
}

const seedThirdLevel = async (email: string, cookie: string): Promise<ThirdLevelScenario> => {
  const { parent: top, child: middle } = await seedParentAndChild(cookie);
  const otherTop = await createCategory(cookie, { name: 'Leisure', type: 'expense' });
  const thirdLevelId = await insertThirdLevelCategory({
    userId: await resolveUserId(email),
    name: 'Lounges',
    parentId: middle.id,
  });

  return { top, middle, thirdLevelId, otherTop };
};

const getParentIdById = async (cookie: string): Promise<Record<string, string | null>> => {
  const categoryList = await listCategories(cookie);

  return Object.fromEntries(categoryList.map((category) => [category.id, category.parentId]));
};

describe('no third category level (Testcontainers Postgres)', () => {
  it('rejects a new category under a subcategory with 422', async () => {
    const cookie = await registerAndSignIn(buildTestUser('third-create'));
    const { child } = await seedParentAndChild(cookie);
    const before = await getParentIdById(cookie);

    const response = await postJson(
      CATEGORIES_PATH,
      { name: 'Lounges', type: 'expense', parentId: child.id },
      cookie,
    );
    const body = await readJson<ErrorBody>(response);

    expect(response.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
    expect(body.code).toBe(ErrorCode.UnprocessableEntity);
    expect(await getParentIdById(cookie)).toEqual(before);
  });

  it('rejects the moves that would make a third level with 422', async () => {
    const cookie = await registerAndSignIn(buildTestUser('third-move'));
    const { parent, child } = await seedParentAndChild(cookie);
    const other = await createCategory(cookie, { name: 'Leisure', type: 'expense' });
    const before = await getParentIdById(cookie);

    const underSubcategory = await patchJson(
      `${CATEGORIES_PATH}/${other.id}`,
      { parentId: child.id },
      cookie,
    );
    const withChildren = await patchJson(
      `${CATEGORIES_PATH}/${parent.id}`,
      { parentId: other.id },
      cookie,
    );

    expect(underSubcategory.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
    expect(withChildren.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
    expect(await getParentIdById(cookie)).toEqual(before);
  });

  it('keeps an existing third level editable: rename, then move up', async () => {
    const user = buildTestUser('third-edit');
    const cookie = await registerAndSignIn(user);
    const { top, middle, thirdLevelId } = await seedThirdLevel(user.email, cookie);

    const renameResponse = await patchJson(
      `${CATEGORIES_PATH}/${thirdLevelId}`,
      { name: 'Bars', parentId: middle.id },
      cookie,
    );
    const renameMiddleResponse = await patchJson(
      `${CATEGORIES_PATH}/${middle.id}`,
      { name: 'Planes', parentId: top.id },
      cookie,
    );
    const moveResponse = await patchJson(
      `${CATEGORIES_PATH}/${thirdLevelId}`,
      { parentId: top.id },
      cookie,
    );

    expect(await readJson<CategoryBody>(renameResponse)).toMatchObject({
      name: 'Bars',
      parentId: middle.id,
    });
    expect(await readJson<CategoryBody>(renameMiddleResponse)).toMatchObject({
      name: 'Planes',
      parentId: top.id,
    });
    expect(await readJson<CategoryBody>(moveResponse)).toMatchObject({ parentId: top.id });
  });

  it('rejects a delete that would move children to a third level with 422', async () => {
    const user = buildTestUser('third-delete');
    const cookie = await registerAndSignIn(user);
    const { top, middle, otherTop } = await seedThirdLevel(user.email, cookie);
    await createCategory(cookie, { name: 'Cinema', type: 'expense', parentId: otherTop.id });
    const before = await getParentIdById(cookie);

    const underSubcategory = await deleteJson(
      `${CATEGORIES_PATH}/${otherTop.id}`,
      { reassignChildrenToParentId: middle.id },
      cookie,
    );
    const childrenWithChildren = await deleteJson(
      `${CATEGORIES_PATH}/${top.id}`,
      { reassignChildrenToParentId: otherTop.id },
      cookie,
    );

    expect(underSubcategory.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
    expect(childrenWithChildren.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
    expect(await getParentIdById(cookie)).toEqual(before);
  });

  it('moves children that have children to the top level on delete', async () => {
    const user = buildTestUser('third-delete-top');
    const cookie = await registerAndSignIn(user);
    const { top, middle, thirdLevelId, otherTop } = await seedThirdLevel(user.email, cookie);

    const response = await deleteJson(
      `${CATEGORIES_PATH}/${top.id}`,
      { reassignChildrenToParentId: null },
      cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
    expect(await getParentIdById(cookie)).toEqual({
      [middle.id]: null,
      [thirdLevelId]: middle.id,
      [otherTop.id]: null,
    });
  });
});

describe('optional category fields reject null (Testcontainers Postgres)', () => {
  it('rejects a new category with a null parent and creates nothing', async () => {
    const cookie = await registerAndSignIn(buildTestUser('create-null-parent'));

    const response = await postJson(
      CATEGORIES_PATH,
      { name: 'Travel', type: 'expense', parentId: null },
      cookie,
    );

    await verifyFieldRejected(response, 'parentId');
    expect(await listCategories(cookie)).toEqual([]);
  });

  it('creates a main category when the parent is left out', async () => {
    const cookie = await registerAndSignIn(buildTestUser('create-missing-parent'));

    const response = await postJson(CATEGORIES_PATH, { name: 'Travel', type: 'expense' }, cookie);

    expect(response.status).toBe(HTTP_STATUS_CODE.Created);
    expect(await readJson<CategoryBody>(response)).toMatchObject({ parentId: null });
  });

  it('rejects a null transaction target for a category without linked items', async () => {
    const cookie = await registerAndSignIn(buildTestUser('null-target-unused'));
    const category = await createCategory(cookie, { name: 'Pets', type: 'expense' });

    const response = await deleteJson(
      `${CATEGORIES_PATH}/${category.id}`,
      { reassignTransactionsToCategoryId: null },
      cookie,
    );

    await verifyFieldRejected(response, 'reassignTransactionsToCategoryId');
    expect(await listCategoryIds(cookie)).toEqual([category.id]);
  });

  it('rejects a null transaction target for a category with a transaction', async () => {
    const user = buildTestUser('null-target-used');
    const cookie = await registerAndSignIn(user);
    const userId = await resolveUserId(user.email);
    const { withTransactions } = await seedDependentsScenario(cookie, userId);

    const response = await deleteJson(
      `${CATEGORIES_PATH}/${withTransactions.id}`,
      { reassignTransactionsToCategoryId: null },
      cookie,
    );

    await verifyFieldRejected(response, 'reassignTransactionsToCategoryId');
    expect(await listCategoryIds(cookie)).toContain(withTransactions.id);
    expect(await countTransactionsForCategory(withTransactions.id)).toBe(ONE_TRANSACTION);
  });

  it('deletes a category without linked items when no target is sent', async () => {
    const cookie = await registerAndSignIn(buildTestUser('missing-target'));
    const category = await createCategory(cookie, { name: 'Pets', type: 'expense' });

    const response = await deleteJson(`${CATEGORIES_PATH}/${category.id}`, {}, cookie);

    expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
    expect(await listCategories(cookie)).toEqual([]);
  });
});

interface RuleBody {
  id: string;
  categoryId: string;
  nextDate: string | null;
  updatedAt: string;
}

const createRule = async (
  cookie: string,
  categoryId: string,
  change: Record<string, unknown> = {},
): Promise<RuleBody> => {
  const response = await postJson(
    RULES_PATH,
    {
      type: 'expense',
      amount: '15000',
      currency: 'UAH',
      categoryId,
      startDate: '2099-01-05',
      interval: 'month',
      step: 1,
      ...change,
    },
    cookie,
  );
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);

  return readJson<RuleBody>(response);
};

const getRule = async (cookie: string, id: string): Promise<RuleBody> => {
  const response = await getJson(`${RULES_PATH}/${id}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<RuleBody>(response);
};

const expectMovedRule = async (
  cookie: string,
  before: RuleBody,
  target: CategoryBody,
): Promise<void> => {
  const after = await getRule(cookie, before.id);

  expect(after).toEqual({
    ...before,
    categoryId: target.id,
    categoryName: target.name,
    categoryParentName: null,
    updatedAt: after.updatedAt,
  });
  expect(Date.parse(after.updatedAt)).toBeGreaterThan(Date.parse(before.updatedAt));
};

interface RuleMoveScenario {
  cookie: string;
  category: CategoryBody;
  target: CategoryBody;
  movedRuleList: RuleBody[];
  otherRule: RuleBody;
}

const seedRuleMove = async (): Promise<RuleMoveScenario> => {
  const user = buildTestUser('rule-move');
  const cookie = await registerAndSignIn(user);
  const userId = await resolveUserId(user.email);
  const { child: category } = await seedParentAndChild(cookie);
  const target = await createCategory(cookie, { name: 'Leisure', type: 'expense' });
  const other = await createCategory(cookie, { name: 'Rent', type: 'expense' });
  await insertTransaction({ userId, categoryId: category.id, type: 'expense' });
  await insertTransaction({ userId, categoryId: category.id, type: 'expense' });
  const movedRuleList = [
    await createRule(cookie, category.id, {
      amount: '99.90',
      note: 'Season ticket',
      interval: 'week',
      step: 2,
      endDate: '2099-12-05',
    }),
    await createRule(cookie, category.id),
  ];

  return { cookie, category, target, movedRuleList, otherRule: await createRule(cookie, other.id) };
};

interface RuleRollbackScenario {
  cookie: string;
  parent: CategoryBody;
  target: CategoryBody;
  rule: RuleBody;
}

const seedRuleRollback = async (): Promise<RuleRollbackScenario> => {
  const user = buildTestUser('rule-rollback');
  const cookie = await registerAndSignIn(user);
  const { parent } = await seedParentAndChild(cookie);
  const target = await createCategory(cookie, { name: 'Leisure', type: 'expense' });
  await insertTransaction({
    userId: await resolveUserId(user.email),
    categoryId: parent.id,
    type: 'expense',
  });
  const rule = await createRule(cookie, parent.id);

  return { cookie, parent, target, rule };
};

const seedWrongTargets = async (cookie: string, categoryId: string) => {
  const otherCookie = await registerAndSignIn(buildTestUser(`rule-other-${randomUUID()}`));
  const income = await createCategory(cookie, { name: 'Salary', type: 'income' });
  const foreign = await createCategory(otherCookie, { name: 'Leisure', type: 'expense' });

  return {
    'another type': income.id,
    unknown: randomUUID(),
    'another user': foreign.id,
    'the category itself': categoryId,
  };
};

describe('delete of a category with recurring transactions (Testcontainers Postgres)', () => {
  it('asks for a target when only a recurring transaction uses the category (422)', async () => {
    const cookie = await registerAndSignIn(buildTestUser('rule-no-target'));
    const category = await createCategory(cookie, { name: 'Rent', type: 'expense' });
    const rule = await createRule(cookie, category.id);

    const response = await deleteJson(`${CATEGORIES_PATH}/${category.id}`, {}, cookie);

    await verifyTargetRequired(response);
    expect(await listCategories(cookie)).toEqual([category]);
    expect(await getRule(cookie, rule.id)).toEqual(rule);
  });

  it('moves the transactions and the recurring transactions and changes nothing else', async () => {
    const { cookie, category, target, movedRuleList, otherRule } = await seedRuleMove();

    const response = await deleteJson(
      `${CATEGORIES_PATH}/${category.id}`,
      { reassignTransactionsToCategoryId: target.id },
      cookie,
    );

    expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
    expect(await listCategoryIds(cookie)).not.toContain(category.id);
    expect(await countTransactionsForCategory(target.id)).toBe(EXPECTED_TARGET_TRANSACTIONS);
    await Promise.all(movedRuleList.map((rule) => expectMovedRule(cookie, rule, target)));
    expect(await getRule(cookie, otherRule.id)).toEqual(otherRule);
  });

  it('moves nothing when the delete fails after the moves (422)', async () => {
    const { cookie, parent, target, rule } = await seedRuleRollback();
    const parentIdByIdBefore = await getParentIdById(cookie);

    const response = await deleteJson(
      `${CATEGORIES_PATH}/${parent.id}`,
      { reassignTransactionsToCategoryId: target.id },
      cookie,
    );

    await verifyTargetRequired(response);
    expect(await countTransactionsForCategory(parent.id)).toBe(ONE_TRANSACTION);
    expect(await getRule(cookie, rule.id)).toEqual(rule);
    expect(await getParentIdById(cookie)).toEqual(parentIdByIdBefore);
  });

  it.each(['another type', 'unknown', 'another user', 'the category itself'] as const)(
    'rejects a wrong target for a recurring transaction: %s (422)',
    async (targetName) => {
      const cookie = await registerAndSignIn(buildTestUser(`rule-target-${randomUUID()}`));
      const category = await createCategory(cookie, { name: 'Rent', type: 'expense' });
      const rule = await createRule(cookie, category.id);
      const targetIdByName = await seedWrongTargets(cookie, category.id);

      const response = await deleteJson(
        `${CATEGORIES_PATH}/${category.id}`,
        { reassignTransactionsToCategoryId: targetIdByName[targetName] },
        cookie,
      );

      await verifyTargetRequired(response);
      expect(await listCategoryIds(cookie)).toContain(category.id);
      expect(await getRule(cookie, rule.id)).toEqual(rule);
    },
  );
});

interface NameTakenScenario {
  cookie: string;
  food: CategoryBody;
  pets: CategoryBody;
}

const seedNameTaken = async (suffix: string): Promise<NameTakenScenario> => {
  const user = buildTestUser(suffix);
  const cookie = await registerAndSignIn(user);
  const food = await createCategory(cookie, { name: 'Food', type: 'expense' });
  const pets = await createCategory(cookie, { name: 'Pets', type: 'expense' });
  await createCategory(cookie, { name: 'Groceries', type: 'expense', parentId: food.id });
  await insertTransaction({
    userId: await resolveUserId(user.email),
    categoryId: food.id,
    type: 'expense',
  });

  return { cookie, food, pets };
};

const expectNameTaken = async (
  { cookie, food, pets }: NameTakenScenario,
  reassignChildrenToParentId: string | null,
): Promise<void> => {
  const categoryListBefore = await listCategories(cookie);

  const response = await deleteJson(
    `${CATEGORIES_PATH}/${food.id}`,
    { reassignTransactionsToCategoryId: pets.id, reassignChildrenToParentId },
    cookie,
  );

  expect(response.status).toBe(HTTP_STATUS_CODE.UnprocessableEntity);
  expect(await readJson<ErrorBody>(response)).toMatchObject({
    code: ErrorCode.UnprocessableEntity,
    details: { reason: CATEGORY_DELETE_REFUSAL_REASON.subcategoryNameTaken },
  });
  expect(await listCategories(cookie)).toEqual(categoryListBefore);
  expect(await countTransactionsForCategory(food.id)).toBe(ONE_TRANSACTION);
  expect(await countTransactionsForCategory(pets.id)).toBe(NO_ROWS);
};

describe('delete that would move a subcategory to a taken name (Testcontainers Postgres)', () => {
  it('moves and deletes nothing when the other main category has the name, and then takes a free place', async () => {
    const scenario = await seedNameTaken('name-taken-parent');
    const { cookie, food, pets } = scenario;
    await createCategory(cookie, { name: 'Groceries', type: 'expense', parentId: pets.id });

    await expectNameTaken(scenario, pets.id);

    const response = await deleteJson(
      `${CATEGORIES_PATH}/${food.id}`,
      { reassignTransactionsToCategoryId: pets.id, reassignChildrenToParentId: null },
      cookie,
    );
    expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
    expect(await countTransactionsForCategory(pets.id)).toBe(ONE_TRANSACTION);
    const { topLevelList } = partitionByLevel(await listCategories(cookie));
    expect(topLevelList.map(({ name }) => name)).toEqual(['Groceries', 'Pets']);
  });

  it('moves and deletes nothing when the top level has the name', async () => {
    const scenario = await seedNameTaken('name-taken-top');
    await createCategory(scenario.cookie, { name: 'Groceries', type: 'expense' });

    await expectNameTaken(scenario, null);
  });

  it('moves and deletes nothing when a subcategory has the name of the deleted category', async () => {
    const scenario = await seedNameTaken('name-taken-itself');
    const { cookie, food } = scenario;
    await createCategory(cookie, { name: 'Food', type: 'expense', parentId: food.id });

    await expectNameTaken(scenario, null);
  });
});
