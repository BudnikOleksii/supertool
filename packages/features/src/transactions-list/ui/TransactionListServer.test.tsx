import type { ReactNode } from 'react';

import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import type { TransactionsSearchParams } from '../model/parse-transactions-search-params';

import { TransactionEmptyState } from './transaction-list-server/TransactionEmptyState';
import { TransactionError } from './transaction-list-server/TransactionError';
import { TransactionListServer } from './TransactionListServer';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect, Link: () => null }));

const PAGE_SIZE = 50;
const ROWS_OF_TWO_PAGES = 60;
const THIRD_PAGE = 3;
const PARAMS: TransactionsSearchParams = {
  period: '2025-03',
  isAllMonths: false,
  page: 1,
  type: 'expense',
  search: 'coffee',
  sortBy: 'amount',
  sortOrder: 'asc',
};

const findAll = vi.fn<TransactionsApi['findAll']>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;

const renderListServer = TransactionListServer;

const prepareList = (params: TransactionsSearchParams): ReactNode | Promise<ReactNode> =>
  renderListServer({
    transactionsApi: TRANSACTIONS_API,
    params,
    locale: 'en',
    renderSelectionArea: ({ visibleIdList }) => `rows ${visibleIdList.join(', ')}`,
    renderSelect: () => null,
    renderRowActions: () => null,
  });

const answerWithRows = (idList: string[], total = idList.length): void => {
  findAll.mockResolvedValue({
    data: idList.map((id) => ({ id }) as unknown as TransactionResponseDto),
    meta: { page: 1, limit: PAGE_SIZE, total },
  });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('TransactionListServer', () => {
  it('reads one page of the month in the view of the URL', async () => {
    answerWithRows(['a', 'b']);

    render(await prepareList(PARAMS));

    expect(findAll).toHaveBeenCalledExactlyOnceWith({
      dateFrom: '2025-03-01',
      dateTo: '2025-03-31',
      page: 1,
      limit: PAGE_SIZE,
      type: 'expense',
      search: 'coffee',
      sortBy: 'amount',
      sortOrder: 'asc',
    });
    screen.getByText('rows a, b');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('opens the last page of the view when the page has no rows', async () => {
    answerWithRows([], ROWS_OF_TWO_PAGES);

    await prepareList({ ...PARAMS, page: THIRD_PAGE });

    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: {
        pathname: '/transactions',
        query: {
          period: '2025-03',
          page: '2',
          type: 'expense',
          search: 'coffee',
          sortBy: 'amount',
          sortOrder: 'asc',
        },
      },
      locale: 'en',
    });
  });

  it('reads one page of every month, without dates, while all months are shown', async () => {
    answerWithRows(['a', 'b']);

    await prepareList({ ...PARAMS, isAllMonths: true });

    expect(findAll.mock.calls).toStrictEqual([
      [
        {
          page: 1,
          limit: PAGE_SIZE,
          type: 'expense',
          search: 'coffee',
          sortBy: 'amount',
          sortOrder: 'asc',
        },
      ],
    ]);
  });

  it('opens the last page of all months with the same filters', async () => {
    answerWithRows([], ROWS_OF_TWO_PAGES);

    await prepareList({ ...PARAMS, isAllMonths: true, page: THIRD_PAGE });

    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: {
        pathname: '/transactions',
        query: {
          period: '2025-03',
          allMonths: 'true',
          page: '2',
          type: 'expense',
          search: 'coffee',
          sortBy: 'amount',
          sortOrder: 'asc',
        },
      },
      locale: 'en',
    });
  });

  it('hands the view to the empty state when nothing is found', async () => {
    answerWithRows([]);

    expect(await prepareList(PARAMS)).toMatchObject({
      type: TransactionEmptyState,
      props: { params: PARAMS },
    });
  });

  it.each([false, true])(
    'shows an error, and not an empty list, when the read fails, with all months: %s',
    async (isAllMonths) => {
      findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

      expect(await prepareList({ ...PARAMS, isAllMonths })).toMatchObject({
        type: TransactionError,
        props: { isAllMonths },
      });
    },
  );
});
