import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { Account, RuleBody } from '../helpers/recurring-rules.js';

import {
  authClient,
  httpClient,
  requirePool,
  runCheck,
  startDatabase,
  stopDatabase,
} from '../helpers/fixed-date-api.js';
import { BOOT_TIMEOUT_MS } from '../helpers/postgres-container.js';
import {
  buildRule,
  createCategory,
  createRule,
  DAILY_FROM_TOMORROW,
  deleteTransaction,
  holdRule,
  loadDateList,
  loadFirstTransaction,
  loadTransactionList,
  patchTransaction,
  readExpense,
  readRule,
  REFUSED_AMOUNT,
  refuseAmount,
  RULES_PATH,
  startWithRule,
  SUMMARY_PATH,
} from '../helpers/recurring-rules.js';
import { waitForBlockedConnections } from '../helpers/wait-for-blocked-connections.js';

interface RequestCase {
  name: string;
  status: number;
  dateList: string[];
  leftRuleCount: number;
  send: (account: Account, ruleList: RuleBody[]) => Promise<Response>;
}

const TEST_TIMEOUT_MS = 60_000;
const BLOCKED_PAIR_COUNT = 2;
const SECOND_INDEX = 1;
const NEXT_DAY = '2026-12-29T10:00:00Z';
const TWO_DAYS_LATER = '2026-12-30T10:00:00Z';
const DAILY_BEFORE_TODAY = { interval: 'day', startDate: '2026-12-20' };
const CHANGED_VALUES = {
  type: 'income',
  amount: '20.00',
  currency: 'USD',
  note: 'new',
  startDate: '2099-01-05',
  interval: 'week',
  step: 2,
  endDate: '2099-12-05',
};
const OLD_DATE_LIST = ['2026-12-29', '2026-12-30'];

const { readJson, getJson, postJson, patchJson, deleteJson } = httpClient;

const setNow = (moment: string): void => {
  vi.setSystemTime(new Date(moment));
};

const signInOn = async (moment: string, account: Account): Promise<Account> => {
  setNow(moment);

  return { ...account, cookie: await authClient.signInForCookie(account.user) };
};

const sendChange = async (
  { cookie, categoryId }: Account,
  id: string,
  change: Record<string, unknown>,
): Promise<Response> => patchJson(`${RULES_PATH}/${id}`, buildRule(categoryId, change), cookie);

const changeRule = async (
  account: Account,
  id: string,
  change: Record<string, unknown>,
): Promise<RuleBody> => {
  const response = await sendChange(account, id, change);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);

  return readJson<RuleBody>(response);
};

const changeRuleAndRunCheck = async (
  account: Account,
  id: string,
  change: Record<string, unknown>,
): Promise<RuleBody> => {
  const changed = await changeRule(account, id, change);
  await runCheck(new Date().toISOString());

  return changed;
};

const sendDelete = async ({ cookie }: Account, id: string): Promise<Response> =>
  deleteJson(`${RULES_PATH}/${id}`, {}, cookie);

const sendBulkDelete = async ({ cookie }: Account, ruleList: RuleBody[]): Promise<Response> =>
  postJson(`${RULES_PATH}/bulk-delete`, { idList: ruleList.map(({ id }) => id) }, cookie);

const requireSecond = (ruleList: RuleBody[]): RuleBody => {
  const second = ruleList.at(SECOND_INDEX);

  if (!second) {
    throw new Error('the test stored no second rule');
  }

  return second;
};

const loadRows = async (
  table: 'transactions' | 'recurring_transactions',
  { userId }: Account,
): Promise<Record<string, unknown>[]> => {
  const { rows } = await requirePool().query<Record<string, unknown>>(
    `SELECT * FROM ${table} WHERE user_id = $1 ORDER BY id`,
    [userId],
  );

  return rows;
};

const startWithRefusedSecondRule = async (
  name: string,
): Promise<{ account: Account; ruleList: RuleBody[] }> => {
  const { account, rule } = await startWithRule(
    `refused-${name.replaceAll(' ', '-')}`,
    DAILY_FROM_TOMORROW,
  );
  const second = await createRule(account, { ...DAILY_FROM_TOMORROW, amount: REFUSED_AMOUNT });
  const third = await createRule(account, DAILY_FROM_TOMORROW);
  setNow(TWO_DAYS_LATER);

  return { account, ruleList: [rule, second, third] };
};

const startWithChangedTransaction = async (
  suffix: string,
): Promise<{ account: Account; rule: RuleBody }> => {
  const { account, rule } = await startWithRule(suffix, { interval: 'day' });
  await runCheck(NEXT_DAY);
  setNow(NEXT_DAY);
  await patchTransaction(account.cookie, await loadFirstTransaction(account), {
    amount: '1.00',
    note: 'by the user',
  });

  return { account, rule };
};

