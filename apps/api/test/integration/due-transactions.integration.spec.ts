import type { INestApplication } from '@nestjs/common';
import type { StartedTestContainer } from 'testcontainers';

import { drizzle } from 'drizzle-orm/node-postgres';
import { Logger } from 'nestjs-pino';
import { Pool } from 'pg';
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

import type { Env } from '../../src/app/env.schema.js';
import type { TestUser } from '../helpers/auth-client.js';

import { AnalyticsCacheService } from '../../src/modules/analytics/analytics-cache.service.js';
import { DueTransactionsService } from '../../src/modules/recurring-transactions/due-transactions.service.js';
import { RecurringTransactionDatesService } from '../../src/modules/recurring-transactions/recurring-transaction-dates.service.js';
import { RecurringTransactionsRepository } from '../../src/modules/recurring-transactions/recurring-transactions.repository.js';
import { buildTestUser, createAuthClient } from '../helpers/auth-client.js';
import { endPool } from '../helpers/end-pool.js';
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
import {
  waitForBlockedConnections,
  waitUntilFound,
} from '../helpers/wait-for-blocked-connections.js';

interface RuleBody {
  id: string;
  nextDate: string | null;
  categoryId: string;
}

interface Account {
  user: TestUser;
  cookie: string;
  userId: string;
  categoryId: string;
}

interface TransactionRow {
  id: string;
  date: string;
  type: string;
  amount: string;
  currency: string;
  categoryId: string;
  note: string;
}

const TEST_TIMEOUT_MS = 60_000;
const CLOSED_CONNECTION_DEADLINE_MS = 3000;
const STORED_ON = '2026-12-28T10:00:00Z';
const RULES_PATH = '/api/v1/recurring-transactions';
const CATEGORIES_PATH = '/api/v1/transaction-categories';
const TRANSACTIONS_PATH = '/api/v1/transactions';
const SUMMARY_PATH = '/api/v1/analytics/summary?dateFrom=2026-12-01&dateTo=2026-12-31&currency=UAH';
const TEST_APPLICATION_NAME = 'due-transactions-spec';
const REFUSED_AMOUNT = '13.13';
const SECRET_NOTE = 'secret note';
const HELD_LOCK_ID = 371;
const LAST_INDEX = -1;
const BLOCKED_PAIR_COUNT = 2;
const TIME_ZONE = 'Europe/Kyiv';
const DAILY_FROM_TOMORROW = { interval: 'day', startDate: '2026-12-29' };

let container: StartedTestContainer | undefined = undefined;
let pool: Pool | undefined = undefined;
let app: INestApplication | undefined = undefined;
let databaseUrl = '';
let baseUrl = '';

const httpClient = createHttpClient(() => baseUrl);
const { readJson, getJson, postJson, patchJson, deleteJson } = httpClient;
const { registerAndSignIn, signInForCookie } = createAuthClient(httpClient);

const fixDate = (): void => {
  vi.useFakeTimers({ now: new Date(STORED_ON), toFake: ['Date'] });
};

const requirePool = (): Pool => {
  if (!pool) {
    throw new Error('Postgres pool is not initialised');
  }

  return pool;
};

const requireApp = (): INestApplication => {
  if (!app) {
    throw new Error('the app is not booted');
  }

  return app;
};

const stopApi = async (): Promise<void> => {
  await app?.close();
  app = undefined;
};

const startApi = async (moment: string): Promise<void> => {
  await stopApi();
  vi.resetModules();
  vi.setSystemTime(new Date(moment));
  ({ app, baseUrl } = await bootIntegrationApp());
};

const stopTimerOfApi = async (): Promise<void> => {
  const { DueTransactionsScheduler } =
    await import('../../src/modules/recurring-transactions/due-transactions.scheduler.js');

  await requireApp().get(DueTransactionsScheduler).beforeApplicationShutdown();
};

const startApiWithoutTimer = async (moment: string): Promise<void> => {
  await startApi(moment);
  await stopTimerOfApi();
};

