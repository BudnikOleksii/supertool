import type { ReactElement } from 'react';

import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  CategoryResponseDto,
  TransactionResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import type { FetchCategoryListResult } from '@supertool/entities/src/category/api/fetch-category-list';
import type { FetchTransactionResult } from '@supertool/features/src/transaction-form/api/fetch-transaction';

import editCategoryPage from './categories/[id]/edit/page';
import { CategoryListServer as categoryListServer } from './categories/components/category-list-server/CategoryListServer';
import newCategoryPage from './categories/new/page';
import editTransactionPage from './transactions/[id]/edit/page';
import newTransactionPage from './transactions/new/page';

const { fetchCategoryList, fetchTransaction, redirect } = vi.hoisted(() => ({
  fetchCategoryList: vi.fn<() => Promise<FetchCategoryListResult>>(),
  fetchTransaction: vi.fn<(id: string) => Promise<FetchTransactionResult>>(),
  redirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next-intl/server', () => ({
  setRequestLocale: vi.fn(),
  getTranslations: async (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children }: { children: string }) => <span>{children}</span>,
  redirect,
}));

vi.mock('@supertool/app-shell/src/composition/get-server-ports', async () => {
  const { createFakeServerPorts } =
    await import('@supertool/port-fakes/src/create-fake-server-ports');

  return { getServerPorts: async () => createFakeServerPorts() };
});

vi.mock('@supertool/entities/src/category/api/fetch-category-list', () => ({ fetchCategoryList }));
vi.mock('@supertool/features/src/transaction-form/api/fetch-transaction', () => ({
  fetchTransaction,
}));
vi.mock('../../utils/resolve-onboarded-profile', () => ({
  resolveOnboardedProfile: async () => ({ defaultCurrency: 'UAH' }),
}));

vi.mock('./categories/components/category-tree/CategoryTree', () => ({
  CategoryTree: () => <div>category tree</div>,
}));
vi.mock('./categories/components/category-form/CategoryForm', () => ({
  CategoryForm: () => <div>category form</div>,
}));
vi.mock('@supertool/features/src/transaction-form/ui/TransactionForm', () => ({
  TransactionForm: ({ copyFrom }: { copyFrom?: TransactionResponseDto }) => (
    <div>{copyFrom === undefined ? 'transaction form' : `copy of ${copyFrom.id}`}</div>
  ),
}));

const CATEGORY = { id: 'category-1' } as unknown as CategoryResponseDto;
const TRANSACTION = { id: 'transaction-1' } as unknown as TransactionResponseDto;
const CATEGORY_LIST_RESULT = { status: 'success', categoryList: [CATEGORY] } as const;
const TRANSACTION_RESULT = { status: 'success', transaction: TRANSACTION } as const;
const FAILED_READ = { status: 'error' } as const;

const NO_SEARCH_PARAMS = Promise.resolve({});
const COPY_SEARCH_PARAMS = Promise.resolve({ copyFrom: 'transaction-1' });

const LIST_QUERY = {
  period: '2025-02',
  page: '3',
  type: 'expense',
  sortBy: 'amount',
  sortOrder: 'asc',
};

const renderCategoryList = async () =>
  categoryListServer({
    locale: 'en',
    failureMessage: 'categoriesPage.errors.UNKNOWN',
  }) as Promise<ReactElement>;
const renderNewCategory = async () =>
  newCategoryPage({ params: Promise.resolve({ locale: 'en' }) }) as Promise<ReactElement>;
const renderEditCategory = async (id = 'category-1') =>
  editCategoryPage({ params: Promise.resolve({ locale: 'en', id }) }) as Promise<ReactElement>;
const renderNewTransaction = async (searchParams = NO_SEARCH_PARAMS) =>
  newTransactionPage({
    params: Promise.resolve({ locale: 'en' }),
    searchParams,
  }) as Promise<ReactElement>;
const renderEditTransaction = async (searchParams = NO_SEARCH_PARAMS) =>
  editTransactionPage({
    params: Promise.resolve({ locale: 'en', id: 'transaction-1' }),
    searchParams,
  }) as Promise<ReactElement>;

describe('screens after a failed read', () => {
  beforeEach(() => {
    fetchCategoryList.mockResolvedValue({ ...CATEGORY_LIST_RESULT, categoryList: [CATEGORY] });
    fetchTransaction.mockResolvedValue(TRANSACTION_RESULT);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ['the category list', renderCategoryList, 'category tree'],
    ['a new category', renderNewCategory, 'category form'],
    ['a category', renderEditCategory, 'category form'],
    ['a new transaction', renderNewTransaction, 'transaction form'],
    ['a transaction', () => renderEditTransaction(), 'transaction form'],
  ])('shows an error instead of %s when the categories fail', async (_name, renderPage, text) => {
    const { unmount } = render(await renderPage());
    screen.getByText(text);
    unmount();

    fetchCategoryList.mockResolvedValue(FAILED_READ);
    render(await renderPage());

    expect(screen.getByRole('alert').textContent).toMatch(/\.errors\.UNKNOWN$/u);
    expect(screen.queryByText(text)).toBeNull();
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    ['edited', () => renderEditTransaction()],
    ['copied', () => renderNewTransaction(COPY_SEARCH_PARAMS)],
  ])('shows an error when the %s transaction cannot be read', async (_name, renderPage) => {
    fetchTransaction.mockResolvedValue(FAILED_READ);

    render(await renderPage());

    expect(screen.getByRole('alert').textContent).toBe('transactionForm.errors.UNKNOWN');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('still treats a missing category and a missing transaction as not found', async () => {
    fetchTransaction.mockResolvedValue({ status: 'notFound' });
    redirect.mockImplementation(() => null);

    await renderEditCategory('another-category');
    await renderEditTransaction(Promise.resolve(LIST_QUERY));

    expect(redirect.mock.calls).toEqual([
      [{ href: '/categories', locale: 'en' }],
      [{ href: { pathname: '/transactions', query: LIST_QUERY }, locale: 'en' }],
    ]);
  });

  it('opens a blank form when the transaction to copy no longer exists', async () => {
    fetchTransaction.mockResolvedValue({ status: 'notFound' });

    render(await renderNewTransaction(COPY_SEARCH_PARAMS));

    screen.getByText('transaction form');
  });
});
