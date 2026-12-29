import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import type { RenderSelectionArea } from './CategoryDetailList';

import { CategoryDetailList } from './CategoryDetailList';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  redirect: vi.fn(),
}));

vi.mock('./CategoryDetailList.module.scss', () => ({
  default: new Proxy({}, { get: (_target, key) => key }),
}));

vi.mock('server-only', () => ({}));

const findAll = vi.fn<TransactionsApi['findAll']>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;
const redirectMock = vi.mocked(redirect);

const renderList = CategoryDetailList;

const renderSelectionArea: RenderSelectionArea = ({ visibleIdList, children }) => (
  <section aria-label={`rows ${visibleIdList.join(', ')}`}>{children}</section>
);

const FAILURE = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' });
const LOCALE = 'en';
const PERIOD = '2025-02';
const PROPS = {
  transactionsApi: TRANSACTIONS_API,
  dateFrom: '2025-02-01',
  dateTo: '2025-02-28',
  period: PERIOD,
  categoryId: 'cat-1',
  page: 1,
  locale: LOCALE,
  renderSelectionArea,
  renderSelect: ({ id }: { id: string }): string => `select ${id}`,
  renderPagination: ({ page, limit, total }: Record<'page' | 'limit' | 'total', number>): string =>
    `page ${String(page)} of ${String(total)} rows, ${String(limit)} a page`,
};

const buildTransaction = (over: Partial<TransactionResponseDto>): TransactionResponseDto => ({
  id: 'id',
  date: '2025-02-03',
  type: 'expense',
  amount: '12.00',
  currency: 'USD',
  note: '',
  categoryId: 'cat-1',
  categoryName: 'Restaurants',
  categoryParentName: 'Food',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

describe('CategoryDetailList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders each transaction with its formatted amount and category label', async () => {
    findAll.mockResolvedValue({
      data: [buildTransaction({ id: 't1', amount: '45.99', currency: 'USD' })],
      meta: { page: 1, limit: 50, total: 1 },
    });

    render(await renderList(PROPS));

    expect(screen.getByText(formatAmount('45.99', 'USD', LOCALE))).toBeTruthy();
    expect(screen.getByText('Food / Restaurants')).toBeTruthy();
  });

  it('fills the slots of the selection with the ids of the rows', async () => {
    findAll.mockResolvedValue({
      data: [buildTransaction({ id: 't1' }), buildTransaction({ id: 't2' })],
      meta: { page: 1, limit: 50, total: 2 },
    });

    render(await renderList(PROPS));

    screen.getByRole('region', { name: 'rows t1, t2' });
    screen.getByText('select t1');
    screen.getByText('select t2');
    screen.getByText('page 1 of 2 rows, 50 a page');
  });

  it('renders the empty state when the category has no transactions', async () => {
    findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 50, total: 0 } });

    render(await renderList(PROPS));

    screen.getByRole('heading', { level: 2, name: 'detail.empty.title' });
  });

  it('redirects to the last valid page when the requested page is out of range', async () => {
    findAll.mockResolvedValue({ data: [], meta: { page: 3, limit: 50, total: 60 } });

    await renderList({ ...PROPS, page: 3 });

    expect(redirectMock).toHaveBeenCalledWith({
      href: {
        pathname: '/transactions/by-category/cat-1',
        query: { period: PERIOD, page: '2' },
      },
      locale: LOCALE,
    });
  });

  it('redirects to page one when the requested page is out of range and only one page remains', async () => {
    findAll.mockResolvedValue({ data: [], meta: { page: 2, limit: 50, total: 50 } });

    await renderList({ ...PROPS, page: 2 });

    expect(redirectMock).toHaveBeenCalledWith({
      href: {
        pathname: '/transactions/by-category/cat-1',
        query: { period: PERIOD },
      },
      locale: LOCALE,
    });
  });

  it('renders the error state when the request fails', async () => {
    findAll.mockRejectedValue(FAILURE);

    render(await renderList(PROPS));

    screen.getByRole('heading', { level: 2, name: 'detail.error.title' });
  });
});
