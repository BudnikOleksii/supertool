import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { SeedSourceRecord } from '../../src/shared/transaction-import/seed.types.js';
import type { HeldRow } from '../helpers/hold-rows.js';
import type { ImportAccount } from '../helpers/import-client.js';

import { holdCategory, holdImportedTransaction } from '../helpers/hold-rows.js';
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
const BATCH_SIZE = 100;
const FOOD = 'Food';
const TRANSPORT = 'Transport';

const FOOD_RECORD = buildImportRecord({ Category: FOOD });
const LUNCH_RECORD = buildImportRecord({ Category: FOOD, Subcategory: 'Lunch' });
const NEW_MAIN_RECORD = buildImportRecord({ Category: 'Home' });
const NEW_BUS_RECORD = buildImportRecord({ Category: TRANSPORT, Subcategory: 'Bus' });
const TRANSPORT_RECORD_LIST = Array.from({ length: BATCH_SIZE }, (_value, index) =>
  buildImportRecord({ Category: TRANSPORT, Amount: `${index + 1}.00` }),
);
const HELD_RECORD = buildImportRecord({ Category: TRANSPORT, Amount: '1.00' });

interface PreparedAccount {
  account: ImportAccount;
  foodId: string;
  transportId: string;
}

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
const { signInNewUser, previewOverHttp, requestImport, loadTransactionList, loadCategoryNameList } =
  createImportClient({ getBaseUrl: () => baseUrl, getPool });

const createCategory = async ({ cookie }: ImportAccount, name: string): Promise<string> => {
  const response = await httpClient.postJson(CATEGORIES_PATH, { name, type: 'expense' }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);
  const { id } = await httpClient.readJson<{ id: string }>(response);

  return id;
};

const prepareAccount = async (suffix: string): Promise<PreparedAccount> => {
  const account = await signInNewUser(suffix);

  return {
    account,
    foodId: await createCategory(account, FOOD),
    transportId: await createCategory(account, TRANSPORT),
  };
};

const deleteFood = async ({ account, foodId }: PreparedAccount): Promise<void> => {
  const response = await httpClient.deleteJson(`${CATEGORIES_PATH}/${foodId}`, {}, account.cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
};

const expectNothingStored = async (response: Response, account: ImportAccount): Promise<void> => {
  expect(response.status).toBe(HTTP_STATUS_CODE.Conflict);
  expect(await httpClient.readJson(response)).toMatchObject({
    code: ErrorCode.Conflict,
    message: expect.stringContaining('Preview the file again'),
  });
  expect(await loadTransactionList(account)).toEqual([]);
  expect(await loadCategoryNameList(account)).toEqual([TRANSPORT]);
};

const expectRefusedAfterDelete = async ({
  prepared,
  recordList,
  heldRow,
  hasToken = true,
}: {
  prepared: PreparedAccount;
  recordList: SeedSourceRecord[];
  heldRow: HeldRow;
  hasToken?: boolean;
}): Promise<void> => {
  const { account } = prepared;
  const { previewToken } = await previewOverHttp(account, recordList);
  const importing = requestImport(account, recordList, hasToken ? [previewToken] : []);

  try {
    await waitForBlockedConnections(getPool(), 1);
    await deleteFood(prepared);
  } finally {
    await heldRow.rollback();
  }

  await expectNothingStored(await importing, account);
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

describe('an import whose category is deleted', { timeout: TEST_TIMEOUT_MS }, () => {
  it('is refused when the category went away after the preview', async () => {
    const prepared = await prepareAccount('deleted-after-preview');
    const { account } = prepared;
    const { previewToken } = await previewOverHttp(account, [FOOD_RECORD]);
    await deleteFood(prepared);

    const response = await requestImport(account, [FOOD_RECORD], [previewToken]);

    await expectNothingStored(response, account);
  });

  it('is refused when a main category goes away before the categories are read', async () => {
    const prepared = await prepareAccount('deleted-before-read');
    const { userId } = prepared.account;

    await expectRefusedAfterDelete({
      prepared,
      recordList: [LUNCH_RECORD, NEW_MAIN_RECORD],
      heldRow: await holdCategory(getPool(), { userId, name: NEW_MAIN_RECORD.Category }),
    });
  });

  it('is refused when a main category goes away before its subcategory is created', async () => {
    const prepared = await prepareAccount('deleted-before-child');
    const { userId } = prepared.account;

    await expectRefusedAfterDelete({
      prepared,
      recordList: [NEW_BUS_RECORD, LUNCH_RECORD],
      heldRow: await holdCategory(getPool(), {
        userId,
        name: 'Bus',
        parentId: prepared.transportId,
      }),
    });
  });

  it('is refused when a category goes away before the rows are resolved', async () => {
    const prepared = await prepareAccount('deleted-before-resolve');
    const { userId } = prepared.account;

    await expectRefusedAfterDelete({
      prepared,
      recordList: [NEW_BUS_RECORD, FOOD_RECORD],
      heldRow: await holdCategory(getPool(), {
        userId,
        name: 'Bus',
        parentId: prepared.transportId,
      }),
    });
  });

  it.each([true, false])(
    'is refused when a category goes away between two batches (with a token: %s)',
    async (hasToken) => {
      const prepared = await prepareAccount(`deleted-between-batches-${hasToken}`);

      await expectRefusedAfterDelete({
        prepared,
        recordList: [...TRANSPORT_RECORD_LIST, FOOD_RECORD],
        heldRow: await holdImportedTransaction(getPool(), {
          userId: prepared.account.userId,
          categoryId: prepared.transportId,
          record: HELD_RECORD,
        }),
        hasToken,
      });
    },
  );
});
