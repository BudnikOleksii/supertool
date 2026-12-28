import type { StartedTestContainer } from 'testcontainers';

import { drizzle } from 'drizzle-orm/node-postgres';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import { pino } from 'pino';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SeedSourceRecord } from '../../src/shared/transaction-import/seed.types.js';

import { parseEnv } from '../../src/app/env.schema.js';
import { generateId } from '../../src/database/generate-id.js';
import { runWithStartLock } from '../../src/database/run-with-start-lock.js';
import { loadSeedData } from '../../src/database/seeds/load-seed-data.js';
import { seedTransactions } from '../../src/database/seeds/seed-transactions.js';
import { deriveCategoryHierarchy } from '../../src/shared/transaction-import/derive-category-hierarchy.js';
import { endPool } from '../helpers/end-pool.js';
import { configureTestEnvironment, stopIntegrationApp } from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  MIGRATIONS_FOLDER,
  runMigrations,
  startPostgresContainer,
} from '../helpers/postgres-container.js';
import { waitForBlockedConnections } from '../helpers/wait-for-blocked-connections.js';

const TEST_TIMEOUT_MS = 60_000;
const CONCURRENT_START_COUNT = 2;
const PARTIAL_RECORD_COUNT = 900;
const CHANGED_PASSWORD = 'changed-by-the-operator';
const STORED_OPERATOR = {
  role: 'admin',
  defaultCurrency: 'UAH',
  onboardingCompleted: true,
  credentialAccountCount: 1,
};

interface SeedCounts {
  inserted: number;
  topLevelCreated: number;
  childrenCreated: number;
}

type StoredOperator = typeof STORED_OPERATOR;

const recordList = loadSeedData(resolve(process.cwd(), 'src/database/data'));
const seedHierarchy = deriveCategoryHierarchy(recordList);
const [firstChild] = seedHierarchy.childList;
const ONLY_THE_PARENT_CATEGORY: SeedCounts = {
  inserted: 0,
  topLevelCreated: 1,
  childrenCreated: 0,
};
const SEED_COUNTS: SeedCounts = {
  inserted: recordList.length,
  topLevelCreated: seedHierarchy.topLevelList.length,
  childrenCreated: seedHierarchy.childList.length,
};

let container: StartedTestContainer | undefined = undefined;
let adminPool: Pool | undefined = undefined;
let databaseCount = 0;

const createEmptyDatabase = async (): Promise<string> => {
  if (!container || !adminPool) {
    throw new Error('the Postgres container is not started');
  }
  databaseCount += 1;
  const databaseName = `start_${databaseCount}`;
  await adminPool.query(`CREATE DATABASE ${databaseName}`);
  const databaseUrl = new URL(buildDatabaseUrl(container));
  databaseUrl.pathname = databaseName;

  return databaseUrl.toString();
};

const ignoreTerminatedConnection = (): void => undefined;

const createTestPool = (databaseUrl: string): Pool => {
  const pool = new Pool({ connectionString: databaseUrl });
  pool.on('error', ignoreTerminatedConnection);
  pool.on('connect', (client) => client.on('error', ignoreTerminatedConnection));

  return pool;
};

const openDatabase = async () => {
  const databaseUrl = await createEmptyDatabase();
  configureTestEnvironment(databaseUrl);
  vi.resetModules();
  const { prepareDatabase } = await import('../../src/database/prepare-database.js');
  const { auth, authDatabasePool } = await import('../../src/auth/auth.js');
  const pool = createTestPool(databaseUrl);

  return {
    databaseUrl,
    pool,
    auth,
    start: () => prepareDatabase({ databaseUrl, migrationsFolder: MIGRATIONS_FOLDER }),
    close: async () => {
      await Promise.all([endPool(pool), endPool(authDatabasePool)]);
    },
  };
};

type OpenDatabase = Awaited<ReturnType<typeof openDatabase>>;

let openedDatabase: OpenDatabase | undefined = undefined;

const getDatabase = (): OpenDatabase => {
  if (!openedDatabase) {
    throw new Error('the database of the test is not open');
  }
  return openedDatabase;
};

const holdStatement = async (
  statement: string,
  valueList: unknown[] = [],
): Promise<{ release: () => Promise<void> }> => {
  const client = await getDatabase().pool.connect();
  await client.query('BEGIN');
  await client.query(statement, valueList);

  return {
    release: async () => {
      await client.query('ROLLBACK');
      client.release();
    },
  };
};

const loadOperatorList = async (): Promise<StoredOperator[]> => {
  const { rows } = await getDatabase().pool.query<StoredOperator>(
    `SELECT role, default_currency AS "defaultCurrency",
            onboarding_completed AS "onboardingCompleted",
            (SELECT COUNT(*)::int FROM accounts
             WHERE user_id = users.id AND provider_id = 'credential') AS "credentialAccountCount"
     FROM users`,
  );

  return rows;
};

