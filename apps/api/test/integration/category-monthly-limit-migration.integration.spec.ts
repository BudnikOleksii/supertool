import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runMigrations } from '../../src/database/run-migrations.js';
import { stopIntegrationApp } from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  MIGRATIONS_FOLDER,
  startPostgresContainer,
} from '../helpers/postgres-container.js';
import { runMigrationsBefore } from '../helpers/run-migrations-before.js';

const MONTHLY_LIMIT_MIGRATION_TAG = '0017_category_monthly_limit';

const CATEGORY_COUNT = 4;

const INSERT_CATEGORIES = `
  INSERT INTO users (id, name, email) VALUES ('user', 'User', 'user@example.com');
  INSERT INTO transaction_categories (id, user_id, name, type, parent_id)
  VALUES ('food', 'user', 'Food', 'expense', NULL),
         ('groceries', 'user', 'Groceries', 'expense', 'food'),
         ('salary', 'user', 'Salary', 'income', NULL),
         ('bonus', 'user', 'Bonus', 'income', 'salary');`;

type StoredRow = Record<string, unknown>;

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let rowListBefore: StoredRow[] = [];
let rowListAfter: StoredRow[] = [];

const omitNewColumns = ({
  monthly_limit_amount: _amount,
  monthly_limit_currency: _currency,
  ...row
}: StoredRow): StoredRow => row;

const loadRowList = async (categoryPool: Pool): Promise<StoredRow[]> => {
  const { rows } = await categoryPool.query<{ row: StoredRow }>(
    'SELECT to_jsonb(transaction_categories) AS row FROM transaction_categories ORDER BY id',
  );

  return rows.map(({ row }) => row);
};

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  await runMigrationsBefore({ databaseUrl, tag: MONTHLY_LIMIT_MIGRATION_TAG });
  pool = new Pool({ connectionString: databaseUrl });

  await pool.query(INSERT_CATEGORIES);
  rowListBefore = await loadRowList(pool);
  await runMigrations({ databaseUrl, migrationsFolder: MIGRATIONS_FOLDER });
  rowListAfter = await loadRowList(pool);
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app: undefined, container, poolList: [pool] });
});

describe('the monthly limit after the migration (Testcontainers Postgres)', () => {
  it('is missing in every old category, and nothing else changes', () => {
    expect(rowListBefore).toHaveLength(CATEGORY_COUNT);
    expect(rowListAfter.map(omitNewColumns)).toEqual(rowListBefore);
    expect(rowListAfter.map((row) => row.monthly_limit_amount)).toEqual(
      rowListBefore.map(() => null),
    );
    expect(rowListAfter.map((row) => row.monthly_limit_currency)).toEqual(
      rowListBefore.map(() => null),
    );
  });
});
