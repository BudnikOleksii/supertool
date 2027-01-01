import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type {
  TransactionResponseDto,
  TransactionSortBy,
} from '@supertool/core/src/api-contract/types.gen';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { formatTransactionDate } from '@supertool/entities/src/transaction/lib/format-transaction-date';

import type { RowActionsParams } from '../transaction-list-slots';

import { TransactionList } from './TransactionList';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

const LOCALE = 'en-US';

const renderSelect = ({ id }: { id: string }): string => `select ${id}`;

const renderRowActions = ({ id }: RowActionsParams): string => `actions of ${id}`;

const buildTransaction = (overrides: Partial<TransactionResponseDto>): TransactionResponseDto => ({
  id: 'transaction-1',
  date: '2025-02-03',
  type: 'expense',
  amount: '1234.56',
  currency: 'USD',
  note: 'Groceries run',
  categoryId: 'category-1',
  categoryName: 'Groceries',
  categoryParentName: 'Food',
  createdAt: '2025-02-03T00:00:00.000Z',
  updatedAt: '2025-02-03T00:00:00.000Z',
  ...overrides,
});

interface ListOptions {
  sortBy?: TransactionSortBy;
  isAllMonths?: boolean;
  locale?: string;
}

const renderList = async (
  transactionList: TransactionResponseDto[],
  { sortBy = 'date', isAllMonths = false, locale = LOCALE }: ListOptions = {},
): Promise<void> => {
  const renderTransactionList = TransactionList;
  render(
    await renderTransactionList({
      transactionList,
      locale,
      sortBy,
      isAllMonths,
      renderSelect,
      renderRowActions,
    }),
  );
};

const getRow = (amount: string): HTMLElement => {
  const row = screen
    .getAllByRole('listitem')
    .find((item) => within(item).queryByText(amount) !== null);

  if (row === undefined) {
    throw new Error(`No row has the amount ${amount}`);
  }

  return row;
};

describe('TransactionList', () => {
  it('renders a card per transaction with parent/child category and formatted amount', async () => {
    await renderList([buildTransaction({})]);

    expect(screen.getByText('Food / Groceries')).toBeTruthy();
    expect(screen.getByText(formatAmount('1234.56', 'USD', LOCALE))).toBeTruthy();
  });

  it('renders a bare category name when the transaction has no parent category', async () => {
    await renderList([
      buildTransaction({ id: 'transaction-2', categoryName: 'Salary', categoryParentName: null }),
    ]);

    expect(screen.getByText('Salary')).toBeTruthy();
  });

  it('groups transactions under a formatted date header', async () => {
    const transactionList = [
      buildTransaction({ id: 'transaction-1', date: '2025-02-03' }),
      buildTransaction({ id: 'transaction-2', date: '2025-02-03' }),
      buildTransaction({ id: 'transaction-3', date: '2025-02-02' }),
    ];

    await renderList(transactionList);

    expect(screen.getByText(formatTransactionDate('2025-02-03', LOCALE))).toBeTruthy();
    expect(screen.getByText(formatTransactionDate('2025-02-02', LOCALE))).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(transactionList.length);
  });

  it('renders a flat list with no date headers when sorted by amount', async () => {
    const transactionList = [
      buildTransaction({ id: 'transaction-1', date: '2025-02-03', amount: '900.00' }),
      buildTransaction({ id: 'transaction-2', date: '2025-02-02', amount: '500.00' }),
      buildTransaction({ id: 'transaction-3', date: '2025-02-03', amount: '100.00' }),
    ];

    await renderList(transactionList, { sortBy: 'amount' });

    expect(screen.queryByText(formatTransactionDate('2025-02-03', LOCALE))).toBeNull();
    expect(screen.queryByText(formatTransactionDate('2025-02-02', LOCALE))).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(transactionList.length);
  });

  it('shows in every row its own date when all months are sorted by amount', async () => {
    await renderList(
      [
        buildTransaction({ id: 'transaction-1', date: '2024-12-31', amount: '900.00' }),
        buildTransaction({ id: 'transaction-2', date: '2023-12-31', amount: '500.00' }),
      ],
      { sortBy: 'amount', isAllMonths: true },
    );

    within(getRow('$900.00')).getByText('Dec 31, 2024');
    within(getRow('$500.00')).getByText('Dec 31, 2023');
    screen.getByText('Dec 31, 2024');
    screen.getByText('Dec 31, 2023');
  });

  it('shows the date of a row in Ukrainian', async () => {
    await renderList([buildTransaction({ date: '2024-12-31' })], {
      sortBy: 'amount',
      isAllMonths: true,
      locale: 'uk',
    });

    within(screen.getByRole('listitem')).getByText('31 груд. 2024 р.');
  });

  it('shows a date once above its rows when all months are sorted by date', async () => {
    await renderList(
      [
        buildTransaction({ id: 'transaction-1', date: '2024-12-31' }),
        buildTransaction({ id: 'transaction-2', date: '2024-12-31' }),
      ],
      { isAllMonths: true },
    );

    const dateHeader = screen.getByText('Dec 31, 2024');

    expect(dateHeader.closest('li')).toBeNull();
  });

  it.each(['date', 'amount'] as const)(
    'shows the selection and the row actions of every card when sorted by %s',
    async (sortBy) => {
      await renderList(
        [buildTransaction({ id: 'transaction-1' }), buildTransaction({ id: 'transaction-2' })],
        { sortBy },
      );

      screen.getByText('select transaction-1');
      screen.getByText('select transaction-2');
      screen.getByText('actions of transaction-1');
      screen.getByText('actions of transaction-2');
    },
  );
});
