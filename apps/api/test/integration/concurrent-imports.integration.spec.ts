import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Logger } from 'nestjs-pino';
import { EventEmitter, once } from 'node:events';
import { Pool } from 'pg';
import { pino } from 'pino';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { SeedSourceRecord } from '../../src/shared/transaction-import/seed.types.js';
import type { ImportAccount } from '../helpers/import-client.js';

import { PG_POOL } from '../../src/database/database.constants.js';
import { generateId } from '../../src/database/generate-id.js';
import { runWithUserImportLock } from '../../src/database/run-with-user-import-lock.js';
import { seedTransactions } from '../../src/database/seeds/seed-transactions.js';
import { endPool } from '../helpers/end-pool.js';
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
import {
  waitForBlockedConnections,
  waitUntilFound,
} from '../helpers/wait-for-blocked-connections.js';

const TEST_TIMEOUT_MS = 60_000;
const LONG_IMPORT_DEADLINE_MS = 30_000;
const BATCH_SIZE = 100;
const BATCH_COUNT = 3;
const SENT_BATCH_COUNT = 2;
const CONCURRENT_IMPORT_COUNT = 2;
const REFUSED_AMOUNT = '13.13';
const REFUSED_SQL_STATE = 'ST001';
const FAILED_LOCK_TIMEOUT_MS = 10_000;
const SHORT_STATEMENT_TIMEOUT_MS = 200;
const STATEMENT_TIMEOUT_SQL_STATE = '57014';
const REFUSED_CONNECTION_URL = 'postgresql://user:password@127.0.0.1:1/none';

let container: StartedTestContainer | undefined = undefined;
let app: INestApplication | undefined = undefined;
let pool: Pool | undefined = undefined;
let databaseUrl = '';
let baseUrl = '';

const getApp = (): INestApplication => {
  if (!app) {
    throw new Error('the app is not booted');
  }
  return app;
};

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const { signInNewUser, importOverHttp, loadTransactionList, loadCategoryNameList } =
  createImportClient({ getBaseUrl: () => baseUrl, getPool });

const holdMainCategory = async (
  { userId }: ImportAccount,
  name: string,
): Promise<{ release: () => Promise<void> }> => {
  const client = await getPool().connect();
  await client.query('BEGIN');
  await client.query(
    `INSERT INTO transaction_categories (id, user_id, name, type) VALUES ($1, $2, $3, 'expense')`,
    [generateId(), userId, name],
  );

  return {
    release: async () => {
      await client.query('ROLLBACK');
      client.release();
    },
  };
};

const buildRecordListOf = (categoryNameList: string[], amount: string): SeedSourceRecord[] =>
  categoryNameList.map((Category) => buildImportRecord({ Category, Amount: amount }));

const loadRowList = async ({ userId }: ImportAccount): Promise<string[]> => {
  const { rows } = await getPool().query<{ content: string }>(
    `SELECT c.name || ' ' || t.amount AS content
     FROM transactions t JOIN transaction_categories c ON c.id = t.category_id
     WHERE t.user_id = $1 ORDER BY content`,
    [userId],
  );

  return rows.map(({ content }) => content);
};

const loadSortedCategoryNameList = async ({ userId }: ImportAccount): Promise<string[]> => {
  const { rows } = await getPool().query<{ name: string }>(
    'SELECT name FROM transaction_categories WHERE user_id = $1 ORDER BY name',
    [userId],
  );

  return rows.map(({ name }) => name);
};

const waitUntilLongerThanStatementTimeout = async (): Promise<void> => {
  const { rows: timeoutRowList } = await getApp()
    .get<Pool>(PG_POOL)
    .query<{ timeout: string }>(`SELECT current_setting('statement_timeout') AS timeout`);
  const { rows: startRowList } = await getPool().query<{ startedAt: string }>(
    'SELECT clock_timestamp()::text AS "startedAt"',
  );

  await waitUntilFound({
    description: 'the statement timeout of the API to pass',
    deadlineMs: LONG_IMPORT_DEADLINE_MS,
    read: async () => {
      const { rows } = await getPool().query<{ isOver: boolean }>(
        `SELECT clock_timestamp() > $1::timestamptz + $2::interval + interval '500 ms' AS "isOver"`,
        [startRowList[0]?.startedAt, timeoutRowList[0]?.timeout],
      );

      return rows[0]?.isOver === true ? true : undefined;
    },
  });
};

