import { expect, onTestFinished, vi } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { TestUser } from './auth-client.js';

import { buildTestUser } from './auth-client.js';
import {
  authClient,
  httpClient,
  requirePool,
  startApiWithoutTimer,
  STORED_ON,
} from './fixed-date-api.js';

export interface RuleBody {
  id: string;
  nextDate: string | null;
  status: string;
  categoryId: string;
}

export interface Account {
  user: TestUser;
  cookie: string;
  userId: string;
  categoryId: string;
}

export interface TransactionRow {
  id: string;
  date: string;
  type: string;
  amount: string;
  currency: string;
  categoryId: string;
  note: string;
}

export const RULES_PATH = '/api/v1/recurring-transactions';
export const CATEGORIES_PATH = '/api/v1/transaction-categories';
export const TRANSACTIONS_PATH = '/api/v1/transactions';
export const SUMMARY_PATH =
  '/api/v1/analytics/summary?dateFrom=2026-12-01&dateTo=2026-12-31&currency=UAH';
export const REFUSED_AMOUNT = '13.13';
export const DAILY_FROM_TOMORROW = { interval: 'day', startDate: '2026-12-29' };
const LAST_INDEX = -1;

const { readJson, getJson, postJson, patchJson, deleteJson } = httpClient;

export const createCategory = async (
  cookie: string,
  body: { name: string; type: string; parentId?: string },
): Promise<string> => {
  const category = await readJson<{ id: string }>(await postJson(CATEGORIES_PATH, body, cookie));

  return category.id;
};

export const createAccount = async (suffix: string): Promise<Account> => {
  const user = buildTestUser(suffix);
  const cookie = await authClient.registerAndSignIn(user);
  const { id: userId } = await readJson<{ id: string }>(await getJson('/api/v1/users/me', cookie));
  await requirePool().query(`UPDATE users SET default_currency = 'UAH' WHERE id = $1`, [userId]);
  const parentId = await createCategory(cookie, { name: 'Housing', type: 'expense' });
  const categoryId = await createCategory(cookie, { name: 'Rent', type: 'expense', parentId });

  return { user, cookie, userId, categoryId };
};

export const buildRule = (categoryId: string, change: Record<string, unknown> = {}) => ({
  type: 'expense',
  amount: '15000',
  currency: 'UAH',
  categoryId,
  startDate: '2026-12-28',
  interval: 'month',
  step: 1,
  ...change,
});

export const postRule = async (
  { cookie, categoryId }: Account,
  change: Record<string, unknown> = {},
): Promise<Response> => postJson(RULES_PATH, buildRule(categoryId, change), cookie);

export const createRule = async (
  account: Account,
  change: Record<string, unknown> = {},
): Promise<RuleBody> => {
  const response = await postRule(account, change);
  expect(response.status).toBe(HTTP_STATUS_CODE.Created);

  return readJson<RuleBody>(response);
};

export const readRule = async (cookie: string, id: string): Promise<RuleBody> => {
  const response = await getJson(`${RULES_PATH}/${id}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<RuleBody>(response);
};

export const loadTransactionList = async ({ userId }: Account): Promise<TransactionRow[]> => {
  const { rows } = await requirePool().query<TransactionRow>(
    `SELECT id, date::text, type, amount, currency, category_id AS "categoryId", note
     FROM transactions WHERE user_id = $1 ORDER BY date, id`,
    [userId],
  );

  return rows;
};

export const loadDateList = async (account: Account): Promise<string[]> => {
  const transactionList = await loadTransactionList(account);

  return transactionList.map(({ date }) => date);
};

export const readExpense = async (path: string, cookie: string): Promise<string> => {
  const response = await getJson(path, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
  const { expense } = await readJson<{ expense: string }>(response);

  return expense;
};

const requireTransaction = (transaction: TransactionRow | undefined): TransactionRow => {
  if (!transaction) {
    throw new Error('no transaction was created');
  }

  return transaction;
};

export const loadFirstTransaction = async (account: Account): Promise<TransactionRow> => {
  const [first] = await loadTransactionList(account);

  return requireTransaction(first);
};

export const loadLastTransaction = async (account: Account): Promise<TransactionRow> => {
  const transactionList = await loadTransactionList(account);

  return requireTransaction(transactionList.at(LAST_INDEX));
};

export const loadAmountList = async (account: Account): Promise<string[]> => {
  const transactionList = await loadTransactionList(account);

  return transactionList.map(({ amount }) => amount).toSorted();
};

export const patchTransaction = async (
  cookie: string,
  { id, ...values }: TransactionRow,
  change: Partial<TransactionRow>,
): Promise<TransactionRow> => {
  const response = await patchJson(`${TRANSACTIONS_PATH}/${id}`, { ...values, ...change }, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return { id, ...values, ...change };
};

export const deleteTransaction = async (cookie: string, { id }: TransactionRow): Promise<void> => {
  const response = await deleteJson(`${TRANSACTIONS_PATH}/${id}`, {}, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
};

export const startWithRule = async (
  suffix: string,
  change: Record<string, unknown>,
): Promise<{ account: Account; rule: RuleBody }> => {
  await startApiWithoutTimer(STORED_ON);
  const account = await createAccount(suffix);
  const rule = await createRule(account, change);

  return { account, rule };
};

const stopRefusing = async (): Promise<void> => {
  await requirePool().query(
    'DROP TRIGGER IF EXISTS refuse_row ON transactions; DROP FUNCTION IF EXISTS refuse_row()',
  );
};

export const refuseAmount = async (): Promise<{ stopRefusing: () => Promise<void> }> => {
  await requirePool().query(`
    CREATE FUNCTION refuse_row() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE EXCEPTION 'refused by the test' USING DETAIL = NEW.amount || NEW.note;
    END $$;
    CREATE TRIGGER refuse_row BEFORE INSERT ON transactions
    FOR EACH ROW WHEN (NEW.amount = ${REFUSED_AMOUNT}) EXECUTE FUNCTION refuse_row();`);

  onTestFinished(stopRefusing);

  return { stopRefusing };
};

export const holdRule = async (id: string): Promise<{ release: () => Promise<void> }> => {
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

export const setNow = (moment: string): void => {
  vi.setSystemTime(new Date(moment));
};

export const signInOn = async (moment: string, account: Account): Promise<Account> => {
  setNow(moment);

  return { ...account, cookie: await authClient.signInForCookie(account.user) };
};

export const sendChange = async (
  { cookie, categoryId }: Account,
  id: string,
  change: Record<string, unknown>,
): Promise<Response> => patchJson(`${RULES_PATH}/${id}`, buildRule(categoryId, change), cookie);

export const changeRule = async (
  account: Account,
  id: string,
  change: Record<string, unknown>,
): Promise<RuleBody> => {
  const response = await sendChange(account, id, change);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<RuleBody>(response);
};

export const loadRows = async (
  table: 'transactions' | 'recurring_transactions',
  { userId }: Account,
): Promise<Record<string, unknown>[]> => {
  const { rows } = await requirePool().query<Record<string, unknown>>(
    `SELECT * FROM ${table} WHERE user_id = $1 ORDER BY id`,
    [userId],
  );

  return rows;
};
