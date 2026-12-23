import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { parse } from 'csv-parse/sync';
import { drizzle } from 'drizzle-orm/node-postgres';
import { gunzipSync } from 'node:zlib';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { MAX_EXPORT_ROWS } from '@supertool/config/src/api-limits/transaction-export';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import { EXPORT_TRUNCATED_HEADER } from '@supertool/core/src/primitives/http-header/export-truncated-header';

import { generateId } from '../../src/database/generate-id.js';
import { transactionCategories } from '../../src/database/schemas/transaction-categories.js';
import { transactions } from '../../src/database/schemas/transactions.js';
import { EXPORT_COLUMN_LIST } from '../../src/modules/transactions/export/transaction-export-row.js';
import { buildTestUser, createAuthClient } from '../helpers/auth-client.js';
import { createHttpClient } from '../helpers/http-client.js';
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
import { createRawHttpClient } from '../helpers/raw-http-client.js';

const LARGE_DATASET_TRANSACTION_COUNT = 60;
const TRANSACTION_DATE = '2025-02-15';
const TRANSACTION_NOTE = 'Weekly grocery shopping run at the neighbourhood market';
const COMPRESSION_THRESHOLD_BYTES = 1024;
const HEALTH_PATH = '/api/v1/health';
const LARGE_LIST_PATH = '/api/v1/transactions?dateFrom=2025-02-01&dateTo=2025-02-28&limit=100';
const EXPORT_PATH = '/api/v1/transactions/export?format=csv&dateFrom=2025-02-01&dateTo=2025-02-28';
const EXPORT_CONTENT_DISPOSITION = 'attachment; filename="transactions-2025-02-01_2025-02-28.csv"';
const POSITIVE_MAX_AGE_PATTERN = /max-age=[1-9]\d*/u;
const ANALYTICS_SUMMARY_PATH = '/api/v1/analytics/summary?dateFrom=2025-02-01&dateTo=2025-02-28';

interface UserBody {
  id: string;
}

interface SessionBody {
  user: UserBody;
}

interface TransactionListBody {
  data: { id: string }[];
  meta: { total: number };
}

interface SummaryBody {
  income: string;
  expense: string;
}

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { readJson, getJson } = httpClient;
const { rawGet } = createRawHttpClient(() => baseUrl);
const { signUp, signInForCookie } = createAuthClient(httpClient);

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const insertGroceriesCategory = async (userId: string): Promise<string> => {
  const categoryId = generateId();

  await drizzle(getPool())
    .insert(transactionCategories)
    .values({ id: categoryId, userId, name: 'Groceries', type: 'expense' });

  return categoryId;
};

const seedLargeDataset = async (userId: string): Promise<number> => {
  const categoryId = await insertGroceriesCategory(userId);

  const rowList = Array.from({ length: LARGE_DATASET_TRANSACTION_COUNT }, () => ({
    id: generateId(),
    userId,
    categoryId,
    type: 'expense' as const,
    amount: '12.34',
    currency: 'UAH',
    date: TRANSACTION_DATE,
    note: TRANSACTION_NOTE,
  }));

  await drizzle(getPool()).insert(transactions).values(rowList);

  return LARGE_DATASET_TRANSACTION_COUNT;
};

const seedAboveExportCap = async (userId: string): Promise<void> => {
  const categoryId = await insertGroceriesCategory(userId);

  await getPool().query(
    `INSERT INTO transactions (id, user_id, category_id, type, amount, currency, date)
     SELECT $1 || '-' || row_number, $1, $2, 'expense', '12.34', 'UAH', $3::date
     FROM generate_series(1, $4::int) AS row_number`,
    [userId, categoryId, TRANSACTION_DATE, MAX_EXPORT_ROWS + 1],
  );
};

const parseCompressedCsv = (body: Buffer): string[][] =>
  parse(gunzipSync(body).toString('utf8'), { bom: true });

let operatorCookie = '';
let seededTransactionCount = 0;

beforeAll(async () => {
  container = await startPostgresContainer();
  const databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  await runMigrations(databaseUrl);
  pool = new Pool({ connectionString: databaseUrl });
  ({ app, baseUrl } = await bootIntegrationApp());

  const operator = buildTestUser('security-operator');
  const signUpBody = await readJson<SessionBody>(await signUp(operator));
  seededTransactionCount = await seedLargeDataset(signUpBody.user.id);
  operatorCookie = await signInForCookie(operator);
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await stopIntegrationApp({ app, container, poolList: [pool] });
});

