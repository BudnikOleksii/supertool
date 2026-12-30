import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { TransactionExportFormat } from '@supertool/config/src/api-limits/transaction-export';
import { TRANSACTION_EXPORT_FORMAT_LIST } from '@supertool/config/src/api-limits/transaction-export';
import { TRANSACTION_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/transaction-search';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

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

const TRANSACTIONS_PATH = '/api/v1/transactions';
const EXPORT_PATH = `${TRANSACTIONS_PATH}/export`;
const CSV_ROW_SEPARATOR = '\r\n';
const CSV_FIELD_SEPARATOR = ',';

interface SessionBody {
  user: { id: string };
}

interface ErrorBody {
  code: string;
  details?: { messages?: string[] };
}

interface ShownTransaction {
  date: string;
  type: string;
  amount: string;
  note: string;
}

interface ExportRow {
  Date: string;
  Type: string;
  Amount: string;
  Note: string;
}

interface Account {
  cookie: string;
  foodId: string;
}

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let app: INestApplication | undefined = undefined;
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { readJson, getJson } = httpClient;
const { signUp, signInForCookie } = createAuthClient(httpClient);

const getPool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }
  return pool;
};

const insertTransactions = async (userId: string): Promise<string> => {
  const foodId = generateId();
  const homeId = generateId();
  const food = {
    userId,
    categoryId: foodId,
    type: 'expense',
    date: '2025-02-10',
    amount: '9.00',
    currency: 'UAH',
  } as const;
  const rowList = [
    { ...food, note: 'Coffee beans', amount: '30.00' },
    { ...food, note: 'morning coffee', amount: '4.50', date: '2025-02-28' },
    { ...food, note: 'Iced COFFEE', amount: '12.00', date: '2025-02-01' },
    { ...food, note: 'Tea' },
    { ...food, note: 'Coffee before the month', date: '2025-01-31' },
    { ...food, note: 'Coffee after the month', date: '2025-03-01' },
    { ...food, note: 'Coffee with the other type', type: 'income' as const },
    { ...food, note: 'Coffee in the other category', categoryId: homeId },
    { ...food, note: '100% off_sale', date: '2024-05-02' },
    { ...food, note: '100 offXsale', date: '2024-05-01' },
  ];
  const database = drizzle(getPool());

  await database.insert(transactionCategories).values([
    { id: foodId, userId, name: 'Food', type: 'expense' },
    { id: homeId, userId, name: 'Home', type: 'expense' },
  ]);
  await database
    .insert(transactions)
    .values(rowList.map((row) => Object.assign(row, { id: generateId() })));

  return foodId;
};

const prepareAccount = async (): Promise<Account> => {
  const user = buildTestUser(`export-search-${generateId()}`);
  const { user: createdUser } = await readJson<SessionBody>(await signUp(user));

  return {
    foodId: await insertTransactions(createdUser.id),
    cookie: await signInForCookie(user),
  };
};

const convertExportRow = (row: ExportRow): ShownTransaction => ({
  date: row.Date,
  type: row.Type.toLowerCase(),
  amount: row.Amount,
  note: row.Note,
});

const parseCsvRow = (row: string): ShownTransaction => {
  const fieldList = row.split(CSV_FIELD_SEPARATOR);
  const entryList = EXPORT_COLUMN_LIST.map((column, index) => [column, fieldList[index]]);

  return convertExportRow(Object.fromEntries(entryList) as ExportRow);
};

const parseCsvExport = (content: string): ShownTransaction[] => {
  const [headerRow, ...rowList] = content.split(CSV_ROW_SEPARATOR);

  expect(headerRow).toBe(EXPORT_COLUMN_LIST.join(CSV_FIELD_SEPARATOR));
  expect(rowList.pop()).toBe('');

  return rowList.map(parseCsvRow);
};

const parseJsonExport = (content: string): ShownTransaction[] =>
  (JSON.parse(content) as ExportRow[]).map(convertExportRow);

