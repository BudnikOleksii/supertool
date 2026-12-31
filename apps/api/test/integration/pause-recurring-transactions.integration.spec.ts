import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  RECURRING_TRANSACTION_STATUS,
  RECURRING_TRANSACTION_STATUS_LIST,
} from '@supertool/config/src/api-limits/recurring-transaction';
import type { RecurringTransactionStatus } from '@supertool/config/src/api-limits/recurring-transaction';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import type { Account, RuleBody } from '../helpers/recurring-rules.js';

import {
  httpClient,
  requirePool,
  runCheck,
  setNow,
  startApi,
  startDatabase,
  stopDatabase,
} from '../helpers/fixed-date-api.js';
import { BOOT_TIMEOUT_MS } from '../helpers/postgres-container.js';
import {
  changeRule,
  createCategory,
  createRule,
  DAILY_FROM_TOMORROW,
  deleteTransaction,
  holdRule,
  loadDateList,
  loadFirstTransaction,
  loadRows,
  readExpense,
  readRule,
  REFUSED_AMOUNT,
  refuseAmount,
  RULES_PATH,
  signInOn,
  startWithRule,
  SUMMARY_PATH,
} from '../helpers/recurring-rules.js';
import { waitForBlockedConnections } from '../helpers/wait-for-blocked-connections.js';

type Action = 'pause' | 'resume';

const TEST_TIMEOUT_MS = 60_000;
const BLOCKED_PAIR_COUNT = 2;
const NEXT_DAY = '2026-12-29T10:00:00Z';
const TWO_DAYS_LATER = '2026-12-30T10:00:00Z';
const THREE_DAYS_LATER = '2026-12-31T10:00:00Z';
const DAY_IN_NEW_YEAR = '2027-01-05T10:00:00Z';
const DAILY = { interval: 'day' };
const DUE_DATE_LIST = ['2026-12-29', '2026-12-30'];
const { active, paused, finished } = RECURRING_TRANSACTION_STATUS;

const { readJson, getJson, postJson } = httpClient;

const send = async ({ cookie }: Account, id: string, action: Action): Promise<Response> =>
  postJson(`${RULES_PATH}/${id}/${action}`, {}, cookie);

const switchRule = async (account: Account, id: string, action: Action): Promise<RuleBody> => {
  const response = await send(account, id, action);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
  const body = await readJson<RuleBody>(response);
  expect(await readRule(account.cookie, id)).toEqual(body);

  return body;
};

const startWithPausedRule = async (
  suffix: string,
  change: Record<string, unknown>,
): Promise<{ account: Account; rule: RuleBody }> => {
  const { account, rule } = await startWithRule(suffix, change);
  expect(await switchRule(account, rule.id, 'pause')).toMatchObject({ status: paused });

  return { account, rule };
};

const readFilteredList = async (
  { cookie }: Account,
  status: RecurringTransactionStatus,
): Promise<{ idList: string[]; statusList: string[]; total: number }> => {
  const response = await getJson(`${RULES_PATH}?status=${status}`, cookie);
  expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
  const { data, meta } = await readJson<{ data: RuleBody[]; meta: { total: number } }>(response);

  return {
    idList: data.map(({ id }) => id).toSorted(),
    statusList: data.map((rule) => rule.status),
    total: meta.total,
  };
};

const expectStatuses = async (
  account: Account,
  expectedList: [rule: RuleBody, status: RecurringTransactionStatus][],
): Promise<void> => {
  const ruleList = await Promise.all(
    expectedList.map(async ([{ id }]) => readRule(account.cookie, id)),
  );
  expect(ruleList.map(({ status }) => status)).toEqual(expectedList.map(([, status]) => status));

  const listByStatus = await Promise.all(
    RECURRING_TRANSACTION_STATUS_LIST.map(async (status) => readFilteredList(account, status)),
  );
  expect(listByStatus).toEqual(
    RECURRING_TRANSACTION_STATUS_LIST.map((status) => {
      const idList = expectedList
        .filter(([, expectedStatus]) => expectedStatus === status)
        .map(([{ id }]) => id)
        .toSorted();

      return { idList, statusList: idList.map(() => status), total: idList.length };
    }),
  );
};

