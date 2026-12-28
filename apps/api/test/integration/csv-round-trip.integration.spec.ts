import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { ImportAccount, TransactionFile } from '../helpers/import-client.js';

import { buildImportRecord, countByName, createImportClient } from '../helpers/import-client.js';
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
  exportFile,
  previewFile,
  importFile,
  importOverHttp,
  loadTransactionList,
  loadCategoryNameList,
} = createImportClient({ getBaseUrl: () => baseUrl, getPool });

const GUARDED_NAME_LIST = [
  '=Food',
  '+Food',
  '-Food',
  '@Food',
  '  =Spaces',
  '\t=Tab',
  '\tPlain',
  "'90s",
];
const APOSTROPHE_NAME_LIST = ['=Food', "'=Food", "''=Food"];
const JSON_NAME_LIST = ['=Food', "'=Food"];
const MAIN_CATEGORY = 'Main';

const buildRecordListOfNames = (nameList: string[]) =>
  nameList.flatMap((name) => [
    buildImportRecord({ Category: name }),
    buildImportRecord({ Category: MAIN_CATEGORY, Subcategory: name }),
  ]);

const buildExpectedNameCount = (nameList: string[]): Map<string, number> => {
  const storedNameList = nameList.map((name) => name.trim());

  return countByName([MAIN_CATEGORY, ...storedNameList, ...storedNameList]);
};

const signInWithNames = async (suffix: string, nameList: string[]): Promise<ImportAccount> => {
  const account = await signInNewUser(suffix);
  await importOverHttp(account, buildRecordListOfNames(nameList));
  expect(countByName(await loadCategoryNameList(account))).toEqual(
    buildExpectedNameCount(nameList),
  );

  return account;
};

const expectFileAddsNothing = async (
  account: ImportAccount,
  file: TransactionFile,
): Promise<void> => {
  const transactionListBefore = await loadTransactionList(account);
  const categoryNameListBefore = await loadCategoryNameList(account);

  expect(await previewFile(account, file)).toMatchObject({
    newRows: 0,
    duplicateRows: transactionListBefore.length,
    topLevelCategoriesToCreateList: [],
    childCategoriesToCreateList: [],
  });
  expect(await importFile(account, file)).toEqual({
    inserted: 0,
    skippedDuplicates: transactionListBefore.length,
    topLevelCreated: 0,
    childrenCreated: 0,
  });
  expect(await loadTransactionList(account)).toEqual(transactionListBefore);
  expect(countByName(await loadCategoryNameList(account))).toEqual(
    countByName(categoryNameListBefore),
  );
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

describe.each([
  { title: 'names that start like a formula', suffix: 'guarded', nameList: GUARDED_NAME_LIST },
  {
    title: 'names that differ only in the apostrophe',
    suffix: 'apostrophe',
    nameList: APOSTROPHE_NAME_LIST,
  },
])('a CSV export with $title', ({ suffix, nameList }) => {
  it('adds nothing to the account it came from', async () => {
    const account = await signInWithNames(`csv-${suffix}-same`, nameList);
    const file = await exportFile(account, 'csv');
    expect(file.content).toContain(",'=");

    await expectFileAddsNothing(account, file);
  });

  it('gives another account the same category names', async () => {
    const account = await signInWithNames(`csv-${suffix}-source`, nameList);
    const file = await exportFile(account, 'csv');
    const otherAccount = await signInNewUser(`csv-${suffix}-target`);

    await importFile(otherAccount, file);

    expect(await loadTransactionList(otherAccount)).toHaveLength(
      buildRecordListOfNames(nameList).length,
    );
    expect(countByName(await loadCategoryNameList(otherAccount))).toEqual(
      buildExpectedNameCount(nameList),
    );
  });
});

describe('a JSON file with names that start like a formula', () => {
  it('stores the names as they are and adds nothing when its export is imported', async () => {
    const account = await signInWithNames('json-same', JSON_NAME_LIST);

    await expectFileAddsNothing(account, await exportFile(account, 'json'));
  });
});