const refuseAmount = async (): Promise<{ stopRefusing: () => Promise<void> }> => {
  await getPool().query(`
    CREATE FUNCTION refuse_row() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'refused by the test' USING ERRCODE = '${REFUSED_SQL_STATE}';
    END $$;
    CREATE TRIGGER refuse_row BEFORE INSERT ON transactions
    FOR EACH ROW WHEN (NEW.amount = ${REFUSED_AMOUNT}) EXECUTE FUNCTION refuse_row();`);

  return {
    stopRefusing: async () => {
      await getPool().query('DROP TRIGGER refuse_row ON transactions; DROP FUNCTION refuse_row()');
    },
  };
};

const buildRecordListWithRefusedSecondBatch = (): SeedSourceRecord[] =>
  Array.from({ length: BATCH_SIZE * BATCH_COUNT }, (_value, index) =>
    buildImportRecord({
      Amount: index === BATCH_SIZE + 1 ? REFUSED_AMOUNT : `${index + BATCH_SIZE}.00`,
    }),
  );

const importTwoFilesAtOnce = async (
  account: ImportAccount,
  recordListPair: [SeedSourceRecord[], SeedSourceRecord[]],
) => {
  const { release } = await holdMainCategory(account, 'M');
  const importing = Promise.all(
    recordListPair.map((recordList) => importOverHttp(account, recordList)),
  );
  await waitForBlockedConnections(getPool(), CONCURRENT_IMPORT_COUNT).finally(release);

  return importing;
};

const holdUserLock = async ({
  userId,
}: ImportAccount): Promise<{ release: () => Promise<void> }> => {
  const gate = new EventEmitter();
  const lockTaken = once(gate, 'taken');
  const holding = runWithUserImportLock({
    db: drizzle(getPool()),
    userId,
    run: async () => {
      const released = once(gate, 'released');
      gate.emit('taken');
      await released;
    },
  });
  await lockTaken;

  return {
    release: async () => {
      gate.emit('released');
      await holding;
    },
  };
};

const seedAndListInserts = async (account: ImportAccount, recordList: SeedSourceRecord[]) => {
  const queryList: string[] = [];
  const db = drizzle(getPool(), { logger: { logQuery: (query) => queryList.push(query) } });
  const [result] = await Promise.allSettled([
    seedTransactions({
      db,
      userId: account.userId,
      recordList,
      logger: pino({ level: 'silent' }),
    }),
  ]);

  return {
    result,
    insertList: queryList.filter((query) => query.startsWith('insert into "transactions"')),
  };
};

beforeAll(async () => {
  container = await startPostgresContainer();
  databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrations(databaseUrl);
  pool = new Pool({ connectionString: databaseUrl });
  ({ app, baseUrl } = await bootIntegrationApp());
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app, container, poolList: [pool] });
});

describe('imports of one user at the same moment', { timeout: TEST_TIMEOUT_MS }, () => {
  it('stores two files that name the same new categories in another order', async () => {
    const account = await signInNewUser('opposite-order');
    const firstRecordList = buildRecordListOf(['A', 'M', 'B'], '1.00');
    const secondRecordList = buildRecordListOf(['B', 'M', 'A'], '2.00');

    const countsList = await importTwoFilesAtOnce(account, [firstRecordList, secondRecordList]);

    expect(countsList).toEqual([
      expect.objectContaining({ inserted: firstRecordList.length }),
      expect.objectContaining({ inserted: secondRecordList.length }),
    ]);
    expect(await loadRowList(account)).toEqual([
      'A 1.00',
      'A 2.00',
      'B 1.00',
      'B 2.00',
      'M 1.00',
      'M 2.00',
    ]);
    expect(await loadSortedCategoryNameList(account)).toEqual(['A', 'B', 'M']);
  });

  it('adds the rows of a file once when it is imported twice', async () => {
    const account = await signInNewUser('same-file');
    const recordList = buildRecordListOf(['A', 'M', 'B'], '1.00');

    const countsList = await importTwoFilesAtOnce(account, [recordList, recordList]);

    expect(countsList).toHaveLength(CONCURRENT_IMPORT_COUNT);
    expect(countsList).toEqual(
      expect.arrayContaining([
        { inserted: 0, skippedDuplicates: 3, topLevelCreated: 0, childrenCreated: 0 },
        { inserted: 3, skippedDuplicates: 0, topLevelCreated: 3, childrenCreated: 0 },
      ]),
    );
    expect(await loadRowList(account)).toEqual(['A 1.00', 'B 1.00', 'M 1.00']);
  });

  it('waits for an import that takes longer than the limit of a statement', async () => {
    const account = await signInNewUser('long-import');
    const { release } = await holdUserLock(account);

    const waitingImport = Promise.allSettled([
      importOverHttp(account, buildRecordListOf(['A'], '1.00')),
    ]);
    await waitForBlockedConnections(getPool(), 1)
      .then(waitUntilLongerThanStatementTimeout)
      .finally(release);

    expect(await waitingImport).toMatchObject([
      { status: 'fulfilled', value: { inserted: 1, skippedDuplicates: 0 } },
    ]);
  });
});

