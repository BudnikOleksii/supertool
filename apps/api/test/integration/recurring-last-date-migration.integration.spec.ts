import type { StartedTestContainer } from 'testcontainers';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { RecurrenceRule } from '../../src/modules/recurring-transactions/find-next-recurring-date.js';

import { runMigrations } from '../../src/database/run-migrations.js';
import { findLastRecurringDate } from '../../src/modules/recurring-transactions/find-next-recurring-date.js';
import { stopIntegrationApp } from '../helpers/integration-app.js';
import {
  BOOT_TIMEOUT_MS,
  buildDatabaseUrl,
  MIGRATIONS_FOLDER,
  startPostgresContainer,
} from '../helpers/postgres-container.js';
import { runMigrationsBefore } from '../helpers/run-migrations-before.js';

const LAST_DATE_MIGRATION_TAG = '0011_recurring_pause_and_last_date';

const CASE_GROUP_LIST: (Omit<RecurrenceRule, 'endDate'> & { endDateList: (string | null)[] })[] = [
  {
    interval: 'day',
    step: 1,
    startDate: '2027-01-01',
    endDateList: [null, '2027-01-01', '2027-01-10'],
  },
  {
    interval: 'day',
    step: 3,
    startDate: '2027-01-01',
    endDateList: ['2027-01-09', '2027-01-10', '2027-01-11'],
  },
  {
    interval: 'week',
    step: 2,
    startDate: '2026-12-21',
    endDateList: ['2027-01-03', '2027-01-04', '2027-01-10'],
  },
  {
    interval: 'month',
    step: 1,
    startDate: '2027-01-31',
    endDateList: ['2027-01-31', '2027-02-27', '2027-02-28', '2027-03-30', '2027-03-31'],
  },
  {
    interval: 'month',
    step: 5,
    startDate: '2026-11-30',
    endDateList: ['2027-04-29', '2027-04-30', '2028-02-28', '2028-02-29'],
  },
  {
    interval: 'year',
    step: 1,
    startDate: '2028-02-29',
    endDateList: ['2029-02-27', '2029-02-28', '2029-12-31'],
  },
  {
    interval: 'year',
    step: 2,
    startDate: '2028-02-29',
    endDateList: ['2032-02-28', '2033-01-01'],
  },
];

const CASE_LIST: RecurrenceRule[] = CASE_GROUP_LIST.flatMap(
  ({ interval, step, startDate, endDateList }) =>
    endDateList.map((endDate) => ({ interval, step, startDate, endDate })),
);

const ID_LENGTH = 2;

interface StoredRow extends Record<string, unknown> {
  id: string;
}

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let rowListBefore: StoredRow[] = [];
let rowListAfter: StoredRow[] = [];

const omitNewColumns = ({
  last_date: _lastDate,
  is_paused: _isPaused,
  ...row
}: StoredRow): Record<string, unknown> => row;

const requirePool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }

  return pool;
};

const loadRowList = async (): Promise<StoredRow[]> => {
  const { rows } = await requirePool().query<{ row: StoredRow }>(
    'SELECT to_jsonb(recurring_transactions) AS row FROM recurring_transactions ORDER BY id',
  );

  return rows.map(({ row }) => row);
};

const getCaseId = (index: number): string => `rule-${String(index).padStart(ID_LENGTH, '0')}`;

const insertRules = async (): Promise<void> => {
  await requirePool().query(`
    INSERT INTO users (id, name, email) VALUES ('user', 'User', 'user@example.com');
    INSERT INTO transaction_categories (id, user_id, name, type)
    VALUES ('category', 'user', 'Rent', 'expense');`);

  await Promise.all(
    CASE_LIST.map(async ({ startDate, interval, step, endDate }, index) =>
      requirePool().query(
        `INSERT INTO recurring_transactions
           (id, user_id, category_id, type, amount, currency, note, start_date, interval, step,
            end_date, last_created_date, updated_at)
         VALUES ($1, 'user', 'category', 'expense', '10.00', 'UAH', 'note', $2, $3, $4, $5, $2,
            '2027-01-01T00:00:00Z')`,
        [getCaseId(index), startDate, interval, step, endDate],
      ),
    ),
  );
};

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  await runMigrationsBefore({ databaseUrl, tag: LAST_DATE_MIGRATION_TAG });
  pool = new Pool({ connectionString: databaseUrl });

  await insertRules();
  rowListBefore = await loadRowList();
  await runMigrations({ databaseUrl, migrationsFolder: MIGRATIONS_FOLDER });
  rowListAfter = await loadRowList();
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app: undefined, container, poolList: [pool] });
});

describe('the last date after the migration (Testcontainers Postgres)', () => {
  it('is the one that the code calculates, and nothing else changes', () => {
    expect(rowListBefore).toHaveLength(CASE_LIST.length);
    expect(rowListAfter.map((row) => row.last_date)).toEqual(CASE_LIST.map(findLastRecurringDate));
    expect(rowListAfter.every((row) => row.is_paused === false)).toBe(true);
    expect(rowListAfter.map(omitNewColumns)).toEqual(rowListBefore);
  });

  it.each([
    ['no last date', 'NULL'],
    ['a last date after the end date', `'2027-01-11'`],
    ['a last date before the start date', `'2026-12-31'`],
  ])('refuses a rule with an end date and %s', async (_name, lastDate) => {
    await expect(
      requirePool().query(
        `UPDATE recurring_transactions SET last_date = ${lastDate} WHERE id = '${getCaseId(1)}'`,
      ),
    ).rejects.toMatchObject({ constraint: 'recurring_transactions_last_date' });
  });

  it('refuses a last date without an end date', async () => {
    await expect(
      requirePool().query(
        `UPDATE recurring_transactions SET last_date = start_date WHERE id = '${getCaseId(0)}'`,
      ),
    ).rejects.toMatchObject({ constraint: 'recurring_transactions_last_date' });
  });
});
