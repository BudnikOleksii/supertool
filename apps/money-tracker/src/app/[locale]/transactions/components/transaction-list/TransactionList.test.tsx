import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type {
  TransactionResponseDto,
  TransactionSortBy,
} from '@supertool/core/src/api-contract/types.gen';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';
import { formatTransactionDate } from '@supertool/entities/src/transaction/lib/format-transaction-date';

import type { RowActionsParams } from '../transaction-card/TransactionCard';

import { TransactionList } from './TransactionList';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock('@supertool/features/src/bulk-delete/ui/TransactionSelectCheckbox', () => ({
  TransactionSelectCheckbox: ({ label }: { id: string; label: string }) => (
    <input type="checkbox" aria-label={label} />
  ),
}));

const LOCALE = 'en-US';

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

const renderList = async (
  transactionList: TransactionResponseDto[],
  sortBy: TransactionSortBy = 'date',
): Promise<void> => {
  const renderTransactionList = TransactionList;
  render(
    await renderTransactionList({
      transactionList,
      locale: LOCALE,
      sortBy,
      renderRowActions,
    }),
  );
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

    await renderList(transactionList, 'amount');

    expect(screen.queryByText(formatTransactionDate('2025-02-03', LOCALE))).toBeNull();
    expect(screen.queryByText(formatTransactionDate('2025-02-02', LOCALE))).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(transactionList.length);
  });

  it.each(['date', 'amount'] as const)(
    'shows the row actions of every card when sorted by %s',
    async (sortBy) => {
      await renderList(
        [buildTransaction({ id: 'transaction-1' }), buildTransaction({ id: 'transaction-2' })],
        sortBy,
      );

      screen.getByText('actions of transaction-1');
      screen.getByText('actions of transaction-2');
    },
  );
});
