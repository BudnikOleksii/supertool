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
    bulkDelete.mockResolvedValue({ status: 'success', deletedCount: 1, failedList: [], page: 1 });
    await renderScreen();

    fireEvent.click(getRow(SECOND_AMOUNT).getByRole('checkbox', { name: 'Select transaction' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => {
      expect(bulkDelete.mock.calls).toEqual([
        [
          {
            idList: ['b'],
            view: {
              kind: 'byDate',
              period: '2025-02',
              page: 1,
              locale: 'en',
              type: 'expense',
              categoryId: 'food',
              search: 'coffee',
            },
          },
        ],
      ]);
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
    ['the filters of the view', PARAMS, { type: 'expense', categoryId: 'food', search: 'coffee' }],
    [
      'the whole month',
      { ...PARAMS, type: undefined, categoryId: undefined, search: undefined },
      {},
    ],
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

const SECOND_PAGE: Partial<Props> = { params: { ...PARAMS, page: 2 } };
const PARTIAL_TEXT = 'Deleted 1, failed 1.';

const press = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

const deletePartOfBothRows = async () => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  bulkDelete.mockResolvedValue({
    status: 'success',
    deletedCount: 1,
    failedList: [{ id: 'b', reason: 'NOT_FOUND' }],
    page: 2,
  });
  const { rerender } = await renderScreen(SECOND_PAGE);
  screen.getAllByRole('checkbox', { name: 'Select transaction' }).forEach((checkbox) => {
    fireEvent.click(checkbox);
  });
  await press('Delete selected');
  await press('Confirm');
  expect(screen.getByRole('alert').textContent).toBe(PARTIAL_TEXT);

  return async (override: Partial<Props>): Promise<void> => {
    await act(async () => {
      startTransition(() => {
        rerender(prepareScreen(override));
      });
    });
  };
};

describe('the message about a part that a bulk delete left', () => {
  it('stays above a list that has become empty', async () => {
    const showScreen = await deletePartOfBothRows();
    findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 50, total: 0 } });

    await showScreen(SECOND_PAGE);

    const emptyText = screen.getByText('No match');
    const message = screen.getByRole('alert');
    expect(message.textContent).toBe(PARTIAL_TEXT);
    expect(message.compareDocumentPosition(emptyText)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('stays when another page is shown', async () => {
    const showScreen = await deletePartOfBothRows();
    findAll.mockResolvedValue({
      data: [buildTransaction({ id: 'c', amount: '7.00' })],
      meta: { page: 1, limit: 50, total: 1 },
    });

    await showScreen({ params: PARAMS });

    screen.getByText('UAH 7.00');
    expect(screen.getByRole('alert').textContent).toBe(PARTIAL_TEXT);
  });

  it.each<[string, Partial<Props>]>([
    ['month', { params: { ...PARAMS, page: 2, period: '2025-01' } }],
    ['type', { params: { ...PARAMS, page: 2, type: 'income' } }],
    ['category', { params: { ...PARAMS, page: 2, categoryId: 'transport' } }],
    ['search', { params: { ...PARAMS, page: 2, search: 'tea' } }],
    ['sort field', { params: { ...PARAMS, page: 2, sortBy: 'date' } }],
    ['sort order', { params: { ...PARAMS, page: 2, sortOrder: 'desc' } }],
  ])('goes away with another %s', async (_name, override) => {
    const showScreen = await deletePartOfBothRows();

    await showScreen(override);

    screen.getByText(FIRST_AMOUNT);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