const REQUEST_CASE_LIST: RequestCase[] = [
  {
    name: 'a change',
    status: HTTP_STATUS_CODE.Ok,
    dateList: OLD_DATE_LIST,
    leftRuleCount: 3,
    send: async (account, ruleList) =>
      sendChange(account, requireSecond(ruleList).id, { ...DAILY_FROM_TOMORROW, amount: '2.00' }),
  },
  {
    name: 'a delete',
    status: HTTP_STATUS_CODE.NoContent,
    dateList: OLD_DATE_LIST,
    leftRuleCount: 2,
    send: async (account, ruleList) => sendDelete(account, requireSecond(ruleList).id),
  },
  {
    name: 'a bulk delete',
    status: HTTP_STATUS_CODE.Ok,
    dateList: OLD_DATE_LIST.flatMap((date) => [date, date, date]),
    leftRuleCount: 0,
    send: sendBulkDelete,
  },
];

beforeAll(startDatabase, BOOT_TIMEOUT_MS);

beforeEach(async () => {
  await requirePool().query('DELETE FROM recurring_transactions');
});

afterAll(stopDatabase);

describe('the dates after a change', { timeout: TEST_TIMEOUT_MS }, () => {
  it('creates today with the new values before the answer', async () => {
    const { account, rule } = await startWithRule('change-today', { startDate: '2099-01-05' });
    expect(await readExpense(SUMMARY_PATH, account.cookie)).toBe('0.00');

    const changed = await changeRule(account, rule.id, {
      startDate: '2020-12-28',
      amount: '20.00',
    });

    expect(changed.nextDate).toBe('2027-01-28');
    const transactionList = await loadTransactionList(account);
    expect(transactionList).toMatchObject([{ date: '2026-12-28', amount: '20.00' }]);
    expect(await readExpense(SUMMARY_PATH, account.cookie)).toBe('20.00');
    expect(await readRule(account.cookie, rule.id)).toEqual(changed);

    await runCheck('2026-12-28T11:00:00Z');
    expect(await loadTransactionList(account)).toEqual(transactionList);
  });

  it('never creates a date of the new rhythm that lies before the change', async () => {
    const { account, rule } = await startWithRule('change-rhythm', { startDate: '2026-12-05' });
    await runCheck('2027-01-05T10:00:00Z');
    const laterAccount = await signInOn('2027-01-15T10:00:00Z', account);

    const changed = await changeRuleAndRunCheck(laterAccount, rule.id, { startDate: '2026-12-10' });

    expect(changed.nextDate).toBe('2027-02-10');
    expect(await loadDateList(account)).toEqual(['2027-01-05']);
  });

  it.each([
    ['exists', false],
    ['was deleted by the user', true],
  ])('creates no second transaction of today when the first %s', async (_name, isDeleted) => {
    const { account, rule } = await startWithRule(`change-same-day-${isDeleted}`, {
      interval: 'day',
    });

    if (isDeleted) {
      await deleteTransaction(account.cookie, await loadFirstTransaction(account));
    }

    const transactionList = await loadTransactionList(account);
    expect(transactionList).toHaveLength(isDeleted ? 0 : 1);

    const changed = await changeRuleAndRunCheck(account, rule.id, {
      interval: 'day',
      amount: '20.00',
    });

    expect(changed.nextDate).toBe('2026-12-29');
    expect(await loadTransactionList(account)).toEqual(transactionList);
  });

  it('creates nothing without a date left, and starts again from the day of a later change', async () => {
    const { account, rule } = await startWithRule('change-ended', DAILY_BEFORE_TODAY);

    const ended = await changeRuleAndRunCheck(account, rule.id, {
      ...DAILY_BEFORE_TODAY,
      endDate: '2026-12-27',
    });
    await runCheck('2027-01-02T10:00:00Z');

    expect(ended.nextDate).toBeNull();
    expect(await loadDateList(account)).toEqual(['2026-12-28']);

    const laterAccount = await signInOn('2027-01-05T10:00:00Z', account);
    const reopened = await changeRuleAndRunCheck(laterAccount, rule.id, {
      ...DAILY_BEFORE_TODAY,
      endDate: '2027-01-10',
    });

    expect(reopened.nextDate).toBe('2027-01-06');
    expect(await loadDateList(account)).toEqual(['2026-12-28', '2027-01-05']);
  });
});