const expectConflicts = async (account: Account, id: string): Promise<void> => {
  const rowList = await loadRows('recurring_transactions', account);
  const responseList = [await send(account, id, 'pause'), await send(account, id, 'resume')];

  expect(responseList.map(({ status }) => status)).toEqual([
    HTTP_STATUS_CODE.Conflict,
    HTTP_STATUS_CODE.Conflict,
  ]);
  expect(await Promise.all(responseList.map(readJson<{ code: string }>))).toMatchObject([
    { code: ErrorCode.Conflict },
    { code: ErrorCode.Conflict },
  ]);
  expect(await loadRows('recurring_transactions', account)).toEqual(rowList);
};

const expectRefusal = async (account: Account, id: string, action: Action): Promise<void> => {
  const rowList = await loadRows('recurring_transactions', account);

  expect(await send(account, id, action)).toMatchObject({
    status: HTTP_STATUS_CODE.InternalServerError,
  });
  expect(await loadDateList(account)).toEqual([]);
  expect(await loadRows('recurring_transactions', account)).toEqual(rowList);
};

const startWithFinishedRules = async (
  suffix: string,
): Promise<{ account: Account; ruleList: [RuleBody, RuleBody, RuleBody] }> => {
  const { account, rule } = await startWithRule(suffix, { ...DAILY, endDate: '2026-12-28' });
  const pausedRule = await createRule(account, { ...DAILY, endDate: '2026-12-29' });
  await switchRule(account, pausedRule.id, 'pause');
  const endedByPause = await createRule(account, { ...DAILY_FROM_TOMORROW, endDate: '2026-12-30' });
  setNow(TWO_DAYS_LATER);
  await switchRule(account, endedByPause.id, 'pause');

  return { account, ruleList: [rule, pausedRule, endedByPause] };
};

beforeAll(startDatabase, BOOT_TIMEOUT_MS);

beforeEach(async () => {
  await requirePool().query('DELETE FROM recurring_transactions');
});

afterAll(stopDatabase);

describe('a pause', { timeout: TEST_TIMEOUT_MS }, () => {
  it('takes the next date away and stops the creation', async () => {
    const { account, rule } = await startWithRule('pause-daily', DAILY);

    expect(await switchRule(account, rule.id, 'pause')).toMatchObject({
      id: rule.id,
      status: paused,
      nextDate: null,
    });
    await runCheck(TWO_DAYS_LATER);

    expect(await loadDateList(account)).toEqual(['2026-12-28']);
  });

  it.each([
    ['is paused', null, paused],
    ['is finished when one of them was its last', '2026-12-30', finished],
  ])('creates the due dates first, and the rule then %s', async (_name, endDate, status) => {
    const { account, rule } = await startWithRule(`pause-due-${status}`, {
      ...DAILY_FROM_TOMORROW,
      ...(endDate === null ? {} : { endDate }),
    });
    setNow(TWO_DAYS_LATER);
    expect(await readExpense(SUMMARY_PATH, account.cookie)).toBe('0.00');

    expect(await switchRule(account, rule.id, 'pause')).toMatchObject({ status, nextDate: null });

    expect(await loadDateList(account)).toEqual(DUE_DATE_LIST);
    expect(await readExpense(SUMMARY_PATH, account.cookie)).toBe('30000.00');
  });

  it('changes nothing when a due transaction is refused, and works without the cause', async () => {
    const { account, rule } = await startWithRule('pause-refused', {
      ...DAILY_FROM_TOMORROW,
      amount: REFUSED_AMOUNT,
    });
    setNow(TWO_DAYS_LATER);
    const { stopRefusing } = await refuseAmount();

    await expectRefusal(account, rule.id, 'pause');
    expect(await readRule(account.cookie, rule.id)).toMatchObject({ status: active });

    await stopRefusing();

    expect(await switchRule(account, rule.id, 'pause')).toMatchObject({ status: paused });
    expect(await loadDateList(account)).toEqual(DUE_DATE_LIST);
  });

  it('creates each due date once when the job runs at the same moment', async () => {
    const { account, rule } = await startWithRule('pause-race', DAILY_FROM_TOMORROW);
    setNow(TWO_DAYS_LATER);
    const { release } = await holdRule(rule.id);

    const [response] = await Promise.all([
      send(account, rule.id, 'pause'),
      runCheck(TWO_DAYS_LATER),
      waitForBlockedConnections(requirePool(), BLOCKED_PAIR_COUNT).finally(release),
    ]);

    expect(response.status).toBe(HTTP_STATUS_CODE.Ok);
    expect(await readRule(account.cookie, rule.id)).toMatchObject({ status: paused });
    await runCheck(THREE_DAYS_LATER);
    expect(await loadDateList(account)).toEqual(DUE_DATE_LIST);
  });
});

