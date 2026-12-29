import { afterEach, describe, expect, it, vi } from 'vitest';

import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import type { RecurringBulkDeleteView } from '../model/bulk-delete-result';

import { createBulkDeleteRecurringTransactionsAction } from './create-bulk-delete-recurring-transactions-action';

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const DEFAULT_LIMIT = 50;
const FIRST_PAGE = 1;
const OVER_CAP_EXTRA = 1;
const ONE_RULE_AFTER_A_PAGE = 51;
const FULL_PAGE = 50;
const NOTHING_LEFT = 0;
const ID_LIST = ['a', 'b'];
const REFRESHED_PATH_LIST = [['/transactions/recurring'], ['/transactions']];
const SECOND_PAGE_VIEW: RecurringBulkDeleteView = { status: undefined, page: 2, locale: 'en' };
const ACTIVE_VIEW: RecurringBulkDeleteView = { ...SECOND_PAGE_VIEW, status: 'active' };

const bulkDelete = vi.fn<RecurringTransactionsApi['bulkDelete']>();
const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const bulkDeleteRecurringTransactions = createBulkDeleteRecurringTransactionsAction(
  createFakeServerPorts({ backendApi: { recurringTransactions: { bulkDelete, findAll } } }),
);

const buildIdList = (size: number): string[] =>
  Array.from({ length: size }, (_value, index) => `id-${String(index)}`);

const answerWithRemaining = (total: number, activeTotal = total): void => {
  findAll.mockImplementation(async ({ page = FIRST_PAGE, limit = DEFAULT_LIMIT, status }) => ({
    data: [],
    meta: { page, limit, total: status === undefined ? total : activeTotal },
  }));
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('the number of rules in one bulk delete', () => {
  it.each([
    ['no id', NOTHING_LEFT],
    ['an id over the limit', MAX_BULK_DELETE_IDS + OVER_CAP_EXTRA],
  ])('refuses %s without a request', async (_name, size) => {
    const result = await bulkDeleteRecurringTransactions({
      idList: buildIdList(size),
      view: SECOND_PAGE_VIEW,
    });

    expect(result).toEqual({ status: 'error', code: 'VALIDATION_ERROR' });
    expect(bulkDelete).not.toHaveBeenCalled();
    expect(findAll).not.toHaveBeenCalled();
  });

  it('sends as many ids as the limit allows', async () => {
    const idList = buildIdList(MAX_BULK_DELETE_IDS);
    bulkDelete.mockResolvedValue({ deletedCount: MAX_BULK_DELETE_IDS, failedList: [] });
    answerWithRemaining(ONE_RULE_AFTER_A_PAGE);

    const result = await bulkDeleteRecurringTransactions({ idList, view: SECOND_PAGE_VIEW });

    expect(result).toMatchObject({ status: 'success', deletedCount: MAX_BULK_DELETE_IDS });
    expect(bulkDelete).toHaveBeenCalledExactlyOnceWith({ idList });
  });
});

describe('the page that is shown after a bulk delete', () => {
  it.each([
    ['without a filter', SECOND_PAGE_VIEW],
    ['with a filter', ACTIVE_VIEW],
  ])(
    'stays the current one %s while it has rows, and both lists are read again',
    async (...row) => {
      const [, view] = row;
      bulkDelete.mockResolvedValue({ deletedCount: 2, failedList: [] });
      answerWithRemaining(ONE_RULE_AFTER_A_PAGE);

      expect(await bulkDeleteRecurringTransactions({ idList: ID_LIST, view })).toEqual({
        status: 'success',
        deletedCount: 2,
        failedList: [],
        page: 2,
      });
      expect(revalidatePath.mock.calls).toEqual(REFRESHED_PATH_LIST);
    },
  );

  it('stays the first one when nothing is left', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 2, failedList: [] });
    answerWithRemaining(NOTHING_LEFT);

    const result = await bulkDeleteRecurringTransactions({
      idList: ID_LIST,
      view: { ...ACTIVE_VIEW, page: 1 },
    });

    expect(result).toMatchObject({ status: 'success', page: 1 });
    expect(revalidatePath.mock.calls).toEqual(REFRESHED_PATH_LIST);
  });

  it('is the last one when the current one has no rows, and the browser reads it', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 2, failedList: [] });
    answerWithRemaining(FULL_PAGE);

    expect(
      await bulkDeleteRecurringTransactions({ idList: ID_LIST, view: SECOND_PAGE_VIEW }),
    ).toMatchObject({ status: 'success', page: 1 });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('is counted in the filtered list, not in all rules', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 2, failedList: [] });
    answerWithRemaining(ONE_RULE_AFTER_A_PAGE, FULL_PAGE);

    expect(
      await bulkDeleteRecurringTransactions({ idList: ID_LIST, view: ACTIVE_VIEW }),
    ).toMatchObject({ page: 1 });
    expect(
      await bulkDeleteRecurringTransactions({ idList: ID_LIST, view: SECOND_PAGE_VIEW }),
    ).toMatchObject({ page: 2 });
  });

  it('stays the current one when the list cannot be read, and the delete counts', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 2, failedList: [] });
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(
      await bulkDeleteRecurringTransactions({ idList: ID_LIST, view: SECOND_PAGE_VIEW }),
    ).toEqual({ status: 'success', deletedCount: 2, failedList: [], page: 2 });
    expect(revalidatePath.mock.calls).toEqual(REFRESHED_PATH_LIST);
  });
});

describe('a bulk delete that does not delete every rule', () => {
  const failedList = [{ id: 'b', reason: 'NOT_FOUND' }] as const;

  it.each([
    ['the current page', ONE_RULE_AFTER_A_PAGE, { page: 2, pathList: REFRESHED_PATH_LIST }],
    ['another page', FULL_PAGE, { page: 1, pathList: [] }],
  ])('names the rules that failed and leads to %s', async (_name, remaining, expected) => {
    bulkDelete.mockResolvedValue({ deletedCount: 1, failedList: [...failedList] });
    answerWithRemaining(remaining);

    expect(
      await bulkDeleteRecurringTransactions({ idList: ID_LIST, view: SECOND_PAGE_VIEW }),
    ).toEqual({ status: 'success', deletedCount: 1, failedList, page: expected.page });
    expect(revalidatePath.mock.calls).toEqual(expected.pathList);
  });

  it('leaves the list alone when no rule was deleted', async () => {
    bulkDelete.mockResolvedValue({ deletedCount: 0, failedList: [...failedList] });

    expect(await bulkDeleteRecurringTransactions({ idList: ['b'], view: ACTIVE_VIEW })).toEqual({
      status: 'success',
      deletedCount: 0,
      failedList,
      page: 2,
    });
    expect(findAll).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([ErrorCode.Unauthorized, UNKNOWN_ERROR_CODE] as const)(
    'answers %s with its code and leaves the list alone',
    async (code) => {
      bulkDelete.mockRejectedValue(new AppError({ code, message: 'Refused' }));

      expect(
        await bulkDeleteRecurringTransactions({ idList: ID_LIST, view: ACTIVE_VIEW }),
      ).toMatchObject({ status: 'error', code });
      expect(findAll).not.toHaveBeenCalled();
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );
});
