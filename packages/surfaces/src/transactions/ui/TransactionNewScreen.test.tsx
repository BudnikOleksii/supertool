import type { ComponentProps, ReactElement } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { CreateTransactionAction } from '@supertool/features/src/transaction-form/api/create-create-transaction-action';
import type { OpenSavedTransactionAction } from '@supertool/features/src/transaction-form/api/create-open-saved-transaction-action';

import { buildTransaction, FOOD_CATEGORY } from './test-support/build-transaction';
import { TestMessages } from './test-support/TestMessages';
import { TransactionNewScreen } from './TransactionNewScreen';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return { Link: TestLink, useRouter: () => ({ push: vi.fn() }) };
});

const VIEW = { type: 'expense', sortBy: 'amount', sortOrder: 'asc' } as const;
const LIST_QUERY = { period: '2025-02', page: '3' };
const COPIED_TRANSACTION = buildTransaction();
const SAVED_TRANSACTION = {
  id: 'transaction-9',
  type: 'expense',
  amountText: 'UAH 250.00',
  categoryLabel: 'Food',
  date: '2026-12-30',
} as const;

const createTransaction = vi.fn<CreateTransactionAction>();
const openSavedTransaction = vi.fn<OpenSavedTransactionAction>();

const buildScreen = (
  override: Partial<ComponentProps<typeof TransactionNewScreen>> = {},
): ReactElement => (
  <TransactionNewScreen
    categoryListResult={{ status: 'success', categoryList: [FOOD_CATEGORY] }}
    copyFromResult={null}
    defaultCurrency="USD"
    view={VIEW}
    listQuery={LIST_QUERY}
    createTransactionAction={createTransaction}
    openSavedTransactionAction={openSavedTransaction}
    {...override}
  />
);

const renderScreen = (override: Partial<ComponentProps<typeof TransactionNewScreen>> = {}) =>
  render(buildScreen(override), { wrapper: TestMessages });

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('TransactionNewScreen', () => {
  it('opens a blank form in the default currency with the way back to the list', () => {
    renderScreen();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Add a transaction');
    screen.getByText(/USD/u);
    expect(screen.getByLabelText<HTMLInputElement>('Amount').value).toBe('');
    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe(
      '/transactions?period=2025-02&page=3',
    );
  });

  it('saves a copy with the action of its host', async () => {
    createTransaction.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    renderScreen({ copyFromResult: { status: 'success', transaction: COPIED_TRANSACTION } });

    fireEvent.click(screen.getByRole('button', { name: 'Save the new transaction' }));

    await screen.findByText('It could not be found.');
    expect(createTransaction).toHaveBeenCalledExactlyOnceWith({
      values: expect.objectContaining({ amount: '1234.56', currency: 'UAH', categoryId: 'food' }),
      view: VIEW,
      listPeriod: { isAllMonths: false, period: '2025-02' },
      locale: 'en',
      afterSave: 'openList',
    });
  });

  it('opens the transaction saved last with the action of its host', async () => {
    createTransaction.mockResolvedValue({ status: 'saved', transaction: SAVED_TRANSACTION });
    openSavedTransaction.mockRejectedValue(new TypeError('Failed to fetch'));
    renderScreen({ copyFromResult: { status: 'success', transaction: COPIED_TRANSACTION } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and add another' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Done' }));

    await waitFor(() => {
      expect(openSavedTransaction).toHaveBeenCalledExactlyOnceWith({
        transaction: { id: 'transaction-9', date: '2026-12-30', type: 'expense' },
        view: VIEW,
        listPeriod: { isAllMonths: false, period: '2025-02' },
        locale: 'en',
      });
    });
  });

  it('opens a blank form when the transaction to copy no longer exists', () => {
    renderScreen({ copyFromResult: { status: 'notFound' } });

    expect(screen.getByLabelText<HTMLInputElement>('Amount').value).toBe('');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks for a category first when there is none', () => {
    renderScreen({ categoryListResult: { status: 'success', categoryList: [] } });

    screen.getByText('A transaction needs a category.');
    expect(screen.getByRole('link', { name: 'Create a category' }).getAttribute('href')).toBe(
      '/categories/new',
    );
    expect(screen.queryByLabelText('Amount')).toBeNull();
  });

  it.each([
    ['the categories', { categoryListResult: { status: 'error' } }],
    ['the transaction to copy', { copyFromResult: { status: 'error' } }],
  ] as const)('shows an error instead of the form when %s cannot be read', (_name, override) => {
    renderScreen(override);

    expect(screen.getByRole('alert').textContent).toBe('The data could not be read.');
    expect(screen.queryByLabelText('Amount')).toBeNull();
  });

  it.each([
    ['the categories', { categoryListResult: { status: 'error' } }],
    ['the transaction to copy', { copyFromResult: { status: 'error' } }],
  ] as const)(
    'keeps the form and its message when %s cannot be read again after a save',
    async (_name, override) => {
      const copy = {
        copyFromResult: { status: 'success', transaction: COPIED_TRANSACTION },
      } as const;
      createTransaction.mockResolvedValue({
        status: 'saved',
        transaction: SAVED_TRANSACTION,
      });
      const { rerender } = renderScreen(copy);
      fireEvent.click(screen.getByRole('button', { name: 'Save and add another' }));
      await screen.findByText(/^Saved: /u);
      fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '20' } });

      rerender(buildScreen({ ...copy, ...override }));

      expect(screen.getByRole('status').textContent).toBe('Saved: UAH 250.00, Food, Dec 30, 2026');
      expect(screen.getByLabelText<HTMLInputElement>('Amount').value).toBe('20');
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );
});