const loadStoredCounts = async (): Promise<SeedCounts> => {
  const { rows } = await getDatabase().pool.query<SeedCounts>(
    `SELECT (SELECT COUNT(*)::int FROM transactions) AS inserted,
            COUNT(*) FILTER (WHERE parent_id IS NULL)::int AS "topLevelCreated",
            COUNT(*) FILTER (WHERE parent_id IS NOT NULL)::int AS "childrenCreated"
     FROM transaction_categories`,
  );
  const [counts] = rows;
  if (!counts) {
    throw new Error('the counts were not read');
  }

  return counts;
};

const signIn = async (password: string): Promise<string> => {
  const { user } = await getDatabase().auth.api.signInEmail({
    body: { email: parseEnv().SEED_OPERATOR_EMAIL, password },
  });

  return user.email;
};

const removeOperatorSettings = async (): Promise<void> => {
  await getDatabase().pool.query(
    `UPDATE users SET role = 'user', default_currency = NULL, onboarding_completed = false`,
  );
};

const insertUser = async (): Promise<string> => {
  const userId = generateId();
  await getDatabase().pool.query(
    `INSERT INTO users (id, name, first_name, email, email_verified)
     VALUES ($1, 'Seed User', 'Seed', 'seed-user@example.com', false)`,
    [userId],
  );

  return userId;
};

const seedForUser = (userId: string, seededRecordList: SeedSourceRecord[] = recordList) => {
  const logLineList: string[] = [];
  const logger = pino({}, { write: (line: string) => logLineList.push(line) });

  return {
    logLineList,
    seeding: seedTransactions({
      db: drizzle(getDatabase().pool),
      userId,
      recordList: seededRecordList,
      logger,
    }),
  };
};

const readLoggedReportList = (logLineList: string[]): unknown[] =>
  logLineList.map((line) => (JSON.parse(line) as { seedReport: unknown }).seedReport);

const insertFirstParentCategory = async (userId: string): Promise<string> => {
  const parentId = generateId();
  await getDatabase().pool.query(
    'INSERT INTO transaction_categories (id, user_id, name, type) VALUES ($1, $2, $3, $4)',
    [parentId, userId, firstChild?.parentName, firstChild?.type],
  );

  return parentId;
};

const terminateBlockedConnection = async (): Promise<void> => {
  const { pool } = getDatabase();
  const [blockedPid] = await waitForBlockedConnections(pool, 1);
  await pool.query('SELECT pg_terminate_backend($1, 5000)', [blockedPid]);
};

const interruptSeed = async (userId: string, parentId: string) => {
  const { pool } = getDatabase();
  const { release } = await holdStatement(
    `INSERT INTO transaction_categories (id, user_id, name, type, parent_id)
     VALUES ($1, $2, $3, $4, $5)`,
    [generateId(), userId, firstChild?.name, firstChild?.type, parentId],
  );

  const { seeding, logLineList } = seedForUser(userId);
  const settledSeeding = Promise.allSettled([seeding]);
  await terminateBlockedConnection();
  const [result] = await settledSeeding;
  await release();
  const storedCounts = await loadStoredCounts();
  await pool.query('DELETE FROM transaction_categories WHERE id = $1', [parentId]);

  return { result, storedCounts, logLineList };
};

beforeAll(async () => {
  container = await startPostgresContainer();
  adminPool = new Pool({ connectionString: buildDatabaseUrl(container) });
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ container, poolList: [adminPool] });
});

beforeEach(async () => {
  openedDatabase = await openDatabase();
});

afterEach(async () => {
  await openedDatabase?.close();
  openedDatabase = undefined;
});

const expectTwoStartsToSucceed = async (heldStatement: string): Promise<void> => {
  const { release } = await holdStatement(heldStatement);

  const startResultList = Promise.allSettled([getDatabase().start(), getDatabase().start()]);
  await waitForBlockedConnections(getDatabase().pool, CONCURRENT_START_COUNT).finally(release);

  expect(await startResultList).toEqual([
    { status: 'fulfilled', value: undefined },
    { status: 'fulfilled', value: undefined },
  ]);
  expect(await loadOperatorList()).toEqual([STORED_OPERATOR]);
  expect(await loadStoredCounts()).toEqual(SEED_COUNTS);
};

