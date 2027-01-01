import type { FC, PropsWithChildren } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LatestQueryProvider } from '@supertool/lib/src/i18n-navigation/LatestQueryProvider';

import { TransactionPagination } from './TransactionPagination';

const { replace, searchParams } = vi.hoisted(() => ({
  replace: vi.fn(),
  searchParams: { value: new URLSearchParams() },
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/transactions',
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => searchParams.value,
}));

const MESSAGES = {
  transactionsList: {
    pagination: {
      previous: 'Previous page',
      next: 'Next page',
      info: 'Page {page} of {total}',
    },
  },
};

const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    <LatestQueryProvider>{children}</LatestQueryProvider>
  </NextIntlClientProvider>
);

const LIMIT = 50;
const MULTI_PAGE_TOTAL = 120;
const SINGLE_PAGE_TOTAL = 10;
const CURRENT_PAGE = 2;

describe('TransactionPagination', () => {
  afterEach(() => {
    vi.clearAllMocks();
    searchParams.value = new URLSearchParams();
  });

  it('advances the page param while preserving other params', () => {
    searchParams.value = new URLSearchParams('period=2025-03&type=expense');
    render(<TransactionPagination page={CURRENT_PAGE} limit={LIMIT} total={MULTI_PAGE_TOTAL} />, {
      wrapper: TestMessages,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2025-03', type: 'expense', page: '3' } },
      { scroll: false },
    );
  });

  it('steps back to the previous page while preserving other params', () => {
    searchParams.value = new URLSearchParams('period=2025-03&type=expense&page=2');
    render(<TransactionPagination page={CURRENT_PAGE} limit={LIMIT} total={MULTI_PAGE_TOTAL} />, {
      wrapper: TestMessages,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2025-03', type: 'expense', page: '1' } },
      { scroll: false },
    );
  });

  it('keeps all months and the month', () => {
    searchParams.value = new URLSearchParams('period=2025-03&allMonths=true&page=2');
    render(<TransactionPagination page={CURRENT_PAGE} limit={LIMIT} total={MULTI_PAGE_TOTAL} />, {
      wrapper: TestMessages,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(replace).toHaveBeenCalledExactlyOnceWith(
      { pathname: '/transactions', query: { period: '2025-03', allMonths: 'true', page: '3' } },
      { scroll: false },
    );
  });

  it('says which page of how many is shown', () => {
    render(<TransactionPagination page={CURRENT_PAGE} limit={LIMIT} total={MULTI_PAGE_TOTAL} />, {
      wrapper: TestMessages,
    });

    screen.getByText('Page 2 of 3');
  });

  it('renders nothing when the result fits on a single page', () => {
    render(<TransactionPagination page={1} limit={LIMIT} total={SINGLE_PAGE_TOTAL} />, {
      wrapper: TestMessages,
    });

    expect(screen.queryByRole('button')).toBeNull();
  });
});
