import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { TransactionResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';

import type { RowActionsParams } from './TransactionCard';

import { TransactionCard } from './TransactionCard';

vi.mock('@supertool/features/src/bulk-delete/ui/TransactionSelectCheckbox', () => ({
  TransactionSelectCheckbox: ({ label }: { id: string; label: string }) => (
    <input type="checkbox" aria-label={label} />
  ),
}));

const LOCALE = 'en-US';

const renderRowActions = ({ id, formattedAmount, formattedDate }: RowActionsParams): string =>
  `actions of ${id}: ${formattedAmount}, ${formattedDate}`;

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

const TYPE_LABEL = 'type.expense';

const renderCard = (transaction: TransactionResponseDto): void => {
  render(
    <ul>
      <TransactionCard
        transaction={transaction}
        locale={LOCALE}
        typeLabel={TYPE_LABEL}
        selectLabel="Select transaction"
        renderRowActions={renderRowActions}
      />
    </ul>,
  );
};

describe('TransactionCard', () => {
  it('shows the amount, type badge, category and note for one transaction', () => {
    renderCard(buildTransaction({}));

    expect(screen.getByText(formatAmount('1234.56', 'USD', LOCALE))).toBeTruthy();
    expect(screen.getByText('Food / Groceries')).toBeTruthy();
    expect(screen.getByText(TYPE_LABEL)).toBeTruthy();
    expect(screen.getByText('Groceries run')).toBeTruthy();
  });

  it('renders a bare category name when the transaction has no parent category', () => {
    renderCard(buildTransaction({ categoryName: 'Salary', categoryParentName: null, note: '' }));

    expect(screen.getByText('Salary')).toBeTruthy();
  });

  it('omits the note line when the transaction has no note', () => {
    renderCard(buildTransaction({ note: '' }));

    expect(screen.queryByText('Groceries run')).toBeNull();
  });

  it('fills the slot of the row actions with the id, the amount and the date', () => {
    renderCard(buildTransaction({}));

    screen.getByText('actions of transaction-1: $1,234.56, Feb 3, 2025');
  });
});