const fetchExport = async (
  format: TransactionExportFormat,
  query: string,
  cookie: string,
): Promise<ShownTransaction[]> => {
  const response = await getJson(`${EXPORT_PATH}?format=${format}&${query}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
  const content = await response.text();

  return format === 'csv' ? parseCsvExport(content) : parseJsonExport(content);
};

const fetchList = async (query: string, cookie: string): Promise<ShownTransaction[]> => {
  const response = await getJson(`${TRANSACTIONS_PATH}?${query}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
  const { data } = await readJson<{ data: ShownTransaction[] }>(response);

  return data.map(({ date, type, amount, note }) => ({ date, type, amount, note }));
};

const getNoteList = (transactionList: ShownTransaction[]): string[] =>
  transactionList.map(({ note }) => note);

const buildFilterQuery = ({ foodId }: Account): string =>
  `dateFrom=2025-02-01&dateTo=2025-02-28&type=expense&categoryId=${foodId}&sortBy=amount&sortOrder=asc`;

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

describe.each(TRANSACTION_EXPORT_FORMAT_LIST)(
  'the search of the %s export (Testcontainers Postgres)',
  (format) => {
    it('holds the rows of the list with the same search, filters and sort order', async () => {
      const account = await prepareAccount();
      const query = `${buildFilterQuery(account)}&search=cOfFeE`;

      const exportedList = await fetchExport(format, query, account.cookie);

      expect(getNoteList(exportedList)).toEqual(['morning coffee', 'Iced COFFEE', 'Coffee beans']);
      expect(exportedList).toEqual(await fetchList(query, account.cookie));
    });

    it.each([
      ['a percent sign', '100%25', ['100% off_sale']],
      ['an underscore', 'off_', ['100% off_sale']],
      ['spaces around the text', '%20%20beans%20', ['Coffee beans']],
    ])('reads %s as the list does', async (_name, search, noteList) => {
      const { cookie } = await prepareAccount();
      const query = `search=${search}`;

      const exportedList = await fetchExport(format, query, cookie);

      expect(getNoteList(exportedList)).toEqual(noteList);
      expect(exportedList).toEqual(await fetchList(query, cookie));
    });

    it('holds no row for a search without a match', async () => {
      const { cookie } = await prepareAccount();

      expect(await fetchExport(format, 'search=nothing-like-this', cookie)).toEqual([]);
    });

    it.each([
      ['no search', ''],
      ['an empty search', '&search='],
      ['a search of spaces', '&search=%20%20'],
    ])('holds every row of the other filters with %s', async (_name, searchQuery) => {
      const account = await prepareAccount();

      const exportedList = await fetchExport(
        format,
        `${buildFilterQuery(account)}${searchQuery}`,
        account.cookie,
      );

      expect(getNoteList(exportedList)).toEqual([
        'morning coffee',
        'Tea',
        'Iced COFFEE',
        'Coffee beans',
      ]);
    });

    it.each([
      [
        'is too long',
        `search=${'a'.repeat(TRANSACTION_SEARCH_MAX_LENGTH + 1)}`,
        `search must be shorter than or equal to ${TRANSACTION_SEARCH_MAX_LENGTH} characters`,
      ],
      ['holds U+0000', 'search=a%00b', 'search must not contain the character U+0000'],
      ['is given twice', 'search=a&search=b', 'search must be a string'],
    ])('refuses a search that %s with the messages of the list', async (_name, query, message) => {
      const { cookie } = await prepareAccount();

      const response = await getJson(`${EXPORT_PATH}?format=${format}&${query}`, cookie);
      const listResponse = await getJson(`${TRANSACTIONS_PATH}?${query}`, cookie);
      const body = await readJson<ErrorBody>(response);
      const listBody = await readJson<ErrorBody>(listResponse);

      expect(response.status).toBe(HTTP_STATUS_CODE.BadRequest);
      expect(body.code).toBe(ErrorCode.ValidationError);
      expect(body.details?.messages).toContain(message);
      expect(body.details?.messages).toEqual(listBody.details?.messages);
    });

    it('accepts a search of the maximum length', async () => {
      const { cookie } = await prepareAccount();
      const search = 'a'.repeat(TRANSACTION_SEARCH_MAX_LENGTH);

      expect(await fetchExport(format, `search=${search}`, cookie)).toEqual([]);
    });
  },
);
