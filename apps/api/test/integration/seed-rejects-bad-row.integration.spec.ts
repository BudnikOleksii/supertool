import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { SeedDataDir } from '../helpers/seed-data-dir.js';

import { VALID_IMPORT_ROW, WRONG_FIELD_ROW_LIST } from '../helpers/import-rows.js';
import { configureTestEnvironment, stopIntegrationApp } from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  runMigrations,
  startPostgresContainer,
} from '../helpers/postgres-container.js';
import { createSeedDataDir } from '../helpers/seed-data-dir.js';

type RunSeed = (options: { databaseUrl: string; dataDir: string }) => Promise<void>;

const EMPTY_TABLES = { users: 0, accounts: 0, categories: 0, transactions: 0 };
const SEEDED_TABLES = { users: 1, accounts: 1, categories: 2, transactions: 1 };

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let authDatabasePool: Pool | undefined = undefined;
let databaseUrl = '';
let runSeed: RunSeed = () => Promise.reject(new Error('seed module not loaded'));
let seedDataDir: SeedDataDir | undefined = undefined;

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const seedRows = async (rowList: unknown[]): Promise<void> => {
  seedDataDir = await createSeedDataDir(rowList);
  await runSeed({ databaseUrl, dataDir: seedDataDir.dataDir });
};

const loadTableCounts = async (): Promise<unknown> => {
  const { rows } = await getPool().query(
    `SELECT (SELECT COUNT(*)::int FROM users) AS users,
            (SELECT COUNT(*)::int FROM accounts) AS accounts,
            (SELECT COUNT(*)::int FROM transaction_categories) AS categories,
            (SELECT COUNT(*)::int FROM transactions) AS transactions`,
  );

  return rows[0];
};

beforeAll(async () => {
  container = await startPostgresContainer();
  databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrations(databaseUrl);

  ({ runSeed } = await import('../../src/database/run-seed.js'));
  ({ authDatabasePool } = await import('../../src/auth/auth.js'));
  pool = new Pool({ connectionString: databaseUrl });
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ container, poolList: [pool, authDatabasePool] });
});

beforeEach(async () => {
  await getPool().query('TRUNCATE TABLE users CASCADE');
});

afterEach(async () => {
  await seedDataDir?.remove();
  seedDataDir = undefined;
});

describe('a seed file with a wrong row', () => {
  it.each(WRONG_FIELD_ROW_LIST)(
    'is refused for $label before the first write',
    async ({ row, error }) => {
      const seeding = seedRows([VALID_IMPORT_ROW, row]);

      await expect(seeding).rejects.toThrow(`Row 2: ${error}`);
      expect(await loadTableCounts()).toEqual(EMPTY_TABLES);
    },
  );

  it('is stored after the wrong row is removed', async () => {
    await seedRows([VALID_IMPORT_ROW]);

    expect(await loadTableCounts()).toEqual(SEEDED_TABLES);
  });
});