const runCheckOf = async (service: DueTransactionsService, moment: string): Promise<void> =>
  service.createDueTransactions({ now: new Date(moment), signal: new AbortController().signal });

const runCheck = async (moment: string): Promise<void> => {
  const booted =
    await import('../../src/modules/recurring-transactions/due-transactions.service.js');

  await runCheckOf(requireApp().get(booted.DueTransactionsService), moment);
};

const createCategory = async (
  cookie: string,
  body: { name: string; type: string; parentId?: string },
): Promise<string> => {
  const category = await readJson<{ id: string }>(await postJson(CATEGORIES_PATH, body, cookie));

  return category.id;
};

const createAccount = async (suffix: string): Promise<Account> => {
  const user = buildTestUser(suffix);
  const cookie = await registerAndSignIn(user);
  const { id: userId } = await readJson<{ id: string }>(await getJson('/api/v1/users/me', cookie));
  await requirePool().query(`UPDATE users SET default_currency = 'UAH' WHERE id = $1`, [userId]);
  const parentId = await createCategory(cookie, { name: 'Housing', type: 'expense' });
  const categoryId = await createCategory(cookie, { name: 'Rent', type: 'expense', parentId });

  return { user, cookie, userId, categoryId };
};

const postRule = async (
  { cookie, categoryId }: Account,
  change: Record<string, unknown> = {},
): Promise<Response> =>
  postJson(
    RULES_PATH,
    {
      type: 'expense',
      amount: '15000',
      currency: 'UAH',
      categoryId,
      startDate: '2026-12-28',
      interval: 'month',
      step: 1,
      ...change,
    },
    cookie,
  );

const createRule = async (
  account: Account,
  change: Record<string, unknown> = {},
): Promise<RuleBody> => {
  const response = await postRule(account, change);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);

  return readJson<RuleBody>(response);
};

