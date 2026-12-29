import type { ReactNode } from 'react';

import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import type { RecurringTransactionsSearchParams } from '../model/parse-recurring-transactions-search-params';

import { RecurringTransactionListServer } from './RecurringTransactionListServer';
import { buildRecurringTransaction } from './test-support/build-recurring-transaction';
import { TestMessages } from './test-support/TestMessages';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return { Link: TestLink, redirect };
});

const PAGE_SIZE = 50;
const ROWS_OF_TWO_PAGES = 60;
const NINTH_PAGE = 9;
const FIRST_PAGE_PARAMS: RecurringTransactionsSearchParams = { status: undefined, page: 1 };
const EMPTY_TITLE = 'Nothing repeats yet';
const NO_MATCHES_TITLE = 'None has this status';
const ERROR_TITLE = 'The list could not be loaded';

const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const API = createFakeBackendApi({ recurringTransactions: { findAll } }).recurringTransactions;

const renderListServer = RecurringTransactionListServer;

const prepareList = (params: RecurringTransactionsSearchParams): ReactNode | Promise<ReactNode> =>
  renderListServer({
    recurringTransactionsApi: API,
    params,
    locale: 'en',
    renderPagination: ({ page, limit, total }) => `page ${page}, ${limit} of ${total}`,
    renderSelectionArea: ({ visibleIdList, children }) => (
      <section aria-label={`selection of ${visibleIdList.join(', ')}`}>{children}</section>
    ),
    renderSelect: ({ id }) => <input type="checkbox" aria-label={`select ${id}`} />,
    renderRowActions: ({ id }) => <button type="button">{`actions of ${id}`}</button>,
  });

const renderList = async (params = FIRST_PAGE_PARAMS): Promise<void> => {
  render(await prepareList(params), { wrapper: TestMessages });
};

const answerWithNotes = (noteList: string[], total = noteList.length): void => {
  findAll.mockResolvedValue({
    data: noteList.map((note) => buildRecurringTransaction({ id: note, note })),
    meta: { page: 1, limit: PAGE_SIZE, total },
  });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('RecurringTransactionListServer', () => {
  it('shows one page in the order of the answer, with the pagination of its host', async () => {
    answerWithNotes(['second', 'first'], ROWS_OF_TWO_PAGES);

    await renderList();

    expect(findAll).toHaveBeenCalledExactlyOnceWith({ page: 1, limit: PAGE_SIZE });
    expect(screen.getAllByText(/^(?:first|second)$/u).map((note) => note.textContent)).toEqual([
      'second',
      'first',
    ]);
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'actions of second',
      'actions of first',
    ]);
    screen.getByText('page 1, 50 of 60');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('puts the selection around the rows and the pagination, with the ids of the page', async () => {
    answerWithNotes(['second', 'first'], ROWS_OF_TWO_PAGES);

    await renderList();

    const area = within(screen.getByRole('region', { name: 'selection of second, first' }));
    area.getByRole('checkbox', { name: 'select second' });
    area.getByRole('checkbox', { name: 'select first' });
    area.getByText('page 1, 50 of 60');
  });

  it('asks for the status and the page of the URL', async () => {
    answerWithNotes(['one'], ROWS_OF_TWO_PAGES);

    await renderList({ status: 'paused', page: 2 });

    expect(screen.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe(
      '/transactions/recurring/one/edit?status=paused&page=2',
    );

    expect(findAll).toHaveBeenCalledExactlyOnceWith({
      page: 2,
      limit: PAGE_SIZE,
      status: 'paused',
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([
    ['without a status', undefined, { page: '2' }],
    ['with the same status', 'active', { status: 'active', page: '2' }],
  ] as const)('opens the last page %s when the page has no rows', async (_name, status, query) => {
    answerWithNotes([], ROWS_OF_TWO_PAGES);

    await prepareList({ status, page: NINTH_PAGE });

    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: { pathname: '/transactions/recurring', query },
      locale: 'en',
    });
  });

  it('says what recurring transactions are for when there are none', async () => {
    answerWithNotes([]);

    await renderList();

    screen.getByRole('heading', { level: 2, name: EMPTY_TITLE });
    screen.getByText('What they are for');
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByText(NO_MATCHES_TITLE)).toBeNull();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('says that none has the status when the filter finds nothing', async () => {
    answerWithNotes([]);

    await renderList({ status: 'paused', page: 1 });

    screen.getByRole('heading', { level: 2, name: NO_MATCHES_TITLE });
    expect(screen.queryByText(EMPTY_TITLE)).toBeNull();
  });

  it.each([undefined, 'paused'] as const)(
    'shows an error, and no empty list, when the read fails with the status %s',
    async (status) => {
      findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

      await renderList({ status, page: 1 });

      screen.getByRole('heading', { level: 2, name: ERROR_TITLE });
      expect(screen.queryByText(EMPTY_TITLE)).toBeNull();
      expect(screen.queryByText(NO_MATCHES_TITLE)).toBeNull();
      expect(screen.queryByRole('listitem')).toBeNull();
    },
  );
});
