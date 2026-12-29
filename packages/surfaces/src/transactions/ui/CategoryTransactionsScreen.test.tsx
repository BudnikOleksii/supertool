import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { startTransition } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { BulkDeleteTransactionsAction } from '@supertool/features/src/bulk-delete/api/create-bulk-delete-transactions-action';
import type { ExportTransactionsAction } from '@supertool/features/src/transactions-export/api/create-export-transactions-action';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { CategoryTransactionsScreen } from './CategoryTransactionsScreen';
import { buildTransaction, FOOD_CATEGORY } from './test-support/build-transaction';
import { TestMessages } from './test-support/TestMessages';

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
    usePathname: () => '/transactions/by-category/food',
    useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  };
});

type Props = ComponentProps<typeof CategoryTransactionsScreen>;

const FIRST_AMOUNT = 'UAH 1,234.56';
const SECOND_AMOUNT = 'UAH 80.00';

const findAll = vi.fn<TransactionsApi['findAll']>();
const bulkDelete = vi.fn<BulkDeleteTransactionsAction>();
const exportTransactions = vi.fn<ExportTransactionsAction>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;

const prepareScreen = (override: Partial<Props> = {}): ReactElement => (
  <CategoryTransactionsScreen
    transactionsApi={TRANSACTIONS_API}
    categoryListResult={{ status: 'success', categoryList: [FOOD_CATEGORY] }}
    categoryId={FOOD_CATEGORY.id}
    period="2025-02"
    page={1}
    locale="en"
    bulkDeleteTransactionsAction={bulkDelete}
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

describe('CategoryTransactionsScreen', () => {
  it('shows the transactions of the category with the way back to the same month', async () => {
    await renderScreen({ page: 2 });

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Food');
    screen.getByText('February 2025');
    screen.getByText(FIRST_AMOUNT);
    screen.getByText(SECOND_AMOUNT);
    screen.getByText('Page 1 of 2');
    expect(screen.getByRole('link', { name: 'Back to categories' }).getAttribute('href')).toBe(
      '/transactions/by-category?period=2025-02',
    );
    expect(findAll).toHaveBeenLastCalledWith(
      expect.objectContaining({
        dateFrom: '2025-02-01',
        dateTo: '2025-02-28',
        categoryId: 'food',
        page: 2,
      }),
    );
  });

  it.each([
    ['the categories cannot be read', { categoryListResult: { status: 'error' } }],
    ['the category does not exist', { categoryId: 'gone' }],
  ] as const)('has a general title when %s', async (_name, override) => {
    await renderScreen(override);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('One category');
  });

  it('deletes the selected rows inside the category', async () => {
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
              kind: 'byCategory',
              period: '2025-02',
              categoryId: 'food',
              page: 1,
              locale: 'en',
            },
          },
        ],
      ]);
    });
  });

  it('exports the month of the category', async () => {
    exportTransactions.mockResolvedValue({ status: 'error', code: 'UNKNOWN' });
    await renderScreen();

    fireEvent.keyDown(screen.getByRole('button', { name: 'Export' }), { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'As CSV' }));

    await screen.findByText('The export failed.');
    expect(exportTransactions.mock.calls).toStrictEqual([
      [{ format: 'csv', categoryId: 'food', dateFrom: '2025-02-01', dateTo: '2025-02-28' }],
    ]);
  });

  it.each([
    ['page', { page: 2 }],
    ['month', { period: '2025-01' }],
    ['category', { categoryId: 'transport' }],
  ])('replaces the rows with the placeholder while another %s loads', async (_name, override) => {
    const { rerender } = await renderScreen();
    findAll.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      startTransition(() => {
        rerender(prepareScreen(override));
      });
    });

    expect(screen.queryByText(FIRST_AMOUNT)).toBeNull();
    screen.getByRole('link', { name: 'Back to categories' });
  });
});

const SECOND_PAGE: Partial<Props> = { page: 2 };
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

    const emptyText = screen.getByText('Nothing here');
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

    await showScreen({ page: 1 });

    screen.getByText('UAH 7.00');
    expect(screen.getByRole('alert').textContent).toBe(PARTIAL_TEXT);
  });

  it.each([
    ['month', { period: '2025-01', page: 2 }],
    ['category', { categoryId: 'transport', page: 2 }],
  ])('goes away with another %s', async (_name, override) => {
    const showScreen = await deletePartOfBothRows();

    await showScreen(override);

    screen.getByText(FIRST_AMOUNT);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
