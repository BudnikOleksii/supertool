import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
  TransactionResponseDto,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { redirectToSavedTransaction } from './redirect-to-saved-transaction';

const { redirect, revalidatePath } = vi.hoisted(() => ({
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const PAGE_SIZE = 50;
const FIRST_PAGE = 1;
const ROW_TOTAL = 120;
const FIRST_ROW_OF_SECOND_PAGE = 50;
const LAST_ROW_OF_SECOND_PAGE = 99;
const LAST_ROW = 119;
const VIEW = {
  type: 'expense',
  categoryId: 'category-1',
  search: 'coffee',
  sortBy: 'amount',
  sortOrder: 'asc',
} as const;
const VIEW_QUERY = { period: '2025-02', ...VIEW };

const findAll = vi.fn<TransactionsApi['findAll']>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;

const answerWithRows = (total: number): void => {
  const rowList = Array.from(
    { length: total },
    (_row, index) => ({ id: `row-${String(index)}` }) as unknown as TransactionResponseDto,
  );

  findAll.mockImplementation(async ({ page = FIRST_PAGE, limit = PAGE_SIZE }) => ({
    data: rowList.slice((page - FIRST_PAGE) * limit, page * limit),
    meta: { page, limit, total },
  }));
};

const redirectTo = async (id: string, type: TransactionType = 'expense'): Promise<unknown> => {
  await redirectToSavedTransaction({
    transactionsApi: TRANSACTIONS_API,
    id,
    date: '2025-02-03',
    type,
    view: VIEW,
    locale: 'en',
  });

  return redirect.mock.lastCall;
};

const prepareRedirect = (query: Record<string, string>) => [
  { href: { pathname: '/transactions', query }, locale: 'en' },
];

describe('redirectToSavedTransaction', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each([
    [FIRST_PAGE - FIRST_PAGE, VIEW_QUERY],
    [FIRST_ROW_OF_SECOND_PAGE, { ...VIEW_QUERY, page: '2' }],
    [LAST_ROW_OF_SECOND_PAGE, { ...VIEW_QUERY, page: '2' }],
    [LAST_ROW, { ...VIEW_QUERY, page: '3' }],
  ])('opens the page of the view that holds row %i', async (index, query) => {
    answerWithRows(ROW_TOTAL);

    expect(await redirectTo(`row-${String(index)}`)).toEqual(prepareRedirect(query));
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/transactions');
  });

  it('looks for the row in the month of its date, filtered and sorted like the view', async () => {
    answerWithRows(ROW_TOTAL);

    await redirectTo('row-0');

    expect(findAll).toHaveBeenCalledExactlyOnceWith({
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
      page: 1,
      limit: PAGE_SIZE,
      ...VIEW,
    });
  });

  it('opens the first page when the filters hide the row', async () => {
    answerWithRows(PAGE_SIZE + PAGE_SIZE);

    expect(await redirectTo('hidden-row')).toEqual(prepareRedirect(VIEW_QUERY));
    expect(findAll).toHaveBeenCalledTimes((PAGE_SIZE + PAGE_SIZE) / PAGE_SIZE);
  });

  it('reads no page when the type of the row is not the one of the view', async () => {
    answerWithRows(PAGE_SIZE + PAGE_SIZE);

    expect(await redirectTo('row-50', 'income')).toEqual(prepareRedirect(VIEW_QUERY));
    expect(findAll).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/transactions');
  });

  it('opens the first page when the list cannot be read', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await redirectTo('row-0')).toEqual(prepareRedirect(VIEW_QUERY));
    expect(revalidatePath).toHaveBeenCalledOnce();
  });
});
