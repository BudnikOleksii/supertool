import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { SeedSourceRecord } from '../../src/shared/transaction-import/seed.types.js';
import type { ImportAccount } from '../helpers/import-client.js';

import { runMigrations } from '../../src/database/run-migrations.js';
import {
  buildImportKeyList,
  buildLegacyImportKey,
} from '../../src/shared/transaction-import/build-import-key.js';
import { buildImportRecord, createImportClient } from '../helpers/import-client.js';
import {
  bootIntegrationApp,
  configureTestEnvironment,
  stopIntegrationApp,
} from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  MIGRATIONS_FOLDER,
  startPostgresContainer,
} from '../helpers/postgres-container.js';

const TEMPORARY_ROOT = resolve(process.cwd(), 'node_modules/.tmp');
const JOURNAL_PATH = 'meta/_journal.json';
const KEY_MIGRATION_TAG = '0008_content_import_keys';
const LEGACY_KEY_LENGTH = 64;
const UNPROVABLE_KEY = 'f'.repeat(LEGACY_KEY_LENGTH);
const BY_HAND_COUNT = 2;

const CAFE_RECORD = buildImportRecord({
  Date: '02/03/2025 15:41:17',
  Category: 'Їжа',
  Subcategory: 'Кафе',
  Amount: '10.50',
});
const TRANSPORT_RECORD = buildImportRecord({ Category: 'Transport', Amount: '1588.29' });
const SALARY_RECORD = buildImportRecord({
  Category: 'Зарплата',
  Type: 'Income',
  Amount: '3000.00',
  Currency: 'USD',
});
const FILE_RECORD_LIST = [CAFE_RECORD, TRANSPORT_RECORD, SALARY_RECORD];
const NEW_RECORD = buildImportRecord({ Category: 'Transport', Amount: '9.00' });
const IDENTICAL_RECORD_LIST = [
  CAFE_RECORD,
  TRANSPORT_RECORD,
  CAFE_RECORD,
  SALARY_RECORD,
  CAFE_RECORD,
];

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
  loadTransactionList,
  editTransaction,
  renameCategory,
  enterByHand,
  expectIngestAddsOnly,
} = createImportClient({ getBaseUrl: () => baseUrl, getPool });

const cutJournalBeforeKeyMigration = async (migrationsFolder: string): Promise<void> => {
  const journalPath = join(migrationsFolder, JOURNAL_PATH);
  const journal = JSON.parse(await readFile(journalPath, 'utf8')) as { entries: { tag: string }[] };
  const keyMigrationIndex = journal.entries.findIndex(({ tag }) => tag === KEY_MIGRATION_TAG);
  expect(keyMigrationIndex).toBeGreaterThan(0);

  await writeFile(
    journalPath,
    JSON.stringify({ ...journal, entries: journal.entries.slice(0, keyMigrationIndex) }),
  );
};

const runMigrationsBeforeKeyMigration = async (databaseUrl: string): Promise<void> => {
  await mkdir(TEMPORARY_ROOT, { recursive: true });
  const migrationsFolder = await mkdtemp(join(TEMPORARY_ROOT, 'migrations-'));

  try {
    await cp(MIGRATIONS_FOLDER, migrationsFolder, { recursive: true });
    await cutJournalBeforeKeyMigration(migrationsFolder);
    await runMigrations({ databaseUrl, migrationsFolder });
  } finally {
    await rm(migrationsFolder, { recursive: true, force: true });
  }
};

const setImportKey = async (id: string, importKey: string): Promise<void> => {
  await getPool().query('UPDATE transactions SET import_key = $1 WHERE id = $2', [importKey, id]);
};

const importWithLegacyKeys = async (
  account: ImportAccount,
  recordList: SeedSourceRecord[],
): Promise<void> => {
  await importOverHttp(account, recordList);
  const importKeyList = buildImportKeyList(recordList);
  const transactionList = await loadTransactionList(account);
  expect(transactionList).toHaveLength(recordList.length);

  await Promise.all(
    transactionList.map(async ({ id, importKey }) => {
      const rowIndex = importKeyList.indexOf(importKey ?? '');
      const record = recordList[rowIndex];
      if (!record) {
        throw new Error('the import wrote a key of no row');
      }
      await setImportKey(id, buildLegacyImportKey({ record, rowIndex }));
    }),
  );
};

const getTransactionOf = async (account: ImportAccount, record: SeedSourceRecord) => {
  const transactionList = await loadTransactionList(account);
  const transaction = transactionList.find(
    ({ importKey }) =>
      importKey === buildLegacyImportKey({ record, rowIndex: FILE_RECORD_LIST.indexOf(record) }),
  );
  if (!transaction) {
    throw new Error('the record has no transaction with an old key');
  }

  return transaction;
};

