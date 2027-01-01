import type { ComponentProps } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { UpdateTransactionAction } from '@supertool/features/src/transaction-form/api/create-update-transaction-action';

import { buildTransaction, FOOD_CATEGORY } from './test-support/build-transaction';
import { TestMessages } from './test-support/TestMessages';
import { TransactionEditScreen } from './TransactionEditScreen';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return { Link: TestLink, useRouter: () => ({ push: vi.fn() }) };
});

const VIEW = { type: 'expense', sortBy: 'amount', sortOrder: 'asc' } as const;
const LIST_QUERY = { period: '2025-02', page: '3' };

const updateTransaction = vi.fn<UpdateTransactionAction>();

const renderScreen = (override: Partial<ComponentProps<typeof TransactionEditScreen>> = {}) => {
  render(
    <TransactionEditScreen
      categoryListResult={{ status: 'success', categoryList: [FOOD_CATEGORY] }}
      transactionResult={{ status: 'success', transaction: buildTransaction() }}
      defaultCurrency="USD"
      view={VIEW}
      listQuery={LIST_QUERY}
      updateTransactionAction={updateTransaction}
      {...override}
    />,
    { wrapper: TestMessages },
  );
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('TransactionEditScreen', () => {
  it('opens the transaction with the way back to the list', () => {
    renderScreen();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Edit the transaction');
    screen.getByDisplayValue('1234.56');
    screen.getByDisplayValue('Groceries');
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe(
      '/transactions?period=2025-02&page=3',
    );
  });

  it('saves the transaction with the action of its host', async () => {
    updateTransaction.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await screen.findByText('It could not be found.');
    expect(updateTransaction).toHaveBeenCalledExactlyOnceWith({
      id: 'transaction-1',
      values: expect.objectContaining({ amount: '1234.56', currency: 'UAH', categoryId: 'food' }),
      view: VIEW,
      listPeriod: { isAllMonths: false, period: '2025-02' },
      locale: 'en',
    });
  });

  it.each([
    ['the categories', { categoryListResult: { status: 'error' } }],
    ['the transaction', { transactionResult: { status: 'error' } }],
  ] as const)('shows an error instead of the form when %s cannot be read', (_name, override) => {
    renderScreen(override);

    expect(screen.getByRole('alert').textContent).toBe('The data could not be read.');
    expect(screen.queryByLabelText('Amount')).toBeNull();
  });
});