describe('two starts at the same moment', { timeout: TEST_TIMEOUT_MS }, () => {
  it('prepares an empty database once', async () => {
    await expectTwoStartsToSucceed('CREATE SCHEMA drizzle');
  });

  it('creates one operator in a migrated database', async () => {
    await runMigrations(getDatabase().databaseUrl);

    await expectTwoStartsToSucceed('LOCK TABLE users IN ACCESS EXCLUSIVE MODE');
  });

  it('rejects with a readable error when the connection of the start lock is lost', async () => {
    const start = runWithStartLock({
      databaseUrl: getDatabase().databaseUrl,
      run: async () => {
        await getDatabase().pool.query(
          `SELECT pg_terminate_backend(pid, 5000) FROM pg_locks
           WHERE locktype = 'advisory' AND granted
             AND database = (SELECT oid FROM pg_database WHERE datname = current_database())`,
        );
      },
    });

    await expect(start).rejects.toThrow('The connection that holds the start lock was lost');
  });
});

describe('a start after an interrupted operator seed', { timeout: TEST_TIMEOUT_MS }, () => {
  it('creates the missing credential account', async () => {
    await getDatabase().start();
    await getDatabase().pool.query('DELETE FROM accounts');
    await removeOperatorSettings();

    await getDatabase().start();

    expect(await signIn(parseEnv().SEED_OPERATOR_PASSWORD)).toBe(parseEnv().SEED_OPERATOR_EMAIL);
    expect(await loadOperatorList()).toEqual([STORED_OPERATOR]);
  });

  it('completes the role, the currency and the onboarding', async () => {
    await getDatabase().start();
    await removeOperatorSettings();

    await getDatabase().start();

    expect(await loadOperatorList()).toEqual([STORED_OPERATOR]);
  });

  it('keeps a password that the operator changed', async () => {
    await getDatabase().start();
    const { password, internalAdapter } = await getDatabase().auth.$context;
    const { rows } = await getDatabase().pool.query<{ id: string }>('SELECT id FROM users');
    await internalAdapter.updatePassword(rows[0]?.id ?? '', await password.hash(CHANGED_PASSWORD));

    await getDatabase().start();

    expect(await signIn(CHANGED_PASSWORD)).toBe(parseEnv().SEED_OPERATOR_EMAIL);
    await expect(signIn(parseEnv().SEED_OPERATOR_PASSWORD)).rejects.toThrow(
      'Invalid email or password',
    );
  });
});

describe('the report and the rows of a seed', { timeout: TEST_TIMEOUT_MS }, () => {
  beforeEach(async () => {
    await runMigrations(getDatabase().databaseUrl);
  });

  it('leaves nothing of an interrupted run, and the next run counts all of its work', async () => {
    const userId = await insertUser();
    const parentId = await insertFirstParentCategory(userId);

    const {
      result,
      storedCounts,
      logLineList: interruptedLogLineList,
    } = await interruptSeed(userId, parentId);

    expect(result).toMatchObject({ status: 'rejected' });
    expect(interruptedLogLineList).toEqual([]);
    expect(storedCounts).toEqual(ONLY_THE_PARENT_CATEGORY);

    const { seeding, logLineList } = seedForUser(userId);

    expect(await seeding).toMatchObject({ ...SEED_COUNTS, skippedDuplicates: 0 });
    expect(readLoggedReportList(logLineList)).toEqual([await seeding]);
    expect(await loadStoredCounts()).toEqual(SEED_COUNTS);
  });

  it('counts only what the run added when a part of the data exists', async () => {
    const userId = await insertUser();
    const storedRecordList = recordList.slice(0, PARTIAL_RECORD_COUNT);
    await seedForUser(userId, storedRecordList).seeding;
    const countsBefore = await loadStoredCounts();

    const { seeding, logLineList } = seedForUser(userId);
    const report = await seeding;

    expect(countsBefore.inserted).toBe(storedRecordList.length);
    expect(await loadStoredCounts()).toEqual({
      inserted: countsBefore.inserted + report.inserted,
      topLevelCreated: countsBefore.topLevelCreated + report.topLevelCreated,
      childrenCreated: countsBefore.childrenCreated + report.childrenCreated,
    });
    expect(report.skippedDuplicates).toBe(storedRecordList.length);
    expect(readLoggedReportList(logLineList)).toEqual([report]);
  });

  it('logs no report when the commit fails', async () => {
    const userId = await insertUser();
    await getDatabase().pool.query(`
      CREATE FUNCTION refuse_commit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'refused at the commit';
      END $$;
      CREATE CONSTRAINT TRIGGER refuse_commit AFTER INSERT ON transactions
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION refuse_commit();`);

    const { seeding, logLineList } = seedForUser(userId, recordList.slice(0, 1));

    await expect(seeding).rejects.toMatchObject({ query: 'commit' });
    expect(logLineList).toEqual([]);
    expect(await loadStoredCounts()).toEqual({
      inserted: 0,
      topLevelCreated: 0,
      childrenCreated: 0,
    });
  });
});