const readRule = async (cookie: string, id: string): Promise<RuleBody> => {
  const response = await getJson(`${RULES_PATH}/${id}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<RuleBody>(response);
};

const loadTransactionList = async ({ userId }: Account): Promise<TransactionRow[]> => {
  const { rows } = await requirePool().query<TransactionRow>(
    `SELECT id, date::text, type, amount, currency, category_id AS "categoryId", note
     FROM transactions WHERE user_id = $1 ORDER BY date, id`,
    [userId],
  );

  return rows;
};

const loadDateList = async (account: Account): Promise<string[]> => {
  const transactionList = await loadTransactionList(account);

  return transactionList.map(({ date }) => date);
};

const countRules = async ({ userId }: Account): Promise<number> => {
  const { rows } = await requirePool().query<{ count: number }>(
    'SELECT count(*)::int AS count FROM recurring_transactions WHERE user_id = $1',
    [userId],
  );

  return rows[0]?.count ?? 0;
};

const readExpense = async (path: string, cookie: string): Promise<string> => {
  const response = await getJson(path, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
  const { expense } = await readJson<{ expense: string }>(response);

  return expense;
};

const insertRuleOfFirstStory = async (
  { userId, categoryId }: Account,
  createdAt: string,
): Promise<void> => {
  await requirePool().query(
    `INSERT INTO recurring_transactions
       (id, user_id, category_id, type, amount, currency, start_date, interval, step, created_at)
     VALUES ($1, $1, $2, 'expense', '10.00', 'UAH', '2026-01-01', 'day', 1, $3)`,
    [userId, categoryId, createdAt],
  );
};

const requireTransaction = (transaction: TransactionRow | undefined): TransactionRow => {
  if (!transaction) {
    throw new Error('no transaction was created');
  }

  return transaction;
};

const loadFirstTransaction = async (account: Account): Promise<TransactionRow> => {
  const [first] = await loadTransactionList(account);

  return requireTransaction(first);
};

const loadLastTransaction = async (account: Account): Promise<TransactionRow> => {
  const transactionList = await loadTransactionList(account);

  return requireTransaction(transactionList.at(LAST_INDEX));
};

const loadAmountList = async (account: Account): Promise<string[]> => {
  const transactionList = await loadTransactionList(account);

  return transactionList.map(({ amount }) => amount).toSorted();
};

const patchTransaction = async (
  cookie: string,
  { id, ...values }: TransactionRow,
  change: Partial<TransactionRow>,
): Promise<TransactionRow> => {
  const response = await patchJson(`${TRANSACTIONS_PATH}/${id}`, { ...values, ...change }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return { id, ...values, ...change };
};

const deleteTransaction = async (cookie: string, { id }: TransactionRow): Promise<void> => {
  const response = await deleteJson(`${TRANSACTIONS_PATH}/${id}`, {}, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
};

const startWithRule = async (
  suffix: string,
  change: Record<string, unknown>,
): Promise<{ account: Account; rule: RuleBody }> => {
  await startApiWithoutTimer(STORED_ON);
  const account = await createAccount(suffix);
  const rule = await createRule(account, change);

  return { account, rule };
};

const startWithFailingRule = async (
  suffix: string,
): Promise<{ account: Account; failingRule: RuleBody }> => {
  const { account } = await startWithRule(suffix, { ...DAILY_FROM_TOMORROW, amount: '1.00' });
  const failingRule = await createRule(account, {
    ...DAILY_FROM_TOMORROW,
    amount: REFUSED_AMOUNT,
    note: SECRET_NOTE,
  });
  await createRule(account, { ...DAILY_FROM_TOMORROW, amount: '3.00' });

  return { account, failingRule };
};

const deleteCategory = async (
  { cookie, categoryId }: Account,
  targetId: string,
): Promise<number> => {
  const response = await deleteJson(
    `${CATEGORIES_PATH}/${categoryId}`,
    { reassignTransactionsToCategoryId: targetId },
    cookie,
  );

  return response.status;
};

const spyOnErrorLog = () => vi.spyOn(requireApp().get(Logger), 'error');

const refuseAmount = async (): Promise<{ stopRefusing: () => Promise<void> }> => {
  await requirePool().query(`
    CREATE FUNCTION refuse_row() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'refused by the test' USING DETAIL = NEW.amount || NEW.note;
    END $$;
    CREATE TRIGGER refuse_row BEFORE INSERT ON transactions
    FOR EACH ROW WHEN (NEW.amount = ${REFUSED_AMOUNT}) EXECUTE FUNCTION refuse_row();`);

  const stopRefusing = async (): Promise<void> => {
    await requirePool().query(
      'DROP TRIGGER IF EXISTS refuse_row ON transactions; DROP FUNCTION IF EXISTS refuse_row()',
    );
  };
  onTestFinished(stopRefusing);

  return { stopRefusing };
};

const holdJobAfterInsert = async (): Promise<{ release: () => Promise<void> }> => {
  await requirePool().query(`
    CREATE FUNCTION hold_job() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      PERFORM pg_advisory_xact_lock(${HELD_LOCK_ID});
      RETURN NEW;
    END $$;
    CREATE TRIGGER hold_job BEFORE UPDATE OF last_created_date ON recurring_transactions
    FOR EACH ROW EXECUTE FUNCTION hold_job();`);
  const client = await requirePool().connect();
  await client.query(`SELECT pg_advisory_lock(${HELD_LOCK_ID})`);
  onTestFinished(async () => {
    await requirePool().query(
      'DROP TRIGGER hold_job ON recurring_transactions; DROP FUNCTION hold_job()',
    );
  });

  return {
    release: async () => {
      await client.query(`SELECT pg_advisory_unlock(${HELD_LOCK_ID})`);
      client.release();
    },
  };
};

const terminateBlockedConnection = async (): Promise<void> => {
  const [pid] = await waitForBlockedConnections(requirePool(), 1);
  await requirePool().query('SELECT pg_terminate_backend($1)', [pid]);
};

const holdRule = async (id: string): Promise<{ release: () => Promise<void> }> => {
  const client = await requirePool().connect();
  await client.query('BEGIN');
  await client.query('SELECT id FROM recurring_transactions WHERE id = $1 FOR UPDATE', [id]);

  return {
    release: async () => {
      await client.query('ROLLBACK');
      client.release();
    },
  };
};

const createProcessService = (): DueTransactionsService => {
  const processPool = new Pool({ connectionString: databaseUrl });
  onTestFinished(async () => endPool(processPool));
  const datesService = new RecurringTransactionDatesService(
    new RecurringTransactionsRepository(drizzle(processPool)),
    new AnalyticsCacheService(),
    { APP_TIME_ZONE: TIME_ZONE } as unknown as Env,
  );

  return new DueTransactionsService(datesService, requireApp().get(Logger));
};

const countConnectionsOfApi = async (): Promise<number> => {
  const { rows } = await requirePool().query<{ count: number }>(
    `SELECT count(*)::int AS count FROM pg_stat_activity
     WHERE datname = current_database() AND application_name <> $1`,
    [TEST_APPLICATION_NAME],
  );

  return rows[0]?.count ?? 0;
};

beforeAll(async () => {
  container = await startPostgresContainer();
  databaseUrl = buildDatabaseUrl(container);
  configureTestEnvironment(databaseUrl);
  process.env.APP_TIME_ZONE = TIME_ZONE;
  await runMigrations(databaseUrl);
  pool = new Pool({ connectionString: databaseUrl, application_name: TEST_APPLICATION_NAME });
  fixDate();
}, BOOT_TIMEOUT_MS);

beforeEach(async () => {
  await requirePool().query('DELETE FROM recurring_transactions');
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  vi.useRealTimers();
  await stopIntegrationApp({ app, container, poolList: [pool] });
});

describe('storing a rule whose date is today', { timeout: TEST_TIMEOUT_MS }, () => {
  beforeEach(async () => startApi(STORED_ON));

  it.each([
    [undefined, '2027-01-28'],
    ['2026-12-28', null],
  ])('creates today once with the end date %s', async (endDate, nextDate) => {
    const account = await createAccount(`due-today-${endDate ?? 'open'}`);

    const rule = await createRule(account, { startDate: '2020-12-28', endDate });

    expect(rule.nextDate).toBe(nextDate);
    expect(await loadDateList(account)).toEqual(['2026-12-28']);
    expect(await readRule(account.cookie, rule.id)).toEqual(rule);
  });

  it('stores neither the rule nor a transaction when the transaction is refused', async () => {
    const account = await createAccount('due-today-refused');
    await refuseAmount();

    const response = await postRule(account, { amount: REFUSED_AMOUNT });

    expect(response.status).toBe(HTTP_STATUS_CODE.InternalServerError);
    expect(await countRules(account)).toBe(0);
    expect(await loadDateList(account)).toEqual([]);
  });

  it('shows the transaction on the next read of the dashboard', async () => {
    const account = await createAccount('due-today-summary');
    expect(await readExpense(SUMMARY_PATH, account.cookie)).toBe('0.00');

    await createRule(account);

    expect(await readExpense(SUMMARY_PATH, account.cookie)).toBe('15000.00');
  });
});

describe('missed dates at the start of the API', { timeout: TEST_TIMEOUT_MS }, () => {
  it('creates each missed date of a rule from the 31st once, with the values of the rule', async () => {
    await startApi('2027-01-31T10:00:00Z');
    const account = await createAccount('due-missed');
    const { id } = await createRule(account, { startDate: '2027-01-31', note: 'Flat' });

    await startApi('2027-04-01T10:00:00Z');

    const transactionList = await loadTransactionList(account);
    expect(transactionList).toEqual(
      ['2027-01-31', '2027-02-28', '2027-03-31'].map((date) => ({
        id: expect.any(String),
        date,
        type: 'expense',
        amount: '15000.00',
        currency: 'UAH',
        categoryId: account.categoryId,
        note: 'Flat',
      })),
    );
    const cookie = await signInForCookie(account.user);
    expect(await readRule(cookie, id)).toMatchObject({ nextDate: '2027-04-30' });

    await startApi('2027-04-01T20:00:00Z');

    expect(await loadTransactionList(account)).toEqual(transactionList);
  });

  it('creates nothing for the time before the rule was stored', async () => {
    await startApi(STORED_ON);
    const account = await createAccount('due-old-start');
    await createRule(account, { startDate: '2020-01-05' });
    expect(await loadDateList(account)).toEqual([]);

    await startApi('2027-01-04T10:00:00Z');
    expect(await loadDateList(account)).toEqual([]);

    await startApi('2027-01-06T10:00:00Z');
    expect(await loadDateList(account)).toEqual(['2027-01-05']);
  });

  it.each([
    ['2026-12-28T10:00:00Z', ['2026-12-28', '2026-12-29', '2026-12-30']],
    ['2026-12-28T22:30:00Z', ['2026-12-29', '2026-12-30']],
  ])(
    'counts a rule without a created date from its day in Kyiv (%s)',
    async (createdAt, dateList) => {
      await startApi(STORED_ON);
      const account = await createAccount(`due-first-story-${dateList.length}`);
      await insertRuleOfFirstStory(account, createdAt);

      await startApi('2026-12-30T10:00:00Z');

      expect(await loadDateList(account)).toEqual(dateList);
    },
  );
});

describe('each date exactly once', { timeout: TEST_TIMEOUT_MS }, () => {
  it('leaves nothing when the connection ends in the middle, and the process survives', async () => {
    const { account, rule } = await startWithRule('due-interrupted', DAILY_FROM_TOMORROW);
    const logError = spyOnErrorLog();
    const { release } = await holdJobAfterInsert();

    await Promise.all([
      runCheck('2026-12-30T10:00:00Z'),
      terminateBlockedConnection().finally(release),
    ]);

    expect(logError.mock.calls).toEqual([
      [expect.objectContaining({ ruleId: rule.id }), expect.any(String)],
    ]);
    expect(await getJson('/api/v1/health')).toMatchObject({ status: HTTP_STATUS_CODE.Ok });
    expect(await loadDateList(account)).toEqual([]);

    await runCheck('2026-12-30T10:01:00Z');
    expect(await loadDateList(account)).toEqual(['2026-12-29', '2026-12-30']);
  });

  it('creates three missed dates once when two processes work at the same moment', async () => {
    const { account, rule } = await startWithRule('due-two-processes', DAILY_FROM_TOMORROW);
    const serviceList = [createProcessService(), createProcessService()];
    const { release } = await holdRule(rule.id);

    await Promise.all([
      ...serviceList.map(async (service) => runCheckOf(service, '2026-12-31T10:00:00Z')),
      waitForBlockedConnections(requirePool(), BLOCKED_PAIR_COUNT).finally(release),
    ]);

    expect(await loadDateList(account)).toEqual(['2026-12-29', '2026-12-30', '2026-12-31']);
  });

  it('does not create a changed or a deleted transaction again', async () => {
    const { account, rule } = await startWithRule('due-changed', { interval: 'day' });
    await runCheck('2026-12-29T10:00:00Z');
    const ruleBefore = await readRule(account.cookie, rule.id);
    const [first, second] = await Promise.all([
      loadFirstTransaction(account),
      loadLastTransaction(account),
    ]);

    const changed = await patchTransaction(account.cookie, first, {
      amount: '1.00',
      date: '2026-12-01',
    });
    await deleteTransaction(account.cookie, second);
    expect(await readRule(account.cookie, rule.id)).toEqual(ruleBefore);

    await runCheck('2026-12-29T11:00:00Z');
    await startApi('2026-12-29T12:00:00Z');
    expect(await loadTransactionList(account)).toEqual([changed]);
  });
});

describe('a created transaction is an ordinary one', { timeout: TEST_TIMEOUT_MS }, () => {
  it('is on the next read of the dashboard that was read before', async () => {
    const { account } = await startWithRule('due-dashboard', DAILY_FROM_TOMORROW);
    expect(await readExpense(SUMMARY_PATH, account.cookie)).toBe('0.00');

    await runCheck('2026-12-29T10:00:00Z');

    expect(await readExpense(SUMMARY_PATH, account.cookie)).toBe('15000.00');
  });

  it('is in the list and in the export, and can be changed and deleted', async () => {
    const { account } = await startWithRule('due-ordinary', {
      ...DAILY_FROM_TOMORROW,
      note: 'Flat by rule',
    });
    await runCheck('2026-12-29T10:00:00Z');
    const created = await loadFirstTransaction(account);

    const listResponse = await getJson(TRANSACTIONS_PATH, account.cookie);
    expect(await readJson(listResponse)).toMatchObject({
      data: [{ id: created.id, date: '2026-12-29', note: 'Flat by rule' }],
    });
    const csvResponse = await getJson(`${TRANSACTIONS_PATH}/export?format=csv`, account.cookie);
    expect(await csvResponse.text()).toContain('Flat by rule');

    await patchTransaction(account.cookie, created, { amount: '20.00' });
    await deleteTransaction(account.cookie, created);
    expect(await loadTransactionList(account)).toEqual([]);
  });

  it('moves with its rule when the category is deleted during the creation', async () => {
    const { account, rule } = await startWithRule('due-category-delete', DAILY_FROM_TOMORROW);
    const targetId = await createCategory(account.cookie, { name: 'Flat', type: 'expense' });
    const { release } = await holdJobAfterInsert();

    const checking = runCheck('2026-12-29T10:00:00Z');
    await waitForBlockedConnections(requirePool(), 1);
    const working = Promise.all([deleteCategory(account, targetId), checking]);
    await waitForBlockedConnections(requirePool(), BLOCKED_PAIR_COUNT).finally(release);

    expect(await working).toEqual([HTTP_STATUS_CODE.NoContent, undefined]);
    expect(await loadTransactionList(account)).toMatchObject([
      { date: '2026-12-29', categoryId: targetId },
    ]);
    expect(await readRule(account.cookie, rule.id)).toMatchObject({ categoryId: targetId });
  });
});

describe('a rule that fails', { timeout: TEST_TIMEOUT_MS }, () => {
  it('leaves the others done, and its id without its values in the log', async () => {
    const { account, failingRule } = await startWithFailingRule('due-one-fails');
    const logError = spyOnErrorLog();
    await refuseAmount();

    await runCheck('2026-12-29T10:00:00Z');

    expect(await loadAmountList(account)).toEqual(['1.00', '3.00']);
    expect(await readRule(account.cookie, failingRule.id)).toEqual({
      ...failingRule,
      nextDate: '2026-12-29',
    });
    expect(logError.mock.calls).toEqual([
      [
        {
          ruleId: failingRule.id,
          err: expect.objectContaining({ message: 'refused by the test' }),
        },
        expect.any(String),
      ],
    ]);
    expect(JSON.stringify(logError.mock.calls)).not.toContain(REFUSED_AMOUNT);
    expect(JSON.stringify(logError.mock.calls)).not.toContain(SECRET_NOTE);
  });

  it('gets its transaction once at the next check without the cause', async () => {
    const { account } = await startWithFailingRule('due-fails-once');
    const { stopRefusing } = await refuseAmount();
    await runCheck('2026-12-29T10:00:00Z');

    await stopRefusing();
    await runCheck('2026-12-29T10:01:00Z');
    await runCheck('2026-12-29T10:02:00Z');

    expect(await loadAmountList(account)).toEqual(['1.00', REFUSED_AMOUNT, '3.00']);
  });
});

describe('the stop of the API', { timeout: TEST_TIMEOUT_MS }, () => {
  it('leaves no database connection open', async () => {
    await startApi(STORED_ON);
    await createAccount('due-stop');
    expect(await countConnectionsOfApi()).toBeGreaterThan(0);

    await stopApi();
    vi.useRealTimers();
    onTestFinished(fixDate);

    await waitUntilFound({
      description: 'the connections of the API to end before their idle timeout of 10 seconds',
      deadlineMs: CLOSED_CONNECTION_DEADLINE_MS,
      read: async () => {
        const connectionCount = await countConnectionsOfApi();

        return connectionCount === 0 ? true : undefined;
      },
    });
  });
});