describe('security middleware (Testcontainers Postgres)', () => {
  describe('helmet security headers', () => {
    it('sets standard security headers and strips x-powered-by', async () => {
      const response = await rawGet(HEALTH_PATH, {});

      expect(response.statusCode).toBe(HTTP_STATUS_CODE.Ok);
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(response.headers['strict-transport-security']).toMatch(POSITIVE_MAX_AGE_PATTERN);
      expect(response.headers['referrer-policy']).toBe('no-referrer');
      expect(response.headers['x-dns-prefetch-control']).toBe('off');
      expect(response.headers['cross-origin-resource-policy']).toBe('same-origin');
      expect(response.headers['cross-origin-opener-policy']).toBe('same-origin');
      expect(response.headers['x-powered-by']).toBeUndefined();
    });

    it('omits the content-security-policy header (disabled deliberately)', async () => {
      const response = await rawGet(HEALTH_PATH, {});

      expect(response.headers['content-security-policy']).toBeUndefined();
    });
  });

  describe('response compression', () => {
    it('gzip-compresses a large payload when the client accepts gzip', async () => {
      const response = await rawGet(LARGE_LIST_PATH, {
        'Accept-Encoding': 'gzip',
        Cookie: operatorCookie,
      });

      expect(response.statusCode).toBe(HTTP_STATUS_CODE.Ok);
      expect(response.headers['content-encoding']).toBe('gzip');
      expect(response.headers.vary).toContain('Accept-Encoding');

      const decoded = JSON.parse(gunzipSync(response.body).toString('utf8')) as TransactionListBody;
      expect(decoded.data).toHaveLength(seededTransactionCount);
      expect(decoded.meta.total).toBe(seededTransactionCount);
    });

    it('does not compress a below-threshold response even with gzip accepted', async () => {
      const response = await rawGet(HEALTH_PATH, { 'Accept-Encoding': 'gzip' });

      expect(response.statusCode).toBe(HTTP_STATUS_CODE.Ok);
      expect(response.body.byteLength).toBeLessThan(COMPRESSION_THRESHOLD_BYTES);
      expect(response.headers['content-encoding']).toBeUndefined();
      expect(JSON.parse(response.body.toString('utf8'))).toEqual({ status: 'ok', database: 'up' });
    });

    it('does not compress when the client omits accept-encoding', async () => {
      const response = await rawGet(LARGE_LIST_PATH, { Cookie: operatorCookie });

      expect(response.statusCode).toBe(HTTP_STATUS_CODE.Ok);
      expect(response.headers['content-encoding']).toBeUndefined();
      expect(response.body.byteLength).toBeGreaterThan(COMPRESSION_THRESHOLD_BYTES);

      const body = JSON.parse(response.body.toString('utf8')) as TransactionListBody;
      expect(body.data).toHaveLength(seededTransactionCount);
    });

    it('keeps the download filename on a compressed export', async () => {
      const response = await rawGet(EXPORT_PATH, {
        'Accept-Encoding': 'gzip',
        Cookie: operatorCookie,
      });

      expect(response.statusCode).toBe(HTTP_STATUS_CODE.Ok);
      expect(response.headers['content-encoding']).toBe('gzip');
      expect(response.headers['content-disposition']).toBe(EXPORT_CONTENT_DISPOSITION);
      expect(response.headers[EXPORT_TRUNCATED_HEADER.toLowerCase()]).toBeUndefined();

      const [headerRow, ...recordList] = parseCompressedCsv(response.body);
      expect(headerRow).toEqual([...EXPORT_COLUMN_LIST]);
      expect(recordList).toHaveLength(seededTransactionCount);
    });

    it('keeps the truncation header on a compressed export above the row cap', async () => {
      const user = buildTestUser('security-export-cap');
      const signUpBody = await readJson<SessionBody>(await signUp(user));
      await seedAboveExportCap(signUpBody.user.id);

      const response = await rawGet(EXPORT_PATH, {
        'Accept-Encoding': 'gzip',
        Cookie: await signInForCookie(user),
      });

      expect(response.statusCode).toBe(HTTP_STATUS_CODE.Ok);
      expect(response.headers['content-encoding']).toBe('gzip');
      expect(response.headers[EXPORT_TRUNCATED_HEADER.toLowerCase()]).toBe('true');

      const [, ...recordList] = parseCompressedCsv(response.body);
      expect(recordList).toHaveLength(MAX_EXPORT_ROWS);
    });
  });

  describe('representative flows through the middleware chain', () => {
    it('authenticates and reads the transactions list correctly after compression', async () => {
      const response = await getJson(LARGE_LIST_PATH, operatorCookie);
      const body = await readJson<TransactionListBody>(response);

      expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
      expect(body.data).toHaveLength(seededTransactionCount);
    });

    it('serves an analytics summary through the middleware chain', async () => {
      const response = await getJson(ANALYTICS_SUMMARY_PATH, operatorCookie);
      const body = await readJson<SummaryBody>(response);

      expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
      expect(body.expense).toBeDefined();
      expect(body.income).toBeDefined();
    });

    it('rejects the transactions list without a session', async () => {
      const response = await getJson(LARGE_LIST_PATH);

      expect(response.status).toBe(HTTP_STATUS_CODE.Unauthorized);
    });
  });
});