const OLD_STATE_LIST: {
  title: string;
  suffix: string;
  unprovenRecordList: SeedSourceRecord[];
  change: (account: ImportAccount) => Promise<void>;
}[] = [
  {
    title: 'an untouched account',
    suffix: 'untouched',
    unprovenRecordList: [],
    change: async () => {},
  },
  {
    title: 'an edited transaction',
    suffix: 'edited',
    unprovenRecordList: [CAFE_RECORD],
    change: async (account) =>
      editTransaction(account, await getTransactionOf(account, CAFE_RECORD), { amount: '77.00' }),
  },
  {
    title: 'a renamed main category',
    suffix: 'renamed-main',
    unprovenRecordList: [CAFE_RECORD],
    change: async (account) => renameCategory(account, 'Їжа', 'Groceries'),
  },
  {
    title: 'a renamed subcategory',
    suffix: 'renamed-sub',
    unprovenRecordList: [CAFE_RECORD],
    change: async (account) => renameCategory(account, 'Кафе', 'Coffee'),
  },
  {
    title: 'a transaction in another category',
    suffix: 'moved',
    unprovenRecordList: [CAFE_RECORD],
    change: async (account) => {
      const { categoryId } = await getTransactionOf(account, TRANSPORT_RECORD);
      await editTransaction(account, await getTransactionOf(account, CAFE_RECORD), { categoryId });
    },
  },
];

const FILE_LIST = [
  { fileName: 'the same file', fileSuffix: 'same', addedRecordList: [] },
  {
    fileName: 'the file with a new row at the start',
    fileSuffix: 'added',
    addedRecordList: [NEW_RECORD],
  },
];

const CASE_LIST = OLD_STATE_LIST.flatMap(({ title, suffix, unprovenRecordList, change }) =>
  FILE_LIST.map(({ fileName, fileSuffix, addedRecordList }) => ({
    title,
    unprovenRecordList,
    change,
    fileName,
    fileSuffix,
    addedRecordList,
    accountSuffix: `${suffix}-${fileSuffix}`,
  })),
);

interface StoredRow {
  id: string;
  user_id: string;
  import_key: string | null;
}

interface DatabaseState {
  transactionRowList: StoredRow[];
  categoryRowList: unknown[];
}

const accountBySuffix = new Map<string, ImportAccount>();
let stateBefore: DatabaseState = { transactionRowList: [], categoryRowList: [] };
let stateAfter: DatabaseState = { transactionRowList: [], categoryRowList: [] };

const createAccount = async (suffix: string): Promise<ImportAccount> => {
  const account = await signInNewUser(`key-migration-${suffix}`);
  accountBySuffix.set(suffix, account);

  return account;
};

const getAccount = (suffix: string): ImportAccount => {
  const account = accountBySuffix.get(suffix);
  if (!account) {
    throw new Error(`account ${suffix} was not created`);
  }

  return account;
};

const loadState = async (): Promise<DatabaseState> => {
  const [transactionResult, categoryResult] = await Promise.all([
    getPool().query<StoredRow>('SELECT * FROM transactions ORDER BY id'),
    getPool().query('SELECT *, xmin::text FROM transaction_categories ORDER BY id'),
  ]);

  return { transactionRowList: transactionResult.rows, categoryRowList: categoryResult.rows };
};

const getImportKeyList = (
  { transactionRowList }: DatabaseState,
  suffix: string,
): (string | null)[] => {
  const { userId } = getAccount(suffix);

  return transactionRowList.filter((row) => row.user_id === userId).map((row) => row.import_key);
};

const omitKey = ({ import_key: _importKey, ...row }: StoredRow): Omit<StoredRow, 'import_key'> =>
  row;

const buildLegacyKeyList = (recordList: SeedSourceRecord[]): string[] =>
  recordList.map((record, rowIndex) => buildLegacyImportKey({ record, rowIndex }));

const createIdenticalRowAccounts = async (): Promise<void> => {
  await importWithLegacyKeys(await createAccount('identical'), IDENTICAL_RECORD_LIST);

  const editedAccount = await createAccount('identical-edited');
  await importWithLegacyKeys(editedAccount, IDENTICAL_RECORD_LIST);
  await editTransaction(editedAccount, await getTransactionOf(editedAccount, CAFE_RECORD), {
    amount: '77.00',
  });
};

