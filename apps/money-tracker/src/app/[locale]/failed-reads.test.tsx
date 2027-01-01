import type { ReactElement } from 'react';

import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import editCategoryPage from './categories/[id]/edit/page';
import newCategoryPage from './categories/new/page';
import editTransactionPage from './transactions/[id]/edit/page';
import newTransactionPage from './transactions/new/page';
import editRecurringTransactionPage from './transactions/recurring/[id]/edit/page';
import newRecurringTransactionPage from './transactions/recurring/new/page';

const { fetchAnswer, redirect } = vi.hoisted(() => ({
  fetchAnswer: vi.fn<(path: string) => Response>(),
  redirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/headers', () => ({ cookies: async () => ({ toString: () => '' }) }));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

vi.mock('next-intl/server', () => ({ setRequestLocale: vi.fn(), getTranslations: vi.fn() }));

vi.mock('next-intl/navigation', () => ({
  createNavigation: () => ({
    Link: ({ children }: { children: string }) => <span>{children}</span>,
    redirect,
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  }),
}));

vi.mock('@supertool/app-shell/src/composition/create-error-reporter', () => ({
  createErrorReporter: () => ({ report: vi.fn() }),
}));

const API_PATH = {
  profile: '/api/v1/users/me',
  categoryList: '/api/v1/transaction-categories',
  transaction: '/api/v1/transactions/transaction-1',
  recurringTransaction: '/api/v1/recurring-transactions/rule-1',
} as const;

const TIMESTAMPS = {
  createdAt: '2025-02-03T00:00:00.000Z',
  updatedAt: '2025-02-03T00:00:00.000Z',
};

const BODY_BY_PATH = new Map<string, unknown>([
  [
    API_PATH.profile,
    {
      id: 'user-1',
      email: 'a@b.com',
      name: 'Ann',
      role: 'user',
      locale: 'en',
      defaultCurrency: 'UAH',
      onboardingCompleted: true,
    },
  ],
  [
    API_PATH.categoryList,
    [
      {
        id: 'category-1',
        name: 'Food',
        type: 'expense',
        parentId: null,
        monthlyLimit: null,
        ...TIMESTAMPS,
      },
    ],
  ],
  [
    API_PATH.transaction,
    {
      id: 'transaction-1',
      date: '2025-02-03',
      type: 'expense',
      amount: '12.50',
      currency: 'UAH',
      note: '',
      categoryId: 'category-1',
      categoryName: 'Food',
      categoryParentName: null,
      ...TIMESTAMPS,
    },
  ],
  [
    API_PATH.recurringTransaction,
    {
      id: 'rule-1',
      type: 'expense',
      amount: '12.50',
      currency: 'UAH',
      note: '',
      categoryId: 'category-1',
      categoryName: 'Food',
      categoryParentName: null,
      startDate: '2025-02-03',
      interval: 'month',
      step: 1,
      endDate: null,
      nextDate: '2099-02-03',
      status: 'active',
      ...TIMESTAMPS,
    },
  ],
]);

const HTTP_NOT_FOUND = 404;
const HTTP_INTERNAL_ERROR = 500;
const NOT_FOUND_BODY = { statusCode: HTTP_NOT_FOUND, code: 'NOT_FOUND', message: 'Not found' };

const answerWithData = (path: string): Response => Response.json(BODY_BY_PATH.get(path));

const failRead = (failedPath: string, buildFailure: () => Response): void => {
  fetchAnswer.mockImplementation((path) =>
    path === failedPath ? buildFailure() : answerWithData(path),
  );
};

const buildServerError = (): Response => new Response('', { status: HTTP_INTERNAL_ERROR });
const buildNotFound = (): Response => Response.json(NOT_FOUND_BODY, { status: HTTP_NOT_FOUND });

const REDIRECT_ERROR = new Error('NEXT_REDIRECT');

const NO_SEARCH_PARAMS = Promise.resolve({});
const COPY_SEARCH_PARAMS = Promise.resolve({ copyFrom: 'transaction-1' });

const LIST_QUERY = {
  period: '2025-02',
  page: '3',
  type: 'expense',
  sortBy: 'amount',
  sortOrder: 'asc',
};

const CATEGORY_FIELD = 'categoriesManage.form.nameLabel';
const TRANSACTION_FIELD = 'transactionForm.amountLabel';
const RECURRING_TRANSACTION_FIELD = 'recurringTransactionForm.amountLabel';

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
const renderNewRecurringTransaction = async () =>
  newRecurringTransactionPage({
    params: Promise.resolve({ locale: 'en' }),
    searchParams: NO_SEARCH_PARAMS,
  }) as Promise<ReactElement>;
const renderEditRecurringTransaction = async () =>
  editRecurringTransactionPage({
    params: Promise.resolve({ locale: 'en', id: 'rule-1' }),
    searchParams: NO_SEARCH_PARAMS,
  }) as Promise<ReactElement>;

describe('screens after a failed read', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', 'http://api.test');
    vi.stubGlobal('fetch', async (request: Request) => fetchAnswer(new URL(request.url).pathname));
    fetchAnswer.mockImplementation(answerWithData);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it.each([
    ['a new category', renderNewCategory, CATEGORY_FIELD],
    ['a category', renderEditCategory, CATEGORY_FIELD],
    ['a new transaction', renderNewTransaction, TRANSACTION_FIELD],
    ['a transaction', () => renderEditTransaction(), TRANSACTION_FIELD],
    ['a new recurring transaction', renderNewRecurringTransaction, RECURRING_TRANSACTION_FIELD],
    ['a recurring transaction', renderEditRecurringTransaction, RECURRING_TRANSACTION_FIELD],
  ])('shows an error instead of %s when the categories fail', async (_name, renderPage, field) => {
    const { unmount } = render(await renderPage());
    screen.getByLabelText(field);
    unmount();

    failRead(API_PATH.categoryList, buildServerError);
    render(await renderPage());

    expect(screen.getByRole('alert').textContent).toMatch(/\.errors\.UNKNOWN$/u);
    expect(screen.queryByLabelText(field)).toBeNull();
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    ['edited', () => renderEditTransaction()],
    ['copied', () => renderNewTransaction(COPY_SEARCH_PARAMS)],
  ])('shows an error when the %s transaction cannot be read', async (_name, renderPage) => {
    failRead(API_PATH.transaction, buildServerError);

    render(await renderPage());

    expect(screen.getByRole('alert').textContent).toBe('transactionsSurface.errors.UNKNOWN');
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    ['cannot be read', buildServerError, 'recurringTransactionsSurface.errors.UNKNOWN'],
    ['does not exist', buildNotFound, 'recurringTransactionsSurface.edit.notFound'],
  ])('says that a recurring transaction %s', async (_name, buildFailure, text) => {
    failRead(API_PATH.recurringTransaction, buildFailure);

    render(await renderEditRecurringTransaction());

    screen.getByText(text);
    expect(screen.queryByLabelText(RECURRING_TRANSACTION_FIELD)).toBeNull();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('still treats a missing category and a missing transaction as not found', async () => {
    failRead(API_PATH.transaction, buildNotFound);
    redirect.mockImplementation(() => {
      throw REDIRECT_ERROR;
    });

    await expect(renderEditCategory('another-category')).rejects.toBe(REDIRECT_ERROR);
    await expect(renderEditTransaction(Promise.resolve(LIST_QUERY))).rejects.toBe(REDIRECT_ERROR);

    expect(redirect.mock.calls).toEqual([
      [{ href: '/categories', locale: 'en' }],
      [{ href: { pathname: '/transactions', query: LIST_QUERY }, locale: 'en' }],
    ]);
  });

  it('opens a blank form when the transaction to copy no longer exists', async () => {
    const { unmount } = render(await renderNewTransaction(COPY_SEARCH_PARAMS));
    expect(screen.getByLabelText(TRANSACTION_FIELD)).toHaveProperty('value', '12.50');
    unmount();

    failRead(API_PATH.transaction, buildNotFound);
    render(await renderNewTransaction(COPY_SEARCH_PARAMS));

    expect(screen.getByLabelText(TRANSACTION_FIELD)).toHaveProperty('value', '');
  });
});
