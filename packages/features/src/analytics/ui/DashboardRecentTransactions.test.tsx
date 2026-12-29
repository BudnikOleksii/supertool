import type { ComponentProps } from 'react';

import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { DashboardRecentTransactions } from './DashboardRecentTransactions';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('./DashboardRecentTransactions.module.scss', () => ({
  default: new Proxy({}, { get: (_target, key) => key }),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ href, children }: ComponentProps<'a'>) => <a href={String(href)}>{children}</a>,
}));

vi.mock('server-only', () => ({}));

const findAll = vi.fn<TransactionsApi['findAll']>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;

const renderWidget = DashboardRecentTransactions;

const FAILURE = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' });
const LOCALE = 'en';
const RANGE = {
  transactionsApi: TRANSACTIONS_API,
  dateFrom: '2025-02-01',
  dateTo: '2025-02-28',
  locale: LOCALE,
};

const TIMESTAMP = '2025-02-03T00:00:00.000Z';

const buildTransaction = (
  overrides: Partial<TransactionResponseDto> = {},
): TransactionResponseDto => ({
  id: 'tx-1',
  date: '2025-02-03',
  type: 'expense',
  amount: '42.00',
  currency: 'USD',
  note: '',
  categoryId: 'cat-1',
  categoryName: 'Groceries',
  categoryParentName: null,
  createdAt: TIMESTAMP,
  updatedAt: TIMESTAMP,
  ...overrides,
});

describe('DashboardRecentTransactions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requests the latest rows for the range and forwards the type filter', async () => {
    findAll.mockResolvedValue({
      data: [buildTransaction()],
      meta: { page: 1, limit: 5, total: 1 },
    });

    render(await renderWidget({ ...RANGE, type: 'expense' }));

    expect(findAll).toHaveBeenCalledWith({
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
      type: 'expense',
      page: 1,
      limit: 5,
      sortBy: 'date',
      sortOrder: 'desc',
    });
  });

  it('renders each transaction with its formatted amount and category label', async () => {
    findAll.mockResolvedValue({
      data: [
        buildTransaction(),
        buildTransaction({
          id: 'tx-2',
          type: 'income',
          amount: '900.00',
          categoryName: 'Salary',
          categoryParentName: 'Work',
        }),
      ],
      meta: { page: 1, limit: 5, total: 2 },
    });

    render(await renderWidget(RANGE));

    expect(screen.getByText(formatAmount('42.00', 'USD', LOCALE))).toBeTruthy();
    expect(screen.getByText('Groceries')).toBeTruthy();
    expect(screen.getByText('Work / Salary')).toBeTruthy();
    screen.getByRole('heading', { level: 2, name: 'title' });
    expect(screen.getByText('typeIncome')).toBeTruthy();
    expect(screen.getByText('typeExpense')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'viewAll' }).getAttribute('href')).toBe(
      '/transactions',
    );
  });

  it('shows the bare amount of a transaction without a currency', async () => {
    findAll.mockResolvedValue({
      data: [buildTransaction({ amount: '1234.50', currency: '' })],
      meta: { page: 1, limit: 5, total: 1 },
    });

    render(await renderWidget(RANGE));

    screen.getByText('1234.50');
    screen.getByText('Groceries');
  });

  it('renders the empty state when there are no transactions', async () => {
    findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 5, total: 0 } });

    render(await renderWidget(RANGE));

    screen.getByRole('heading', { level: 2, name: 'empty.title' });
  });

  it('renders the error state when the request fails', async () => {
    findAll.mockRejectedValue(FAILURE);

    render(await renderWidget(RANGE));

    screen.getByRole('heading', { level: 2, name: 'error.title' });
  });
});
