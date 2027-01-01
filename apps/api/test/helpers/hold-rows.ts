import type { Pool } from 'pg';

import type { SeedSourceRecord } from '../../src/shared/transaction-import/seed.types.js';

import { generateId } from '../../src/database/generate-id.js';
import { buildImportKeyList } from '../../src/shared/transaction-import/build-import-key.js';

export interface HeldRow {
  commit: () => Promise<void>;
  rollback: () => Promise<void>;
}

const holdRow = async (pool: Pool, query: string, valueList: unknown[]): Promise<HeldRow> => {
  const client = await pool.connect();
  await client.query('BEGIN');
  await client.query(query, valueList);

  const end = async (statement: string): Promise<void> => {
    await client.query(statement);
    client.release();
  };

  return { commit: async () => end('COMMIT'), rollback: async () => end('ROLLBACK') };
};

export const holdCategory = async (
  pool: Pool,
  { userId, name, parentId = null }: { userId: string; name: string; parentId?: string | null },
): Promise<HeldRow> =>
  holdRow(
    pool,
    `INSERT INTO transaction_categories (id, user_id, name, type, parent_id)
     VALUES ($1, $2, $3, 'expense', $4)`,
    [generateId(), userId, name, parentId],
  );

export const holdImportedTransaction = async (
  pool: Pool,
  { userId, categoryId, record }: { userId: string; categoryId: string; record: SeedSourceRecord },
): Promise<HeldRow> => {
  const [importKey] = buildImportKeyList([record]);

  return holdRow(
    pool,
    `INSERT INTO transactions (id, user_id, category_id, type, amount, currency, date, import_key)
     VALUES ($1, $2, $3, 'expense', $4, $5, $6, $7)`,
    [generateId(), userId, categoryId, record.Amount, record.Currency, record.Date, importKey],
  );
};

export const holdRecurringTransaction = async (
  pool: Pool,
  { userId, categoryId }: { userId: string; categoryId: string },
): Promise<HeldRow> =>
  holdRow(
    pool,
    `INSERT INTO recurring_transactions
       (id, user_id, category_id, type, amount, currency, start_date, interval, step)
     VALUES ($1, $2, $3, 'expense', '15.00', 'UAH', '2099-01-01', 'month', 1)`,
    [generateId(), userId, categoryId],
  );

export const holdDeletedDish = async (pool: Pool, dishId: string): Promise<HeldRow> =>
  holdRow(pool, 'DELETE FROM dishes WHERE id = $1', [dishId]);

export const holdPerson = async (pool: Pool, userId: string): Promise<HeldRow> =>
  holdRow(pool, 'SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);

export const holdStoredCategory = async (pool: Pool, categoryId: string): Promise<HeldRow> =>
  holdRow(pool, 'SELECT id FROM transaction_categories WHERE id = $1 FOR NO KEY UPDATE', [
    categoryId,
  ]);
