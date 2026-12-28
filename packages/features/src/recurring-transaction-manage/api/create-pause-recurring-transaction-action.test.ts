import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createPauseRecurringTransactionAction } from './create-pause-recurring-transaction-action';
import {
  buildInput,
  buildRule,
  buildRuleList,
  prepareListAnswer,
  prepareRedirect,
  REFRESHED_PATH_LIST,
  RULE_ID,
} from './test-support/manage-action-fixtures';

const { redirect, revalidatePath } = vi.hoisted(() => ({
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const PAGE_SIZE = 50;
const ONE_RULE_AFTER_A_PAGE = 51;
const EMPTY_COUNT = 0;
const SUCCESS = { status: 'success' };
const CHANGED_RULE = buildRule(RULE_ID, 'paused');
const FINISHED_RULE = buildRule(RULE_ID, 'finished');

const pause = vi.fn<RecurringTransactionsApi['pause']>();
const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const pauseRecurringTransaction = createPauseRecurringTransactionAction(
  createFakeServerPorts({ backendApi: { recurringTransactions: { pause, findAll } } }),
);

afterEach(() => {
  vi.resetAllMocks();
});

describe('createPauseRecurringTransactionAction without a filter', () => {
  it('pauses the rule and refreshes the recurring and the ordinary transactions', async () => {
    pause.mockResolvedValue(CHANGED_RULE);
    findAll.mockImplementation(prepareListAnswer([CHANGED_RULE]));

    expect(await pauseRecurringTransaction(buildInput({ page: 1 }))).toEqual(SUCCESS);

    expect(pause).toHaveBeenCalledExactlyOnceWith(RULE_ID);
    expect(revalidatePath.mock.calls).toEqual(REFRESHED_PATH_LIST);
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    { name: 'another page', page: 1, query: { page: '2' }, countBefore: PAGE_SIZE },
    { name: 'the first page', page: 2, query: {}, countBefore: EMPTY_COUNT },
  ])('opens $name when the rule is there now', async ({ page, query, countBefore }) => {
    pause.mockResolvedValue(CHANGED_RULE);
    findAll.mockImplementation(
      prepareListAnswer([
        ...buildRuleList(countBefore, 'active'),
        CHANGED_RULE,
        ...buildRuleList(PAGE_SIZE, 'finished'),
      ]),
    );

    await pauseRecurringTransaction(buildInput({ page }));

    expect(redirect.mock.calls).toEqual(prepareRedirect(query));
    expect(revalidatePath.mock.calls).toEqual(REFRESHED_PATH_LIST);
  });

  it('stays on the page when the list cannot be read', async () => {
    pause.mockResolvedValue(CHANGED_RULE);
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await pauseRecurringTransaction(buildInput({ page: 2 }))).toEqual(SUCCESS);
    expect(revalidatePath.mock.calls).toEqual(REFRESHED_PATH_LIST);
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe('createPauseRecurringTransactionAction with a filter that hides the rule', () => {
  it.each([
    {
      name: 'the current page while it has rows',
      rule: CHANGED_RULE,
      page: 2,
      remainingCount: ONE_RULE_AFTER_A_PAGE,
    },
    {
      name: 'the current page when the rule is finished',
      rule: FINISHED_RULE,
      page: 2,
      remainingCount: ONE_RULE_AFTER_A_PAGE,
    },
    {
      name: 'the first page when nothing is left',
      rule: CHANGED_RULE,
      page: 1,
      remainingCount: EMPTY_COUNT,
    },
  ])('stays on $name', async ({ rule, page, remainingCount }) => {
    pause.mockResolvedValue(rule);
    findAll.mockImplementation(
      prepareListAnswer([rule, ...buildRuleList(remainingCount, 'active')]),
    );

    expect(await pauseRecurringTransaction(buildInput({ page, status: 'active' }))).toEqual(
      SUCCESS,
    );
    expect(revalidatePath.mock.calls).toEqual(REFRESHED_PATH_LIST);
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    ['', CHANGED_RULE],
    [' of a rule that is finished', FINISHED_RULE],
  ])('opens the last page when the current one lost its last row%s', async (_name, rule) => {
    pause.mockResolvedValue(rule);
    findAll.mockImplementation(prepareListAnswer([rule, ...buildRuleList(PAGE_SIZE, 'active')]));

    await pauseRecurringTransaction(buildInput({ page: 2, status: 'active' }));

    expect(redirect.mock.calls).toEqual(prepareRedirect({ status: 'active' }));
  });

  it('stays on the page when the list cannot be read', async () => {
    pause.mockResolvedValue(CHANGED_RULE);
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await pauseRecurringTransaction(buildInput({ page: 2, status: 'active' }))).toEqual(
      SUCCESS,
    );
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe('createPauseRecurringTransactionAction with a filter that shows the rule', () => {
  it('opens the page of the filtered list that holds the rule now', async () => {
    pause.mockResolvedValue(CHANGED_RULE);
    findAll.mockImplementation(
      prepareListAnswer([
        ...buildRuleList(PAGE_SIZE, 'finished'),
        ...buildRuleList(PAGE_SIZE, 'paused'),
        CHANGED_RULE,
      ]),
    );

    await pauseRecurringTransaction(buildInput({ page: 1, status: 'paused' }));

    expect(redirect.mock.calls).toEqual(prepareRedirect({ status: 'paused', page: '2' }));
  });
});

describe('createPauseRecurringTransactionAction that fails', () => {
  it.each([
    ErrorCode.NotFound,
    ErrorCode.Conflict,
    ErrorCode.Unauthorized,
    UNKNOWN_ERROR_CODE,
  ] as const)('answers %s with its code and leaves the list alone', async (code) => {
    pause.mockRejectedValue(new AppError({ code, message: 'Refused' }));

    expect(await pauseRecurringTransaction(buildInput({ page: 1 }))).toMatchObject({
      status: 'error',
      code,
    });
    expect(findAll).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
