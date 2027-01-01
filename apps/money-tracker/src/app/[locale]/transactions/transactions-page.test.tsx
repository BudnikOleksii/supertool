import type { AnchorHTMLAttributes, PropsWithChildren, ReactElement } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { TRANSACTION_EXPORT_FORMAT_LIST } from '@supertool/config/src/api-limits/transaction-export';

import transactionsPage from './page';

const { fetchAnswer } = vi.hoisted(() => ({ fetchAnswer: vi.fn<(url: URL) => Response>() }));

vi.mock('server-only', () => ({}));

vi.mock('next/headers', () => ({ cookies: async () => ({ toString: () => '' }) }));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('next/navigation', () => ({
  unstable_rethrow: vi.fn(),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: (namespace: string) =>
    Object.assign((key: string) => `${namespace}.${key}`, { has: () => true }),
}));

vi.mock('next-intl/server', () => ({
  setRequestLocale: vi.fn(),
  getTranslations: async (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

vi.mock('next-intl/navigation', () => ({
  createNavigation: () => ({
    Link: ({ children }: PropsWithChildren<AnchorHTMLAttributes<HTMLAnchorElement>>) => (
      <span>{children}</span>
    ),
    redirect: vi.fn(),
    usePathname: () => '/transactions',
    useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  }),
}));

vi.mock('@supertool/app-shell/src/composition/create-error-reporter', () => ({
  createErrorReporter: () => ({ report: vi.fn() }),
}));

const EXPORT_PATH = '/api/v1/transactions/export';
const LIST_PATH = '/api/v1/transactions';
const HTTP_INTERNAL_ERROR = 500;
const LAST_INDEX = -1;
const ONE_REQUEST = 1;

const BODY_BY_PATH = new Map<string, unknown>([
  [
    '/api/v1/users/me',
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
  ['/api/v1/transaction-categories', []],
  [LIST_PATH, { data: [], meta: { page: 1, limit: 50, total: 0 } }],
]);

const answerRequest = (url: URL): Response =>
  url.pathname === EXPORT_PATH
    ? new Response('', { status: HTTP_INTERNAL_ERROR })
    : Response.json(BODY_BY_PATH.get(url.pathname));

const renderPage = async (searchParams: Record<string, string>): Promise<void> => {
  const page = (await transactionsPage({
    params: Promise.resolve({ locale: 'en' }),
    searchParams: Promise.resolve(searchParams),
  })) as ReactElement;

  await act(async () => render(page));
};

const getExportUrlList = (): URL[] =>
  fetchAnswer.mock.calls.map(([url]) => url).filter(({ pathname }) => pathname === EXPORT_PATH);

const getQueryList = (path: string): Record<string, string>[] =>
  fetchAnswer.mock.calls
    .filter(([url]) => url.pathname === path)
    .map(([url]) => Object.fromEntries(url.searchParams));

describe('the export of the transactions page', () => {
  beforeAll(() => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(() => {
    vi.stubEnv('API_URL', 'http://api.test');
    vi.stubGlobal('fetch', async (request: Request) => fetchAnswer(new URL(request.url)));
    fetchAnswer.mockImplementation(answerRequest);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it.each(TRANSACTION_EXPORT_FORMAT_LIST)(
    'asks for %s with the search of the address',
    async (format) => {
      await renderPage({
        period: '2025-02',
        type: 'expense',
        categoryId: 'food',
        sortBy: 'amount',
        sortOrder: 'asc',
        search: '  morning coffee ',
      });

      fireEvent.keyDown(screen.getByRole('button', { name: 'transactionsExport.trigger' }), {
        key: 'ArrowDown',
      });
      fireEvent.click(screen.getByRole('menuitem', { name: `transactionsExport.${format}` }));

      await waitFor(() => {
        expect(getExportUrlList()).toHaveLength(ONE_REQUEST);
      });
      const [exportUrl] = getExportUrlList();
      expect(Object.fromEntries(exportUrl?.searchParams ?? [])).toEqual({
        format,
        dateFrom: '2025-02-01',
        dateTo: '2025-02-28',
        type: 'expense',
        categoryId: 'food',
        sortBy: 'amount',
        sortOrder: 'asc',
        search: 'morning coffee',
      });
      await screen.findByText('transactionsExport.errors.UNKNOWN');
    },
  );

  it.each([
    { isAllMonths: false, mode: {}, dates: { dateFrom: '2025-02-01', dateTo: '2025-02-28' } },
    { isAllMonths: true, mode: { allMonths: 'true' }, dates: {} },
  ])(
    'asks for the list and the export with the dates of the mode, all months: $isAllMonths',
    async ({ mode, dates }) => {
      const view = {
        type: 'expense',
        categoryId: 'food',
        sortBy: 'amount',
        sortOrder: 'asc',
        search: 'coffee',
      };
      await renderPage({ period: '2025-02', ...mode, ...view });

      fireEvent.keyDown(screen.getByRole('button', { name: 'transactionsExport.trigger' }), {
        key: 'ArrowDown',
      });
      fireEvent.click(screen.getByRole('menuitem', { name: 'transactionsExport.json' }));
      await screen.findByText('transactionsExport.errors.UNKNOWN');

      expect(getQueryList(LIST_PATH).at(LAST_INDEX)).toEqual({
        ...view,
        ...dates,
        page: '1',
        limit: '50',
      });
      expect(getQueryList(EXPORT_PATH)).toEqual([{ ...view, ...dates, format: 'json' }]);
    },
  );
});
