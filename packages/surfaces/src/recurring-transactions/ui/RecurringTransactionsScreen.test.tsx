import type { ComponentProps, FC, PropsWithChildren, ReactElement } from 'react';

import { act, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { startTransition } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { RecurringTransactionsScreen } from './RecurringTransactionsScreen';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({
  unstable_rethrow: vi.fn(),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  redirect: vi.fn(),
  usePathname: () => '/transactions/recurring',
  useRouter: () => ({ replace: vi.fn() }),
}));

type Props = ComponentProps<typeof RecurringTransactionsScreen>;

const MESSAGES = {
  recurringTransactionsSurface: { list: { title: 'What repeats' } },
  recurringTransactionsList: {
    type: { expense: 'Expense' },
    status: { active: 'Active', paused: 'Paused', finished: 'Finished' },
    interval: { month: '{step, plural, =1 {monthly} other {every # months}}' },
    nextDate: 'Next date: {date}',
    filter: { label: 'Filter by status', all: 'All statuses' },
  },
  transactionsList: {
    pagination: { previous: 'Previous page', next: 'Next page', info: 'Page {page} of {total}' },
  },
};

const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);

const TIMESTAMP = '2025-02-03T00:00:00.000Z';
const AMOUNT = 'UAH 1,234.56';

const findAll = vi.fn<RecurringTransactionsApi['findAll']>();
const API = createFakeBackendApi({ recurringTransactions: { findAll } }).recurringTransactions;

const prepareScreen = (params: Props['params']): ReactElement => (
  <RecurringTransactionsScreen recurringTransactionsApi={API} params={params} locale="en" />
);

const renderScreen = async (params: Props['params']) => {
  findAll.mockResolvedValue({
    data: [
      {
        id: 'rule-1',
        type: 'expense',
        amount: '1234.56',
        currency: 'UAH',
        note: '',
        categoryId: 'rent',
        categoryName: 'Rent',
        categoryParentName: null,
        startDate: '2099-01-05',
        interval: 'month',
        step: 1,
        endDate: null,
        nextDate: null,
        status: 'paused',
        createdAt: TIMESTAMP,
        updatedAt: TIMESTAMP,
      },
    ],
    meta: { page: 1, limit: 50, total: 60 },
  });

  return act(async () => render(prepareScreen(params), { wrapper: TestMessages }));
};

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
