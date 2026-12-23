import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MonthNavigator } from './MonthNavigator';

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

vi.mock('next-intl', () => ({
  useLocale: () => 'en-US',
  useTranslations: () => (key: string) => key,
}));

const MAX_PERIOD = '2027-12';
const STEP_NAME_LIST = ['previous', 'previousYear', 'nextYear', 'next'];

const getDisabledStepList = (): string[] =>
  STEP_NAME_LIST.filter(
    (name) => screen.getByRole('button', { name }).getAttribute('aria-disabled') === 'true',
  );

describe('MonthNavigator', () => {
  afterEach(() => {
    vi.clearAllMocks();
    searchParams.value = new URLSearchParams();
  });

  it('navigates to the previous month', () => {
    render(<MonthNavigator period="2025-03" maxPeriod={MAX_PERIOD} />);

    fireEvent.click(screen.getByRole('button', { name: 'previous' }));

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2025-02' } },
      { scroll: false },
    );
  });

  it('navigates to the next month', () => {
    render(<MonthNavigator period="2025-03" maxPeriod={MAX_PERIOD} />);

    fireEvent.click(screen.getByRole('button', { name: 'next' }));

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2025-04' } },
      { scroll: false },
    );
  });

  it('rolls over to the next January from December', () => {
    render(<MonthNavigator period="2025-12" maxPeriod={MAX_PERIOD} />);

    fireEvent.click(screen.getByRole('button', { name: 'next' }));

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2026-01' } },
      { scroll: false },
    );
  });

  it('jumps to the previous year while preserving the month', () => {
    render(<MonthNavigator period="2025-03" maxPeriod={MAX_PERIOD} />);

    fireEvent.click(screen.getByRole('button', { name: 'previousYear' }));

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2024-03' } },
      { scroll: false },
    );
  });

  it('jumps to the next year while preserving the month', () => {
    render(<MonthNavigator period="2025-03" maxPeriod={MAX_PERIOD} />);

    fireEvent.click(screen.getByRole('button', { name: 'nextYear' }));

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2026-03' } },
      { scroll: false },
    );
  });

  it('resets the page when jumping across a year', () => {
    searchParams.value = new URLSearchParams('page=4');
    render(<MonthNavigator period="2025-03" maxPeriod={MAX_PERIOD} />);

    fireEvent.click(screen.getByRole('button', { name: 'nextYear' }));

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2026-03' } },
      { scroll: false },
    );
  });

  it('preserves active filters and sort while resetting the page on a step', () => {
    searchParams.value = new URLSearchParams(
      'type=expense&categoryId=cat-1&sortBy=amount&sortOrder=asc&page=3',
    );
    render(<MonthNavigator period="2025-03" maxPeriod={MAX_PERIOD} />);

    fireEvent.click(screen.getByRole('button', { name: 'previous' }));

    expect(replace).toHaveBeenCalledWith(
      {
        pathname: '/transactions',
        query: {
          type: 'expense',
          categoryId: 'cat-1',
          sortBy: 'amount',
          sortOrder: 'asc',
          period: '2025-02',
        },
      },
      { scroll: false },
    );
  });

  it.each([
    ['2000-01', ['previous', 'previousYear']],
    ['2000-02', ['previousYear']],
    ['2000-12', ['previousYear']],
    ['2001-01', []],
    ['2026-12', []],
    ['2027-01', ['nextYear']],
    ['2027-12', ['nextYear', 'next']],
  ])('at %s disables only the steps that leave the bounds: %j', (period, disabledStepList) => {
    render(<MonthNavigator period={period} maxPeriod={MAX_PERIOD} />);

    expect(getDisabledStepList()).toEqual(disabledStepList);
  });

  it('keeps a disabled step focusable and ignores its click', () => {
    render(<MonthNavigator period="2000-01" maxPeriod={MAX_PERIOD} />);
    const previous = screen.getByRole('button', { name: 'previous' });

    previous.focus();
    fireEvent.click(previous);

    expect(document.activeElement).toBe(previous);
    expect(replace).not.toHaveBeenCalled();
  });
});
