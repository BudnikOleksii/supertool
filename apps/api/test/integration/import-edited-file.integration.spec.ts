import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { ImportAccount } from '../helpers/import-client.js';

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

const {
  signInNewUser,
  importOverHttp,
  seedDirectly,
  loadTransactionList,
  editTransaction,
  renameCategory,
  enterByHand,
  expectIngestAddsOnly,
} = createImportClient({ getBaseUrl: () => baseUrl, getPool });

const FOOD_RECORD = buildImportRecord({ Amount: '1.00', Subcategory: 'Cafe' });
const TRANSPORT_RECORD = buildImportRecord({ Amount: '2.00', Category: 'Transport' });
const SALARY_RECORD = buildImportRecord({ Amount: '3.00', Category: 'Salary', Type: 'Income' });
const FILE_RECORD_LIST = [FOOD_RECORD, TRANSPORT_RECORD, SALARY_RECORD];
const NEW_RECORD = buildImportRecord({ Amount: '9.00', Category: 'Transport' });

const INGEST_PATH_LIST = [
  { pathName: 'import', ingest: importOverHttp },
  { pathName: 'seed', ingest: seedDirectly },
];

const replaceImportedByTwoEntered = async (account: ImportAccount): Promise<void> => {
  const [imported] = await loadTransactionList(account);
  if (!imported) {
    throw new Error('the import added no transaction');
  }
  await enterByHand(account, imported);
  await enterByHand(account, imported);
  await getPool().query('DELETE FROM transactions WHERE id = $1', [imported.id]);

  const enteredList = await loadTransactionList(account);
  expect(enteredList.map(({ importKey }) => importKey)).toEqual([null, null]);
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

describe.each(INGEST_PATH_LIST)('an edited file and the $pathName', ({ pathName, ingest }) => {
  it.each([
    {
      title: 'the new row when a row is added at the start',
      suffix: 'added',
      importedRecordList: FILE_RECORD_LIST,
      recordList: [NEW_RECORD, ...FILE_RECORD_LIST],
      addedRecordList: [NEW_RECORD],
    },
    {
      title: 'nothing when the first row is removed',
      suffix: 'removed',
      importedRecordList: FILE_RECORD_LIST,
      recordList: FILE_RECORD_LIST.slice(1),
      addedRecordList: [],
    },
    {
      title: 'nothing when the rows have another order',
      suffix: 'reordered',
      importedRecordList: FILE_RECORD_LIST,
      recordList: [SALARY_RECORD, TRANSPORT_RECORD, FOOD_RECORD],
      addedRecordList: [],
    },
    {
      title: 'nothing when the file with two identical rows is the same',
      suffix: 'identical',
      importedRecordList: [FOOD_RECORD, TRANSPORT_RECORD, FOOD_RECORD],
      recordList: [FOOD_RECORD, TRANSPORT_RECORD, FOOD_RECORD],
      addedRecordList: [],
    },
    {
      title: 'one row when a third identical row is added at the start',
      suffix: 'third-start',
      importedRecordList: [FOOD_RECORD, TRANSPORT_RECORD, FOOD_RECORD],
      recordList: [FOOD_RECORD, FOOD_RECORD, TRANSPORT_RECORD, FOOD_RECORD],
      addedRecordList: [FOOD_RECORD],
    },
    {
      title: 'one row when a third identical row is added at the end',
      suffix: 'third-end',
      importedRecordList: [FOOD_RECORD, TRANSPORT_RECORD, FOOD_RECORD],
      recordList: [FOOD_RECORD, TRANSPORT_RECORD, FOOD_RECORD, FOOD_RECORD],
      addedRecordList: [FOOD_RECORD],
    },
    {
      title: 'the changed row when the content of a row is changed',
      suffix: 'changed',
      importedRecordList: FILE_RECORD_LIST,
      recordList: [{ ...FOOD_RECORD, Amount: '1.50' }, TRANSPORT_RECORD, SALARY_RECORD],
      addedRecordList: [{ ...FOOD_RECORD, Amount: '1.50' }],
    },
  ])('adds $title', async ({ suffix, importedRecordList, recordList, addedRecordList }) => {
    const account = await signInNewUser(`edited-file-${suffix}-${pathName}`);
    await ingest(account, importedRecordList);
    expect(await loadTransactionList(account)).toHaveLength(importedRecordList.length);

    await expectIngestAddsOnly({ account, recordList, addedRecordList, ingest });
    await expectIngestAddsOnly({ account, recordList, addedRecordList: [], ingest });
  });

  it('keeps the row of an edited transaction known', async () => {
    const account = await signInNewUser(`edited-transaction-${pathName}`);
    await ingest(account, FILE_RECORD_LIST);
    const [food, transport] = await loadTransactionList(account);
    await editTransaction(account, food, {
      amount: '77.00',
      date: '2025-04-04',
      categoryId: transport?.categoryId ?? '',
    });

    await expectIngestAddsOnly({
      account,
      recordList: [NEW_RECORD, ...FILE_RECORD_LIST],
      addedRecordList: [NEW_RECORD],
      ingest,
    });
  });

  it.each([
    { title: 'the unchanged file', suffix: 'same', addedRecordList: [] },
    {
      title: 'the file with a new row of another category',
      suffix: 'new-row',
      addedRecordList: [NEW_RECORD],
    },
  ])(
    'neither adds a row nor creates a category for a renamed one, with $title',
    async ({ suffix, addedRecordList }) => {
      const account = await signInNewUser(`renamed-${suffix}-${pathName}`);
      await ingest(account, FILE_RECORD_LIST);
      await renameCategory(account, 'Food', 'Groceries');

      await expectIngestAddsOnly({
        account,
        recordList: [...addedRecordList, ...FILE_RECORD_LIST],
        addedRecordList,
        ingest,
      });
    },
  );

  it('adds a row although equal transactions were entered by hand', async () => {
    const account = await signInNewUser(`by-hand-${pathName}`);
    await ingest(account, [FOOD_RECORD]);
    await replaceImportedByTwoEntered(account);

    await expectIngestAddsOnly({
      account,
      recordList: [FOOD_RECORD],
      addedRecordList: [FOOD_RECORD],
      ingest,
    });
  });
});
