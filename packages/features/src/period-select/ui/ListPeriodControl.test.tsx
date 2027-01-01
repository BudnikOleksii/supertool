import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LatestQueryProvider } from '@supertool/lib/src/i18n-navigation/LatestQueryProvider';

import { ListPeriodControl } from './ListPeriodControl';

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
  periodSelect: {
    previous: 'Previous month',
    previousYear: 'Previous year',
    nextYear: 'Next year',
    next: 'Next month',
    allMonths: 'All months',
  },
};
const STEP_COUNT = 4;
const FILTER_QUERY = {
  type: 'expense',
  categoryId: 'food',
  search: 'honey',
  sortBy: 'amount',
  sortOrder: 'asc',
};

const renderControl = (query: Record<string, string>): void => {
  searchParams.value = new URLSearchParams(query);
  render(
    <NextIntlClientProvider locale="en" messages={MESSAGES}>
      <LatestQueryProvider>
        <ListPeriodControl period="2024-03" maxPeriod="2027-12" />
      </LatestQueryProvider>
    </NextIntlClientProvider>,
  );
};

const getSwitch = (): HTMLElement => screen.getByRole('button', { name: 'All months' });

const expectQuery = (query: Record<string, string>): void => {
  expect(replace).toHaveBeenCalledExactlyOnceWith(
    { pathname: '/transactions', query },
    { scroll: false },
  );
};

afterEach(() => {
  replace.mockReset();
  searchParams.value = new URLSearchParams();
});

describe('ListPeriodControl', () => {
  it('shows the month with its steps and the switch off by default', () => {
    renderControl({});

    screen.getByText('March 2024');
    expect(screen.getAllByRole('button', { name: /^(?:Previous|Next) / })).toHaveLength(STEP_COUNT);
    expect(getSwitch().getAttribute('aria-pressed')).toBe('false');
  });

  it('shows neither the month nor its steps while the switch is on', () => {
    renderControl({ period: '2024-03', allMonths: 'true' });

    expect(screen.queryByText('March 2024')).toBeNull();
    expect(screen.getAllByRole('button')).toEqual([getSwitch()]);
    expect(getSwitch().getAttribute('aria-pressed')).toBe('true');
  });

  it('is on only for the value true', () => {
    renderControl({ period: '2024-03', allMonths: '1' });

    expect(getSwitch().getAttribute('aria-pressed')).toBe('false');
  });

  it('opens the first page of all months with the month, the filters and the sort order', () => {
    renderControl({ period: '2024-03', page: '2', ...FILTER_QUERY });

    fireEvent.click(getSwitch());

    expectQuery({ period: '2024-03', allMonths: 'true', ...FILTER_QUERY });
  });

  it.each([
    ['the address has none', {}],
    ['the one of the address is before the bounds', { period: '1999-12' }],
    ['the one of the address is after the bounds', { period: '2028-01' }],
  ])('writes the shown month when %s', (_name, query) => {
    renderControl(query);

    fireEvent.click(getSwitch());

    expectQuery({ period: '2024-03', allMonths: 'true' });
  });

  it('opens the first page of the month from before with the filters', () => {
    renderControl({ period: '2024-02', allMonths: 'true', page: '2', ...FILTER_QUERY });

    fireEvent.click(getSwitch());

    expectQuery({ period: '2024-02', ...FILTER_QUERY });
  });

  it.each([{ period: '2024-03' }, { period: '2024-03', allMonths: 'true' }])(
    'keeps the focus on the same switch from %j',
    (query) => {
      renderControl(query);
      const button = getSwitch();
      button.focus();

      fireEvent.click(button);

      expect(document.activeElement).toBe(button);
      expect(getSwitch()).toBe(button);
    },
  );
});
