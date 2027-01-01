import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import type { OpenSavedTransactionInput } from './create-open-saved-transaction-action';

import { createOpenSavedTransactionAction } from './create-open-saved-transaction-action';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const ROW_COUNT = 60;
const ROWS_BEFORE_DAY = 0;
const VIEW = { type: 'expense', search: 'coffee', sortBy: 'date', sortOrder: 'desc' } as const;
const INPUT: OpenSavedTransactionInput = {
  transaction: { id: 'row-55', date: '2024-03-08', type: 'expense' },
  view: VIEW,
  listPeriod: { isAllMonths: false, period: '2025-02' },
  locale: 'uk',
};

const create = vi.fn<BackendApi['transactions']['create']>();
const update = vi.fn<BackendApi['transactions']['update']>();
const findAll = vi.fn<BackendApi['transactions']['findAll']>();
const openSavedTransaction = createOpenSavedTransactionAction(
  createFakeServerPorts({ backendApi: { transactions: { create, update, findAll } } }),
);

const answerWithRows = (): void => {
  const rowList = Array.from(
    { length: ROW_COUNT },
    (_row, index) => ({ id: `row-${String(index)}` }) as unknown as TransactionResponseDto,
  );

  findAll.mockResolvedValueOnce({
    data: rowList,
    meta: { page: 1, limit: 100, total: ROW_COUNT },
  });
};

const expectOpened = (query: Record<string, string>): void => {
  expect(redirect).toHaveBeenCalledExactlyOnceWith({
    href: { pathname: '/transactions', query },
    locale: 'uk',
  });
  expect(create).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
};

describe('createOpenSavedTransactionAction', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('opens the page of the month that holds the transaction, in the same view', async () => {
    answerWithRows();

    await openSavedTransaction(INPUT);

    expectOpened({ period: '2024-03', page: '2', ...VIEW });
  });

  it('opens the first page when the transaction is not in the list', async () => {
    answerWithRows();

    await openSavedTransaction({
      ...INPUT,
      transaction: { ...INPUT.transaction, id: 'deleted-row' },
    });

    expectOpened({ period: '2024-03', ...VIEW });
  });

  it('opens the first page without a read when the type hides the transaction', async () => {
    await openSavedTransaction({
      ...INPUT,
      transaction: { ...INPUT.transaction, type: 'income' },
    });

    expectOpened({ period: '2024-03', ...VIEW });
    expect(findAll).not.toHaveBeenCalled();
  });

  it('opens the first page when the list cannot be read', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    await openSavedTransaction(INPUT);

    expectOpened({ period: '2024-03', ...VIEW });
  });

  it('stays in all months, with the month from before', async () => {
    answerWithRows();
    findAll.mockResolvedValueOnce({
      data: [],
      meta: { page: 1, limit: 1, total: ROWS_BEFORE_DAY },
    });

    await openSavedTransaction({ ...INPUT, listPeriod: { isAllMonths: true, period: '2025-02' } });

    expectOpened({ period: '2025-02', allMonths: 'true', page: '2', ...VIEW });
  });
});
