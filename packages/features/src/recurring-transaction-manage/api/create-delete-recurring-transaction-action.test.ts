import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { createDeleteRecurringTransactionAction } from './create-delete-recurring-transaction-action';
import {
  buildInput,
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
const ACTIVE_RULE_LIST = buildRuleList(ONE_RULE_AFTER_A_PAGE, 'active');

const remove = vi.fn<RecurringTransactionsApi['remove']>();
const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const deleteRecurringTransaction = createDeleteRecurringTransactionAction(
  createFakeServerPorts({ backendApi: { recurringTransactions: { remove, findAll } } }),
);

afterEach(() => {
  vi.resetAllMocks();
});

describe('createDeleteRecurringTransactionAction', () => {
  it('deletes the rule and refreshes the recurring and the ordinary transactions', async () => {
    remove.mockResolvedValue(undefined);
    findAll.mockImplementation(prepareListAnswer(ACTIVE_RULE_LIST));

    expect(await deleteRecurringTransaction(buildInput({ page: 1 }))).toEqual(SUCCESS);

    expect(remove).toHaveBeenCalledExactlyOnceWith(RULE_ID);
    expect(revalidatePath.mock.calls).toEqual(REFRESHED_PATH_LIST);
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: 'the current page while it has rows',
      status: undefined,
      page: 2,
      remainingCount: ONE_RULE_AFTER_A_PAGE,
    },
    {
      name: 'the current page of the filtered list',
      status: 'paused',
      page: 2,
      remainingCount: ONE_RULE_AFTER_A_PAGE,
    },
    {
      name: 'the first page when nothing is left',
      status: undefined,
      page: 1,
      remainingCount: EMPTY_COUNT,
    },
    {
      name: 'the first page of the filtered list when nothing is left',
      status: 'paused',
      page: 1,
      remainingCount: EMPTY_COUNT,
    },
  ] as const)('stays on $name', async ({ status, page, remainingCount }) => {
    remove.mockResolvedValue(undefined);
    findAll.mockImplementation(prepareListAnswer(buildRuleList(remainingCount, 'paused')));

    expect(await deleteRecurringTransaction(buildInput({ page, status }))).toEqual(SUCCESS);
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    { name: 'without a filter', status: undefined, page: 2, query: {} },
    { name: 'with the filter', status: 'paused', page: 2, query: { status: 'paused' } },
    { name: 'without a filter, from a page far after it', status: undefined, page: 9, query: {} },
  ] as const)(
    'opens the last page $name when the current one has no rows',
    async ({ status, page, query }) => {
      remove.mockResolvedValue(undefined);
      findAll.mockImplementation(prepareListAnswer(buildRuleList(PAGE_SIZE, 'paused')));

      await deleteRecurringTransaction(buildInput({ page, status }));

      expect(redirect.mock.calls).toEqual(prepareRedirect(query));
      expect(revalidatePath.mock.calls).toEqual(REFRESHED_PATH_LIST);
    },
  );

  it('counts the pages of the filtered list, not of all rules', async () => {
    remove.mockResolvedValue(undefined);
    findAll.mockImplementation(
      prepareListAnswer([...ACTIVE_RULE_LIST, ...buildRuleList(PAGE_SIZE, 'paused')]),
    );

    await deleteRecurringTransaction(buildInput({ page: 3, status: 'active' }));

    expect(redirect.mock.calls).toEqual(prepareRedirect({ status: 'active', page: '2' }));
  });

  it('stays on the page when the list cannot be read', async () => {
    remove.mockResolvedValue(undefined);
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await deleteRecurringTransaction(buildInput({ page: 2 }))).toEqual(SUCCESS);
    expect(revalidatePath.mock.calls).toEqual(REFRESHED_PATH_LIST);
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    ErrorCode.NotFound,
    ErrorCode.Conflict,
    ErrorCode.Unauthorized,
    UNKNOWN_ERROR_CODE,
  ] as const)('answers %s with its code and leaves the list alone', async (code) => {
    remove.mockRejectedValue(new AppError({ code, message: 'Refused' }));

    expect(await deleteRecurringTransaction(buildInput({ page: 1 }))).toMatchObject({
      status: 'error',
      code,
    });
    expect(findAll).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