describe('a resume', { timeout: TEST_TIMEOUT_MS }, () => {
  it('keeps the rhythm of every 2 weeks after 3 weeks', async () => {
    const { account, rule } = await startWithRule('resume-rhythm', { interval: 'week', step: 2 });
    setNow(TWO_DAYS_LATER);
    await switchRule(account, rule.id, 'pause');
    const laterAccount = await signInOn('2027-01-20T10:00:00Z', account);

    expect(await switchRule(laterAccount, rule.id, 'resume')).toMatchObject({
      status: active,
      nextDate: '2027-01-25',
    });
    await runCheck('2027-01-20T11:00:00Z');

    expect(await loadDateList(account)).toEqual(['2026-12-28']);
  });

  it('creates only today when today is a date of the rule', async () => {
    const { account, rule } = await startWithPausedRule('resume-today', DAILY);
    const laterAccount = await signInOn(DAY_IN_NEW_YEAR, account);

    const resumed = await switchRule(laterAccount, rule.id, 'resume');

    expect(resumed).toMatchObject({ status: active, nextDate: '2027-01-06' });
    expect(await loadDateList(account)).toEqual(['2026-12-28', '2027-01-05']);
    await runCheck(DAY_IN_NEW_YEAR);
    expect(await loadDateList(account)).toEqual(['2026-12-28', '2027-01-05']);
  });

  it.each([
    ['exists', false],
    ['was deleted by the user', true],
  ])('creates no second transaction of the day whose first one %s', async (_name, isDeleted) => {
    const { account, rule } = await startWithPausedRule(`resume-same-day-${isDeleted}`, DAILY);

    if (isDeleted) {
      await deleteTransaction(account.cookie, await loadFirstTransaction(account));
    }

    const dateList = await loadDateList(account);
    expect(dateList).toHaveLength(isDeleted ? 0 : 1);

    expect(await switchRule(account, rule.id, 'resume')).toMatchObject({
      status: active,
      nextDate: '2026-12-29',
    });
    await runCheck('2026-12-28T11:00:00Z');

    expect(await loadDateList(account)).toEqual(dateList);
  });

  it('leaves the rule paused when the transaction of today is refused', async () => {
    const { account, rule } = await startWithPausedRule('resume-refused', {
      ...DAILY_FROM_TOMORROW,
      amount: REFUSED_AMOUNT,
    });
    setNow(TWO_DAYS_LATER);
    await refuseAmount();

    await expectRefusal(account, rule.id, 'resume');
    expect(await readRule(account.cookie, rule.id)).toMatchObject({ status: paused });
  });

  it('answers with a finished rule when today is its last date', async () => {
    const { account, rule } = await startWithPausedRule('resume-last', {
      ...DAILY,
      endDate: '2027-01-05',
    });
    const laterAccount = await signInOn(DAY_IN_NEW_YEAR, account);

    expect(await switchRule(laterAccount, rule.id, 'resume')).toMatchObject({
      status: finished,
      nextDate: null,
    });
    expect(await loadDateList(account)).toEqual(['2026-12-28', '2027-01-05']);
  });

  it('never creates the skipped dates at a start of the API during or after the pause', async () => {
    const { account, rule } = await startWithPausedRule('resume-start', DAILY);

    await startApi(THREE_DAYS_LATER);
    expect(await loadDateList(account)).toEqual(['2026-12-28']);

    const laterAccount = await signInOn('2027-01-02T10:00:00Z', account);
    await switchRule(laterAccount, rule.id, 'resume');
    await startApi('2027-01-03T10:00:00Z');

    expect(await loadDateList(account)).toEqual(['2026-12-28', '2027-01-02', '2027-01-03']);
  });
});

