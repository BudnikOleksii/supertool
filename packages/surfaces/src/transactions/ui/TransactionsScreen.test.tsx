import type { ComponentProps, FC, ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { startTransition, use, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { BulkDeleteTransactionsAction } from '@supertool/features/src/bulk-delete/api/create-bulk-delete-transactions-action';
import type { DeleteTransactionAction } from '@supertool/features/src/transaction-delete/api/create-delete-transaction-action';
import type { ExportTransactionsAction } from '@supertool/features/src/transactions-export/api/create-export-transactions-action';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { buildTransaction, FOOD_CATEGORY } from './test-support/build-transaction';
import { TestMessages } from './test-support/TestMessages';
import { TransactionsScreen } from './TransactionsScreen';

const { replace, searchParams } = vi.hoisted(() => ({
  replace: vi.fn(),
  searchParams: { value: new URLSearchParams() },
}));

vi.mock('server-only', () => ({}));

vi.mock('next-intl/server', async () => {
  const { getTestTranslations } = await import('./test-support/get-test-translations');

  return { getTranslations: getTestTranslations };
});

vi.mock('next/navigation', () => ({
  unstable_rethrow: vi.fn(),
  useSearchParams: () => searchParams.value,
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return {
    Link: TestLink,
    redirect: vi.fn(),
    usePathname: () => '/transactions',
    useRouter: () => ({ replace, refresh: vi.fn() }),
  };
});

type Props = ComponentProps<typeof TransactionsScreen>;

const ROW_COUNT = 2;
const PARAMS: Props['params'] = {
  period: '2025-02',
  isAllMonths: false,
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
  searchParams.value = new URLSearchParams();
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
              isAllMonths: false,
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
      [{ id: 'b', period: '2025-02', isAllMonths: false, page: 2, locale: 'en', view: VIEW }],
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
    ['switch', { params: { ...PARAMS, page: 2, isAllMonths: true } }],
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

const ALL_MONTHS: Partial<Props> = { params: { ...PARAMS, isAllMonths: true, page: 2 } };

const openAllMonths = async (): Promise<void> => {
  searchParams.value = new URLSearchParams(`${LIST_QUERY}&allMonths=true&page=2`);
  await renderScreen(ALL_MONTHS);
};

describe('the list of all months', () => {
  it('shows the switch on, without the month, and reads without dates', async () => {
    await openAllMonths();

    expect(screen.getByRole('button', { name: 'All months' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.queryByText('February 2025')).toBeNull();
    expect(findAll.mock.lastCall).toStrictEqual([{ page: 2, limit: 50, ...VIEW }]);
  });

  it('exports without dates, with every filter and the sort order', async () => {
    exportTransactions.mockResolvedValue({ status: 'error', code: 'UNKNOWN' });
    await openAllMonths();

    fireEvent.keyDown(screen.getByRole('button', { name: 'Export' }), { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'As JSON' }));

    await screen.findByText('The export failed.');
    expect(exportTransactions.mock.calls).toStrictEqual([[{ format: 'json', ...VIEW }]]);
  });

  it('hands the forms the place in all months, with the month from before', async () => {
    const formQuery = LIST_QUERY.replace('&sortBy', '&allMonths=true&page=2&sortBy');
    await openAllMonths();

    expect(screen.getByRole('link', { name: 'New transaction' }).getAttribute('href')).toBe(
      `/transactions/new?${formQuery}`,
    );
    expect(
      getRow(SECOND_AMOUNT).getByRole('link', { name: 'Duplicate' }).getAttribute('href'),
    ).toBe(`/transactions/new?copyFrom=b&${formQuery}`);
  });

  it('hands the mode to the delete of one row', async () => {
    deleteTransaction.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    await openAllMonths();

    fireEvent.click(getRow(SECOND_AMOUNT).getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await screen.findByText('This transaction no longer exists.');
    expect(deleteTransaction.mock.calls).toEqual([
      [{ id: 'b', period: '2025-02', isAllMonths: true, page: 2, locale: 'en', view: VIEW }],
    ]);
  });

  it('hands the mode to the delete of a selection', async () => {
    bulkDelete.mockResolvedValue({ status: 'success', deletedCount: 1, failedList: [], page: 2 });
    await openAllMonths();

    fireEvent.click(getRow(SECOND_AMOUNT).getByRole('checkbox', { name: 'Select transaction' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
    await press('Confirm');

    expect(bulkDelete).toHaveBeenCalledExactlyOnceWith({
      idList: ['b'],
      view: expect.objectContaining({ period: '2025-02', isAllMonths: true, page: 2 }),
    });
  });
});

const PendingLoad: FC = () => {
  const [load, setLoad] = useState<Promise<void> | null>(null);

  replace.mockImplementation(() => {
    startTransition(() => {
      setLoad(new Promise<void>(() => {}));
    });
  });

  if (load !== null) {
    use(load);
  }

  return null;
};

const MONTH_QUERY = { period: '2025-02', sortBy: 'amount', sortOrder: 'asc' };
const SEARCH_PAUSE_MS = 300;

const openLoadingScreen = async (): Promise<void> => {
  searchParams.value = new URLSearchParams(MONTH_QUERY);
  findAll.mockResolvedValue({
    data: [buildTransaction()],
    meta: { page: 1, limit: 50, total: 60 },
  });
  await act(async () =>
    render(
      <>
        {prepareScreen({
          params: { ...PARAMS, type: undefined, categoryId: undefined, search: undefined },
        })}
        <PendingLoad />
      </>,
      { wrapper: TestMessages },
    ),
  );
  vi.useFakeTimers();
};

const typeSearch = (value: string): void => {
  fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
};

const waitForSearchPause = async (): Promise<void> => {
  await act(async () => {
    vi.advanceTimersByTime(SEARCH_PAUSE_MS);
  });
};

const chooseIncome = async (): Promise<void> => {
  fireEvent.click(screen.getByRole('combobox', { name: 'Filter by type' }));
  const option = screen.getByRole('option', { name: 'Income' });
  fireEvent.pointerDown(option);
  await act(async () => {
    fireEvent.click(option);
  });
};

const expectLastQuery = (query: Record<string, string>): void => {
  expect(replace).toHaveBeenLastCalledWith({ pathname: '/transactions', query }, { scroll: false });
};

describe('the switch while a change still loads', () => {
  beforeEach(async () => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
    await openLoadingScreen();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    {
      name: 'the step of the month',
      change: () => press('Previous month'),
      kept: { period: '2025-01' },
    },
    { name: 'the type', change: chooseIncome, kept: { type: 'income' } },
    {
      name: 'the search',
      change: async () => {
        typeSearch('tea');
        await waitForSearchPause();
      },
      kept: { search: 'tea' },
    },
  ])('keeps $name', async ({ change, kept }) => {
    await change();
    expectLastQuery({ ...MONTH_QUERY, ...kept });

    await press('All months');
    expectLastQuery({ ...MONTH_QUERY, ...kept, allMonths: 'true' });

    await press('All months');
    expectLastQuery({ ...MONTH_QUERY, ...kept });
  });

  it('keeps a typed search that is sent after it', async () => {
    typeSearch('tea');
    await press('All months');
    expectLastQuery({ ...MONTH_QUERY, allMonths: 'true' });

    await waitForSearchPause();

    expectLastQuery({ ...MONTH_QUERY, allMonths: 'true', search: 'tea' });
  });

  it('stays on with a step to another page', async () => {
    await press('All months');
    await press('Next page');

    expectLastQuery({ ...MONTH_QUERY, allMonths: 'true', page: '2' });
  });
});

describe('a step of the month while a filter still loads', () => {
  it('keeps the filter', async () => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    await openLoadingScreen();
    vi.useRealTimers();

    await chooseIncome();
    await press('Previous month');

    expectLastQuery({ ...MONTH_QUERY, period: '2025-01', type: 'income' });
  });
});