const createByHandAccount = async (): Promise<void> => {
  const account = await createAccount('by-hand-and-unprovable');
  await importWithLegacyKeys(account, FILE_RECORD_LIST);
  const cafe = await getTransactionOf(account, CAFE_RECORD);
  await enterByHand(account, cafe);
  await enterByHand(account, cafe);
  await setImportKey(cafe.id, UNPROVABLE_KEY);
};

const createOldState = async (): Promise<void> => {
  await Promise.all(
    CASE_LIST.map(async ({ accountSuffix, change }) => {
      const account = await createAccount(accountSuffix);
      await importWithLegacyKeys(account, FILE_RECORD_LIST);
      await change(account);
    }),
  );
  await createIdenticalRowAccounts();
  await createByHandAccount();
};

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrationsBeforeKeyMigration(databaseUrl);
  pool = new Pool({ connectionString: databaseUrl });
  ({ app, baseUrl } = await bootIntegrationApp());

  await createOldState();
  stateBefore = await loadState();
  await runMigrations({ databaseUrl, migrationsFolder: MIGRATIONS_FOLDER });
  stateAfter = await loadState();
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app, container, poolList: [pool] });
});

describe('the keys after the migration', () => {
  it.each(CASE_LIST)(
    'gives each proven transaction the key of its row, with $title ($fileSuffix)',
    ({ accountSuffix, unprovenRecordList }) => {
      const legacyKeyList = buildLegacyKeyList(FILE_RECORD_LIST);
      const contentKeyList = buildImportKeyList(FILE_RECORD_LIST);
      const expectedKeyList = FILE_RECORD_LIST.map((record, rowIndex) =>
        unprovenRecordList.includes(record) ? legacyKeyList[rowIndex] : contentKeyList[rowIndex],
      );

      expect(new Set(getImportKeyList(stateBefore, accountSuffix))).toEqual(new Set(legacyKeyList));
      expect(new Set(getImportKeyList(stateAfter, accountSuffix))).toEqual(
        new Set(expectedKeyList),
      );
    },
  );

  it('numbers identical rows by their position in the file', () => {
    const { userId } = getAccount('identical');
    const findKeyByLegacyKey = (legacyKey: string): string | null | undefined => {
      const transaction = stateBefore.transactionRowList.find(
        (row) => row.user_id === userId && row.import_key === legacyKey,
      );

      return stateAfter.transactionRowList.find(({ id }) => id === transaction?.id)?.import_key;
    };

    expect(buildLegacyKeyList(IDENTICAL_RECORD_LIST).map(findKeyByLegacyKey)).toEqual(
      buildImportKeyList(IDENTICAL_RECORD_LIST),
    );
  });

  it('changes nothing but the keys', () => {
    expect(stateBefore.transactionRowList.length).toBeGreaterThan(0);
    expect(stateAfter.transactionRowList.map(omitKey)).toEqual(
      stateBefore.transactionRowList.map(omitKey),
    );
    expect(stateAfter.categoryRowList).toEqual(stateBefore.categoryRowList);
  });

  it('gives no key to a transaction without one, and keeps a key that proves nothing', () => {
    const importKeyList = getImportKeyList(stateAfter, 'by-hand-and-unprovable');

    expect(importKeyList.filter((importKey) => importKey === null)).toHaveLength(BY_HAND_COUNT);
    expect(importKeyList).toContain(UNPROVABLE_KEY);
  });
});

describe('an import after the migration', () => {
  it.each(CASE_LIST)(
    'adds only the new rows of $fileName, with $title',
    async ({ accountSuffix, addedRecordList }) => {
      await expectIngestAddsOnly({
        account: getAccount(accountSuffix),
        recordList: [...addedRecordList, ...FILE_RECORD_LIST],
        addedRecordList,
      });
    },
  );

  it.each(['identical', 'identical-edited'])(
    'knows three identical rows and adds a fourth one (%s)',
    async (accountSuffix) => {
      const cafeLegacyKeyList = buildLegacyKeyList(IDENTICAL_RECORD_LIST).filter(
        (_importKey, rowIndex) => IDENTICAL_RECORD_LIST[rowIndex] === CAFE_RECORD,
      );
      expect(new Set(cafeLegacyKeyList).size).toBe(cafeLegacyKeyList.length);
      expect(getImportKeyList(stateBefore, accountSuffix)).toEqual(
        expect.arrayContaining(cafeLegacyKeyList),
      );

      const account = getAccount(accountSuffix);
      await expectIngestAddsOnly({
        account,
        recordList: IDENTICAL_RECORD_LIST,
        addedRecordList: [],
      });
      await expectIngestAddsOnly({
        account,
        recordList: [CAFE_RECORD, ...IDENTICAL_RECORD_LIST],
        addedRecordList: [CAFE_RECORD],
      });
    },
  );
});