describe('the status of a rule', { timeout: TEST_TIMEOUT_MS }, () => {
  it.each([
    {
      name: 'its end date passes',
      change: { ...DAILY, endDate: '2027-01-05' },
      lastDay: DAY_IN_NEW_YEAR,
      dayAfter: '2027-01-06T10:00:00Z',
    },
    {
      name: 'its last date before the end date passes',
      change: { endDate: '2027-02-10' },
      lastDay: '2027-01-28T10:00:00Z',
      dayAfter: '2027-01-29T10:00:00Z',
    },
  ])(
    'turns from paused to finished by itself when $name',
    async ({ change, lastDay, dayAfter }) => {
      const { account, rule } = await startWithPausedRule(
        `status-passes-${change.endDate}`,
        change,
      );
      const rowList = await loadRows('recurring_transactions', account);

      await expectStatuses(await signInOn(lastDay, account), [[rule, paused]]);
      await expectStatuses(await signInOn(dayAfter, account), [[rule, finished]]);

      expect(await loadRows('recurring_transactions', account)).toEqual(rowList);
    },
  );

  it('depends on the transaction of today when a paused rule ends today', async () => {
    const { account, rule } = await startWithRule('status-ends-today', DAILY);
    const openRule = await createRule(account, DAILY_FROM_TOMORROW);
    await switchRule(account, openRule.id, 'pause');
    await runCheck(NEXT_DAY);
    setNow(NEXT_DAY);
    await switchRule(account, rule.id, 'pause');

    await changeRule(account, rule.id, { ...DAILY, endDate: '2026-12-29' });
    await changeRule(account, openRule.id, { ...DAILY_FROM_TOMORROW, endDate: '2026-12-29' });

    await expectStatuses(account, [
      [rule, finished],
      [openRule, paused],
    ]);
  });

  it('is active while the last date of an active rule waits to be created', async () => {
    const { account, rule } = await startWithRule('status-waits', {
      ...DAILY,
      endDate: '2026-12-29',
    });
    setNow(TWO_DAYS_LATER);

    await expectStatuses(account, [[rule, active]]);
    await runCheck(TWO_DAYS_LATER);
    await expectStatuses(account, [[rule, finished]]);
  });
});

describe('a pause or a resume without an effect', { timeout: TEST_TIMEOUT_MS }, () => {
  it('leaves a paused and an active rule as they were', async () => {
    const { account, rule } = await startWithPausedRule('no-effect', DAILY_FROM_TOMORROW);
    const activeRule = await createRule(account, DAILY_FROM_TOMORROW);
    setNow(TWO_DAYS_LATER);
    const rowList = await loadRows('recurring_transactions', account);

    expect(await switchRule(account, rule.id, 'pause')).toMatchObject({ status: paused });
    expect(await switchRule(account, activeRule.id, 'resume')).toMatchObject({ status: active });

    expect(await loadRows('recurring_transactions', account)).toEqual(rowList);
    expect(await loadDateList(account)).toEqual([]);
  });

  it('is refused with 409 for a finished rule that was not paused', async () => {
    const { account, rule } = await startWithRule('conflict-active', {
      ...DAILY,
      endDate: '2026-12-28',
    });

    expect(rule.status).toBe(finished);
    await expectConflicts(account, rule.id);
  });

  it('is refused with 409 for a finished rule that was paused', async () => {
    const { account, rule } = await startWithPausedRule('conflict-paused', {
      ...DAILY,
      endDate: '2026-12-30',
    });
    setNow(THREE_DAYS_LATER);

    await expectConflicts(account, rule.id);
    expect(await loadDateList(account)).toEqual(['2026-12-28']);
  });
});

describe('a change of a rule', { timeout: TEST_TIMEOUT_MS }, () => {
  it('keeps the pause and creates nothing', async () => {
    const { account, rule } = await startWithPausedRule('change-paused', {
      startDate: '2099-01-05',
    });
    const categoryId = await createCategory(account.cookie, { name: 'Salary', type: 'income' });
    const values = {
      type: 'income',
      amount: '20.00',
      currency: 'USD',
      note: 'new',
      categoryId,
      startDate: '2026-12-20',
      interval: 'day',
      step: 2,
      endDate: '2027-12-05',
    };

    const changed = await changeRule(account, rule.id, values);
    await runCheck(NEXT_DAY);

    expect(changed).toMatchObject({ ...values, status: paused, nextDate: null });
    expect(await readRule(account.cookie, rule.id)).toEqual(changed);
    expect(await loadDateList(account)).toEqual([]);
  });

  it('gives a finished rule new dates, and the pause comes back only when it was paused', async () => {
    const { account, ruleList } = await startWithFinishedRules('change-finished');
    const [rule, pausedRule, endedByPause] = ruleList;
    await expectStatuses(account, [
      [rule, finished],
      [pausedRule, finished],
      [endedByPause, finished],
    ]);

    const newDates = { ...DAILY, endDate: '2027-01-10' };
    await changeRule(account, rule.id, newDates);
    await changeRule(account, pausedRule.id, newDates);
    await changeRule(account, endedByPause.id, newDates);

    await expectStatuses(account, [
      [rule, active],
      [pausedRule, paused],
      [endedByPause, active],
    ]);
  });
});
