import type { ComponentProps, ReactElement } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { startTransition } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { RecurringTransactionsScreen } from './RecurringTransactionsScreen';
import { RULE } from './test-support/recurring-transaction-fixtures';
import { TestMessages } from './test-support/TestMessages';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({
  unstable_rethrow: vi.fn(),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', async () => {
  const { TestLink } = await import('./test-support/TestLink');

  return {
    Link: TestLink,
    redirect: vi.fn(),
    usePathname: () => '/transactions/recurring',
    useRouter: () => ({ replace: vi.fn() }),
  };
});

type Props = ComponentProps<typeof RecurringTransactionsScreen>;

const AMOUNT = 'UAH 1,234.56';

const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const API = createFakeBackendApi({ recurringTransactions: { findAll } }).recurringTransactions;

const pauseAction = vi.fn<Props['pauseRecurringTransactionAction']>();
const resumeAction = vi.fn<Props['resumeRecurringTransactionAction']>();
const deleteAction = vi.fn<Props['deleteRecurringTransactionAction']>();

const prepareScreen = (params: Props['params']): ReactElement => (
  <RecurringTransactionsScreen
    recurringTransactionsApi={API}
    params={params}
    locale="en"
    pauseRecurringTransactionAction={pauseAction}
    resumeRecurringTransactionAction={resumeAction}
    deleteRecurringTransactionAction={deleteAction}
  />
);

const renderScreen = async (params: Props['params']) =>
  act(async () => render(prepareScreen(params), { wrapper: TestMessages }));

beforeEach(() => {
  findAll.mockResolvedValue({ data: [RULE], meta: { page: 1, limit: 50, total: 60 } });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('RecurringTransactionsScreen', () => {
  it('shows the title, the filter of the address, the rows and the pagination', async () => {
    await renderScreen({ status: 'paused', page: 1 });

    expect(screen.getAllByRole('heading', { level: 1 }).map((title) => title.textContent)).toEqual([
      'What repeats',
    ]);
    expect(screen.getByRole('combobox', { name: 'Filter by status' }).textContent).toContain(
      'Paused',
    );
    screen.getByText(AMOUNT);
    screen.getByText('monthly');
    screen.getByText('Page 1 of 2');
    expect(findAll).toHaveBeenLastCalledWith({ status: 'paused', page: 1, limit: 50 });
  });

  it.each([
    ['page', { status: 'paused', page: 2 }],
    ['status', { status: 'active', page: 1 }],
  ] as const)(
    'replaces the rows with the placeholder while another %s loads',
    async (_name, params) => {
      const { rerender } = await renderScreen({ status: 'paused', page: 1 });
      findAll.mockReturnValue(new Promise(() => {}));

      await act(async () => {
        startTransition(() => {
          rerender(prepareScreen(params));
        });
      });

      expect(screen.queryByText(AMOUNT)).toBeNull();
      screen.getByRole('heading', { level: 1 });
    },
  );
});

const showRule = (status: (typeof RULE)['status']): void => {
  findAll.mockResolvedValue({
    data: [{ ...RULE, status }],
    meta: { page: 2, limit: 50, total: 60 },
  });
};

const press = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

describe('the actions of a row', () => {
  beforeEach(() => {
    pauseAction.mockResolvedValue({ status: 'success' });
    resumeAction.mockResolvedValue({ status: 'success' });
    deleteAction.mockResolvedValue({ status: 'success' });
  });

  it('pause the rule, next to the link "Edit", with the filter and the page of the list', async () => {
    showRule('active');
    await renderScreen({ status: 'active', page: 2 });
    screen.getByRole('link', { name: 'Edit' });
    screen.getByRole('button', { name: 'Delete' });

    await press('Pause');

    expect(pauseAction).toHaveBeenCalledExactlyOnceWith({
      id: RULE.id,
      status: 'active',
      page: 2,
      locale: 'en',
    });
  });

  it('resume and delete the rule in a list without a filter', async () => {
    const input = { id: RULE.id, status: undefined, page: 2, locale: 'en' };
    showRule('paused');
    await renderScreen({ status: undefined, page: 2 });

    await press('Resume');
    await press('Delete');
    screen.getByText(`${AMOUNT}, repeats monthly.`);
    await press('Yes, delete');

    expect(resumeAction).toHaveBeenCalledExactlyOnceWith(input);
    expect(deleteAction).toHaveBeenCalledExactlyOnceWith(input);
  });
});

const expectNewLink = (): void => {
  expect(screen.getByRole('link', { name: 'New rule' }).getAttribute('href')).toBe(
    '/transactions/recurring/new?status=paused&page=2',
  );
};

describe('the way to a new recurring transaction', () => {
  it('is next to the rules and keeps the place in the list', async () => {
    await renderScreen({ status: 'paused', page: 2 });

    screen.getByText(AMOUNT);
    expectNewLink();
  });

  it('is there without any rule', async () => {
    findAll.mockResolvedValue({ data: [], meta: { page: 1, limit: 50, total: 0 } });

    await renderScreen({ status: undefined, page: 1 });

    screen.getByText('Nothing repeats yet');
    expect(screen.getByRole('link', { name: 'New rule' }).getAttribute('href')).toBe(
      '/transactions/recurring/new?',
    );
  });

  it('is there when the list cannot be read', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    await renderScreen({ status: 'paused', page: 2 });

    screen.getByText('The list could not be loaded');
    expectNewLink();
  });
});
