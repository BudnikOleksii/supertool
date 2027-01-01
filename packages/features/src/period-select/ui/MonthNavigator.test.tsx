import type { ComponentProps, FC } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { startTransition, use, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LatestQueryProvider } from '@supertool/lib/src/i18n-navigation/LatestQueryProvider';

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

const MAX_PERIOD = '2027-12';
const MESSAGES = {
  periodSelect: {
    previous: 'Previous month',
    previousYear: 'Previous year',
    nextYear: 'Next year',
    next: 'Next month',
  },
};
const STEP_NAME_LIST = Object.values(MESSAGES.periodSelect);

const getDisabledStepList = (): string[] =>
  STEP_NAME_LIST.filter(
    (name) => screen.getByRole('button', { name }).getAttribute('aria-disabled') === 'true',
  );

const renderNavigator = (
  period: string,
  Navigator: FC<ComponentProps<typeof MonthNavigator>> = MonthNavigator,
): void => {
  render(
    <NextIntlClientProvider locale="en-US" messages={MESSAGES}>
      <LatestQueryProvider>
        <Navigator period={period} maxPeriod={MAX_PERIOD} />
      </LatestQueryProvider>
    </NextIntlClientProvider>,
  );
};

const clickStep = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const LoadingPage: FC<ComponentProps<typeof MonthNavigator>> = ({ period, maxPeriod }) => {
  const [loadedPeriod, setLoadedPeriod] = useState<string | Promise<string>>(period);

  replace.mockImplementation(() => {
    startTransition(() => {
      setLoadedPeriod(new Promise<string>(() => {}));
    });
  });

  return (
    <MonthNavigator
      period={typeof loadedPeriod === 'string' ? loadedPeriod : use(loadedPeriod)}
      maxPeriod={maxPeriod}
    />
  );
};

const clickStepInOwnTask = async (name: string): Promise<void> => {
  await act(async () => {
    clickStep(name);
  });
};

afterEach(() => {
  replace.mockReset();
  searchParams.value = new URLSearchParams();
});

describe('MonthNavigator', () => {
  it('navigates to the previous month', () => {
    renderNavigator('2025-03');

    clickStep('Previous month');

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2025-02' } },
      { scroll: false },
    );
  });

  it('navigates to the next month', () => {
    renderNavigator('2025-03');

    clickStep('Next month');

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2025-04' } },
      { scroll: false },
    );
  });

  it('rolls over to the next January from December', () => {
    renderNavigator('2025-12');

    clickStep('Next month');

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2026-01' } },
      { scroll: false },
    );
  });

  it('jumps to the previous year while preserving the month', () => {
    renderNavigator('2025-03');

    clickStep('Previous year');

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2024-03' } },
      { scroll: false },
    );
  });

  it('jumps to the next year while preserving the month', () => {
    renderNavigator('2025-03');

    clickStep('Next year');

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2026-03' } },
      { scroll: false },
    );
  });

  it('resets the page when jumping across a year', () => {
    searchParams.value = new URLSearchParams('page=4');
    renderNavigator('2025-03');

    clickStep('Next year');

    expect(replace).toHaveBeenCalledWith(
      { pathname: '/transactions', query: { period: '2026-03' } },
      { scroll: false },
    );
  });

  it('preserves active filters and sort while resetting the page on a step', () => {
    searchParams.value = new URLSearchParams(
      'type=expense&categoryId=cat-1&sortBy=amount&sortOrder=asc&page=3',
    );
    renderNavigator('2025-03');

    clickStep('Previous month');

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
});

describe('the bounds of the month navigator', () => {
  it.each([
    ['2000-01', ['Previous month', 'Previous year']],
    ['2000-02', ['Previous year']],
    ['2000-12', ['Previous year']],
    ['2001-01', []],
    ['2026-12', []],
    ['2027-01', ['Next year']],
    ['2027-12', ['Next year', 'Next month']],
  ])('at %s disables only the steps that leave the bounds: %j', (period, disabledStepList) => {
    renderNavigator(period);

    expect(getDisabledStepList()).toEqual(disabledStepList);
  });

  it('keeps a disabled step focusable and ignores its click', () => {
    renderNavigator('2000-01');
    const previous = screen.getByRole('button', { name: 'Previous month' });

    previous.focus();
    fireEvent.click(previous);

    expect(document.activeElement).toBe(previous);
    expect(replace).not.toHaveBeenCalled();
  });
});

describe('a step while the last one still loads', () => {
  it('counts from the month of the last step', async () => {
    renderNavigator('2025-03', LoadingPage);

    await clickStepInOwnTask('Previous month');
    screen.getByText('February 2025');
    await clickStepInOwnTask('Previous month');

    screen.getByText('January 2025');
    expect(replace).toHaveBeenLastCalledWith(
      { pathname: '/transactions', query: { period: '2025-01' } },
      { scroll: false },
    );
  });

  it('stops at the bounds', async () => {
    renderNavigator('2027-11', LoadingPage);

    await clickStepInOwnTask('Next month');
    await clickStepInOwnTask('Next month');

    expect(replace).toHaveBeenCalledExactlyOnceWith(
      { pathname: '/transactions', query: { period: '2027-12' } },
      { scroll: false },
    );
  });
});
