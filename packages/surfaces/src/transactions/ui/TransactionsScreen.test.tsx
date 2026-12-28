import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { startTransition } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { BulkDeleteTransactionsAction } from '@supertool/features/src/bulk-delete/api/create-bulk-delete-transactions-action';
import type { DeleteTransactionAction } from '@supertool/features/src/transaction-delete/api/create-delete-transaction-action';
import type { ExportTransactionsAction } from '@supertool/features/src/transactions-export/api/create-export-transactions-action';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { buildTransaction, FOOD_CATEGORY } from './test-support/build-transaction';
import { TestMessages } from './test-support/TestMessages';
import { TransactionsScreen } from './TransactionsScreen';

vi.mock('server-only', () => ({}));

vi.mock('next-intl/server', async () => {
  const { getTestTranslations } = await import('./test-support/get-test-translations');

  return { getTranslations: getTestTranslations };
});

vi.mock('next/navigation', () => ({
  unstable_rethrow: vi.fn(),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return {
    Link: TestLink,
    redirect: vi.fn(),
    usePathname: () => '/transactions',
    useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  };
});

type Props = ComponentProps<typeof TransactionsScreen>;

const ROW_COUNT = 2;
const PARAMS: Props['params'] = {
  period: '2025-02',
  page: 1,
  type: 'expense',
  categoryId: FOOD_CATEGORY.id,
  search: 'coffee',
  sortBy: 'amount',
  sortOrder: 'asc',
};
const VIEW = {
  type: 'expense',
  categoryId: FOOD_CATEGORY.id,
  search: 'coffee',
  sortBy: 'amount',
  sortOrder: 'asc',
};
const LIST_QUERY =
  'period=2025-02&sortBy=amount&sortOrder=asc&type=expense&categoryId=food&search=coffee';

const FIRST_AMOUNT = 'UAH 1,234.56';
const SECOND_AMOUNT = 'UAH 80.00';

const findAll = vi.fn<TransactionsApi['findAll']>();
const bulkDelete = vi.fn<BulkDeleteTransactionsAction>();
const deleteTransaction = vi.fn<DeleteTransactionAction>();
const exportTransactions = vi.fn<ExportTransactionsAction>();

const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;

const prepareScreen = (override: Partial<Props> = {}): ReactElement => (
  <TransactionsScreen
    transactionsApi={TRANSACTIONS_API}
    categoryListResult={{ status: 'success', categoryList: [FOOD_CATEGORY] }}
    params={PARAMS}
    locale="en"
    bulkDeleteTransactionsAction={bulkDelete}
    deleteTransactionAction={deleteTransaction}
    exportTransactionsAction={exportTransactions}
    {...override}
  />
);

const renderScreen = async (override?: Partial<Props>) => {
  findAll.mockResolvedValue({
    data: [buildTransaction({ id: 'a' }), buildTransaction({ id: 'b', amount: '80.00' })],
    meta: { page: 1, limit: 50, total: 60 },
  });

  return act(async () => render(prepareScreen(override), { wrapper: TestMessages }));
};

const getRow = (amount: string) => within(screen.getByText(amount).closest('li') as HTMLElement);

afterEach(() => {
  vi.resetAllMocks();
});

describe('TransactionsScreen', () => {
  it('shows the month, the filters and the rows of the view', async () => {
    await renderScreen();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('My transactions');
    screen.getByText('February 2025');
    screen.getByText('Food', { selector: 'button *' });
    screen.getByDisplayValue('coffee');
    screen.getByText(FIRST_AMOUNT);
    screen.getByText(SECOND_AMOUNT);
    screen.getByText('Page 1 of 2');
    expect(findAll).toHaveBeenLastCalledWith(
      expect.objectContaining({ dateFrom: '2025-02-01', dateTo: '2025-02-28', page: 1, ...VIEW }),
    );
  });

  it('hands the place in the list to the form of a new transaction', async () => {
    await renderScreen();

    expect(screen.getByRole('link', { name: 'New transaction' }).getAttribute('href')).toBe(
      `/transactions/new?${LIST_QUERY}`,
    );
  });

  it('deletes the selected rows with the action of its host', async () => {
    bulkDelete.mockResolvedValue({ status: 'success', deletedCount: 1, failedList: [] });
    await renderScreen();

    fireEvent.click(getRow(SECOND_AMOUNT).getByRole('checkbox', { name: 'Select transaction' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => {
      expect(bulkDelete.mock.calls).toEqual([[{ idList: ['b'], view: { kind: 'byDate' } }]]);
    });
    expect(deleteTransaction).not.toHaveBeenCalled();
  });

  it('deletes one row and stays in the view', async () => {
    deleteTransaction.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    await renderScreen({ params: { ...PARAMS, page: 2 } });

    fireEvent.click(getRow(SECOND_AMOUNT).getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await screen.findByText('This transaction no longer exists.');
    expect(deleteTransaction.mock.calls).toEqual([
      [{ id: 'b', period: '2025-02', page: 2, locale: 'en', view: VIEW }],
    ]);
    expect(bulkDelete).not.toHaveBeenCalled();
  });

  it.each([
    ['the filters of the view', PARAMS, { type: 'expense', categoryId: 'food' }],
    ['the whole month', { ...PARAMS, type: undefined, categoryId: undefined }, {}],
  ])('exports %s', async (_name, params, filters) => {
    exportTransactions.mockResolvedValue({ status: 'error', code: 'UNKNOWN' });
    await renderScreen({ params });

    fireEvent.keyDown(screen.getByRole('button', { name: 'Export' }), { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'As CSV' }));

    await screen.findByText('The export failed.');
    expect(exportTransactions.mock.calls).toStrictEqual([
      [
        {
          format: 'csv',
          dateFrom: '2025-02-01',
          dateTo: '2025-02-28',
          sortBy: 'amount',
          sortOrder: 'asc',
          ...filters,
        },
      ],
    ]);
  });

  it('shows the rows when the categories cannot be read', async () => {
    await renderScreen({ categoryListResult: { status: 'error' } });

    expect(screen.queryByText('Food', { selector: 'button *' })).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(ROW_COUNT);
  });

  it('replaces the rows with the placeholder while another page loads', async () => {
    const { rerender } = await renderScreen();
    findAll.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      startTransition(() => {
        rerender(prepareScreen({ params: { ...PARAMS, page: 2 } }));
      });
    });

    expect(screen.queryByText(FIRST_AMOUNT)).toBeNull();
    screen.getByText('My transactions');
  });
});