describe('due dates before a change or a delete', { timeout: TEST_TIMEOUT_MS }, () => {
  it('creates them with the old values before a change', async () => {
    const { account, rule } = await startWithRule('change-due', {
      ...DAILY_FROM_TOMORROW,
      note: 'old',
    });
    const categoryId = await createCategory(account.cookie, { name: 'Food', type: 'expense' });
    setNow(TWO_DAYS_LATER);

    const changed = await changeRuleAndRunCheck(account, rule.id, {
      ...DAILY_FROM_TOMORROW,
      amount: '20.00',
      note: 'new',
      categoryId,
    });

    expect(changed).toMatchObject({ nextDate: '2026-12-31', amount: '20.00', note: 'new' });
    expect(await loadTransactionList(account)).toEqual(
      OLD_DATE_LIST.map((date) => ({
        id: expect.any(String),
        date,
        type: 'expense',
        amount: '15000.00',
        currency: 'UAH',
        categoryId: account.categoryId,
        note: 'old',
      })),
    );
  });

  it('creates them before a delete', async () => {
    const { account, rule } = await startWithRule('delete-due', DAILY_FROM_TOMORROW);
    setNow(TWO_DAYS_LATER);

    const response = await sendDelete(account, rule.id);

    expect(response.status).toBe(HTTP_STATUS_CODE.NoContent);
    expect(await loadDateList(account)).toEqual(OLD_DATE_LIST);
    expect(await loadRows('recurring_transactions', account)).toEqual([]);
  });

  it('creates them for every rule before a bulk delete', async () => {
    const { account, rule } = await startWithRule('bulk-due', DAILY_FROM_TOMORROW);
    const secondRule = await createRule(account, DAILY_FROM_TOMORROW);
    setNow(TWO_DAYS_LATER);

    const response = await sendBulkDelete(account, [rule, secondRule]);

    expect(await readJson(response)).toEqual({ deletedCount: 2, failedList: [] });
    expect(await loadDateList(account)).toEqual(OLD_DATE_LIST.flatMap((date) => [date, date]));
    expect(await loadRows('recurring_transactions', account)).toEqual([]);
  });

  it.each(REQUEST_CASE_LIST)(
    'changes nothing when a transaction is refused during $name, and works without the cause',
    async ({ name, status, dateList, leftRuleCount, send }) => {
      const { account, ruleList } = await startWithRefusedSecondRule(name);
      const rowList = await loadRows('recurring_transactions', account);
      const { stopRefusing } = await refuseAmount();

      expect(await send(account, ruleList)).toMatchObject({
        status: HTTP_STATUS_CODE.InternalServerError,
      });
      expect(await loadDateList(account)).toEqual([]);
      expect(await loadRows('recurring_transactions', account)).toEqual(rowList);

      await stopRefusing();

      expect(await send(account, ruleList)).toMatchObject({ status });
      expect(await loadDateList(account)).toEqual(dateList);
      expect(await loadRows('recurring_transactions', account)).toHaveLength(leftRuleCount);
    },
  );

  it.each([
    ['change', HTTP_STATUS_CODE.Ok, HTTP_STATUS_CODE.Ok],
    ['delete', HTTP_STATUS_CODE.NoContent, HTTP_STATUS_CODE.NotFound],
  ])(
    'creates each date once when the job runs during a %s',
    async (kind, requestStatus, readStatus) => {
      const { account, rule } = await startWithRule(`race-${kind}`, DAILY_FROM_TOMORROW);
      setNow(TWO_DAYS_LATER);
      const { release } = await holdRule(rule.id);
      const send = async (): Promise<Response> =>
        kind === 'change'
          ? sendChange(account, rule.id, { ...DAILY_FROM_TOMORROW, amount: '20.00' })
          : sendDelete(account, rule.id);

      const [response] = await Promise.all([
        send(),
        runCheck(TWO_DAYS_LATER),
        waitForBlockedConnections(requirePool(), BLOCKED_PAIR_COUNT).finally(release),
      ]);

      expect(response.status).toBe(requestStatus);
      expect(await loadDateList(account)).toEqual(OLD_DATE_LIST);
      const readResponse = await getJson(`${RULES_PATH}/${rule.id}`, account.cookie);
      expect(readResponse.status).toBe(readStatus);
      expect(await loadRows('recurring_transactions', account)).toMatchObject(
        kind === 'change' ? [{ amount: '20.00' }] : [],
      );
    },
  );
});

describe('the created transactions', { timeout: TEST_TIMEOUT_MS }, () => {
  it('stay as they are after a change and a delete of their rule', async () => {
    const { account, rule } = await startWithChangedTransaction('change-keeps');
    const categoryId = await createCategory(account.cookie, { name: 'Salary', type: 'income' });
    const rowList = await loadRows('transactions', account);
    expect(rowList).toHaveLength(OLD_DATE_LIST.length);

    await changeRule(account, rule.id, { ...CHANGED_VALUES, categoryId });
    expect(await loadRows('transactions', account)).toEqual(rowList);

    expect(await sendDelete(account, rule.id)).toMatchObject({
      status: HTTP_STATUS_CODE.NoContent,
    });
    await runCheck('2026-12-31T10:00:00Z');

    expect(await loadRows('transactions', account)).toEqual(rowList);
    expect(await getJson(`${RULES_PATH}/${rule.id}`, account.cookie)).toMatchObject({
      status: HTTP_STATUS_CODE.NotFound,
    });
  });
});