describe('imports of different users at the same moment', { timeout: TEST_TIMEOUT_MS }, () => {
  it('ends the import of one user while the import of another one is blocked', async () => {
    const [blockedAccount, otherAccount] = await Promise.all([
      signInNewUser('blocked-user'),
      signInNewUser('other-user'),
    ]);
    const recordList = buildRecordListOf(['M'], '1.00');
    const { release } = await holdMainCategory(blockedAccount, 'M');

    const blockedImport = Promise.allSettled([importOverHttp(blockedAccount, recordList)]);
    try {
      const pidList = await waitForBlockedConnections(getPool(), 1);
      expect(await importOverHttp(otherAccount, recordList)).toMatchObject({ inserted: 1 });
      expect(await waitForBlockedConnections(getPool(), 1)).toEqual(pidList);
    } finally {
      await release();
    }

    expect(await blockedImport).toMatchObject([{ status: 'fulfilled', value: { inserted: 1 } }]);
  });
});

describe('an import whose second batch is refused', { timeout: TEST_TIMEOUT_MS }, () => {
  const recordList = buildRecordListWithRefusedSecondBatch();
  let refusal: { stopRefusing: () => Promise<void> } | undefined = undefined;

  beforeEach(async () => {
    refusal = await refuseAmount();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await refusal?.stopRefusing();
  });

  it('sends no further batch after the refused one', async () => {
    const account = await signInNewUser('refused-batch');

    const { result, insertList } = await seedAndListInserts(account, recordList);

    expect(result).toMatchObject({
      status: 'rejected',
      reason: { cause: { code: REFUSED_SQL_STATE } },
    });
    expect(insertList).toHaveLength(SENT_BATCH_COUNT);
  });

  it('logs the error of the refused batch and stores nothing', async () => {
    const account = await signInNewUser('refused-import');
    const logError = vi.spyOn(getApp().get(Logger), 'error');

    await expect(importOverHttp(account, recordList)).rejects.toThrow(
      String(HTTP_STATUS_CODE.InternalServerError),
    );

    expect(logError).toHaveBeenCalledOnce();
    expect(logError.mock.calls[0]?.[0]).toMatchObject({
      err: { cause: { code: REFUSED_SQL_STATE } },
    });
    expect(await loadTransactionList(account)).toEqual([]);
    expect(await loadCategoryNameList(account)).toEqual([]);
  });
});

describe('the lock of an import', { timeout: TEST_TIMEOUT_MS }, () => {
  it('limits the wait for a lock only until the user lock is taken', async () => {
    const { rows } = await runWithUserImportLock({
      db: drizzle(getPool()),
      userId: generateId(),
      run: (tx) => tx.execute(sql`select current_setting('lock_timeout') as "lockTimeout"`),
    });

    expect(rows).toEqual([{ lockTimeout: '0' }]);
  });

  it(
    'ends the import when the database refuses the connection',
    { timeout: FAILED_LOCK_TIMEOUT_MS },
    async () => {
      const run = vi.fn<() => Promise<void>>();
      const db = drizzle(new Pool({ connectionString: REFUSED_CONNECTION_URL }));

      await expect(runWithUserImportLock({ db, userId: generateId(), run })).rejects.toMatchObject({
        code: 'ECONNREFUSED',
      });

      expect(run).not.toHaveBeenCalled();
    },
  );

  it(
    'ends the import when the wait for the user lock fails with another error than its limit',
    { timeout: FAILED_LOCK_TIMEOUT_MS },
    async () => {
      const account = await signInNewUser('failed-lock');
      const shortLimitPool = new Pool({
        connectionString: databaseUrl,
        statement_timeout: SHORT_STATEMENT_TIMEOUT_MS,
      });
      onTestFinished(() => endPool(shortLimitPool));
      const { release } = await holdUserLock(account);
      onTestFinished(release);
      const run = vi.fn<() => Promise<void>>();

      await expect(
        runWithUserImportLock({ db: drizzle(shortLimitPool), userId: account.userId, run }),
      ).rejects.toMatchObject({ cause: { code: STATEMENT_TIMEOUT_SQL_STATE } });

      expect(run).not.toHaveBeenCalled();
    },
  );
});
