import type { ComponentProps, FC, PropsWithChildren } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { startTransition, use, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DashboardFilters } from './DashboardFilters';

const { replace, searchParams } = vi.hoisted(() => ({
  replace: vi.fn(),
  searchParams: { value: new URLSearchParams() },
}));

interface StubOption {
  value: string;
  label: string;
}

interface StubProps {
  value: string;
  onValueChange: (value: string) => void;
  optionList: StubOption[];
  ariaLabel?: string;
}

const { renderStubSelect } = vi.hoisted(() => ({
  renderStubSelect:
    () =>
    ({ value, onValueChange, optionList, ariaLabel }: StubProps) => (
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(event) => {
          onValueChange(event.target.value);
        }}
      >
        {optionList.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    ),
}));

vi.mock('@supertool/ui/src/select/Select', () => ({
  Select: renderStubSelect(),
}));

vi.mock('@supertool/ui/src/input/Input', () => ({
  Input: (props: Record<string, unknown>) => <input {...props} />,
}));

vi.mock('./DashboardFilters.module.scss', () => ({
  default: new Proxy({}, { get: (_target, key) => key }),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/dashboard',
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => searchParams.value,
}));

const MESSAGES = {
  analytics: {
    filters: {
      dateFrom: 'From',
      dateTo: 'To',
      type: 'Type',
      typeAll: 'All',
      typeIncome: 'Income',
      typeExpense: 'Expense',
    },
  },
};

const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);

const RANGE = { dateFrom: '2025-02-01', dateTo: '2025-02-28', maxDate: '2026-12-31' };

const setSearchParams = (params: Record<string, string>): void => {
  searchParams.value = new URLSearchParams(params);
};

const getReplaceQuery = (): Record<string, string> => {
  const [href] = replace.mock.lastCall ?? [];

  return href.query;
};

const resetNavigation = (): void => {
  replace.mockReset();
  searchParams.value = new URLSearchParams();
};

const DATE_LABEL = { dateFrom: 'From', dateTo: 'To' } as const;

const getDateInput = (name: keyof typeof DATE_LABEL): HTMLInputElement =>
  screen.getByLabelText<HTMLInputElement>(DATE_LABEL[name]);

const typeDate = (input: HTMLInputElement, value: string): void => {
  fireEvent.change(input, { target: { value } });
};

const leaveHalfTyped = (input: HTMLInputElement): void => {
  Object.defineProperty(input, 'validity', { value: { badInput: true }, configurable: true });
  typeDate(input, '');
};

type FiltersProps = ComponentProps<typeof DashboardFilters>;

const renderLoadingPage = () => {
  const pageLoad: { resolve?: (props: FiltersProps) => void } = {};
  const navigation = new Promise<FiltersProps>((resolve) => {
    pageLoad.resolve = resolve;
  });

  const LoadingPage: FC = () => {
    const [loadedProps, setLoadedProps] = useState<FiltersProps | Promise<FiltersProps>>(RANGE);

    replace.mockImplementation(() => {
      startTransition(() => {
        setLoadedProps(navigation);
      });
    });

    return (
      <DashboardFilters {...(loadedProps instanceof Promise ? use(loadedProps) : loadedProps)} />
    );
  };

  render(<LoadingPage />, { wrapper: TestMessages });

  return {
    land: async (props: FiltersProps): Promise<void> => {
      await act(async () => {
        pageLoad.resolve?.(props);
      });
    },
  };
};

const changeInOwnTask = async (input: HTMLElement, value: string): Promise<void> => {
  await act(async () => {
    fireEvent.change(input, { target: { value } });
  });
};

describe('DashboardFilters', () => {
  afterEach(resetNavigation);

  it('offers only dates within the bounds of the dashboard and in order', () => {
    render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });

    const dateFromInput = screen.getByLabelText('From');
    const dateToInput = screen.getByLabelText('To');

    expect(dateFromInput.getAttribute('min')).toBe('2000-01-01');
    expect(dateFromInput.getAttribute('max')).toBe(RANGE.dateTo);
    expect(dateToInput.getAttribute('min')).toBe(RANGE.dateFrom);
    expect(dateToInput.getAttribute('max')).toBe(RANGE.maxDate);
  });

  it('writes the dateFrom param and resets the page', () => {
    setSearchParams({ dateFrom: '2025-02-01', dateTo: '2025-02-28', page: '3' });

    render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2025-01-01' } });

    const query = getReplaceQuery();
    expect(query).toMatchObject({ dateFrom: '2025-01-01', dateTo: '2025-02-28' });
    expect(query).not.toHaveProperty('page');
  });

  it('writes the dateTo param and resets the page', () => {
    setSearchParams({ dateFrom: '2025-02-01', dateTo: '2025-02-28', page: '3' });

    render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });

    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2025-03-31' } });

    const query = getReplaceQuery();
    expect(query).toMatchObject({ dateFrom: '2025-02-01', dateTo: '2025-03-31' });
    expect(query).not.toHaveProperty('page');
  });
});

describe('DashboardFilters: the type', () => {
  afterEach(resetNavigation);

  it('offers all types, income and expense', () => {
    render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });

    const typeSelect = screen.getByLabelText<HTMLSelectElement>('Type');

    expect([...typeSelect.options].map(({ text }) => text)).toEqual(['All', 'Income', 'Expense']);
  });

  it('writes the type param when a concrete type is selected', () => {
    setSearchParams({ dateFrom: '2025-02-01', dateTo: '2025-02-28' });

    render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });

    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'income' } });

    expect(getReplaceQuery()).toMatchObject({ type: 'income' });
  });

  it('removes the type param when the all option is selected', () => {
    setSearchParams({ dateFrom: '2025-02-01', dateTo: '2025-02-28', type: 'income' });

    render(<DashboardFilters {...RANGE} type="income" />, { wrapper: TestMessages });

    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'all' } });

    const query = getReplaceQuery();
    expect(query).not.toHaveProperty('type');
    expect(query).toMatchObject({ dateFrom: '2025-02-01', dateTo: '2025-02-28' });
  });
});

describe('DashboardFilters: clearing a date', () => {
  afterEach(resetNavigation);

  it.each([
    ['dateFrom', { dateTo: '2025-02-28' }],
    ['dateTo', { dateFrom: '2025-02-01' }],
  ] as const)('resets only %s', (name, query) => {
    setSearchParams({ dateFrom: '2025-02-01', dateTo: '2025-02-28' });
    render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });

    typeDate(getDateInput(name), '');

    expect(getReplaceQuery()).toEqual(query);
    expect(getDateInput(name).value).toBe(RANGE[name]);
  });

  it('keeps the other date when the URL has no range yet', () => {
    render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });

    typeDate(getDateInput('dateFrom'), '2025-01-15');

    expect(getReplaceQuery()).toEqual({ dateFrom: '2025-01-15', dateTo: '2025-02-28' });
  });

  it('waits while the date is only half typed, and shows the range again on blur', () => {
    render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });
    const input = getDateInput('dateFrom');

    leaveHalfTyped(input);
    expect(input.value).toBe('');
    fireEvent.blur(input);

    expect(input.value).toBe(RANGE.dateFrom);
    expect(replace).not.toHaveBeenCalled();
  });

  it('resets the date on blur when the last part of it was removed', () => {
    setSearchParams({ dateFrom: '2025-02-01', dateTo: '2025-02-28' });
    render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });
    const input = getDateInput('dateFrom');

    leaveHalfTyped(input);
    Object.defineProperty(input, 'validity', { value: { badInput: false } });
    fireEvent.blur(input);

    expect(getReplaceQuery()).toEqual({ dateTo: '2025-02-28' });
  });
});

describe('DashboardFilters: typing a date', () => {
  afterEach(resetNavigation);

  it('waits for the last digit of the year', () => {
    render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });
    const input = getDateInput('dateFrom');

    ['0002-02-01', '0020-02-01', '0202-02-01'].forEach((value) => {
      typeDate(input, value);
      expect(input.value).toBe(value);
    });
    expect(replace).not.toHaveBeenCalled();

    typeDate(input, '2024-02-01');

    expect(replace).toHaveBeenCalledOnce();
    expect(getReplaceQuery()).toEqual({ dateFrom: '2024-02-01', dateTo: '2025-02-28' });
  });

  it('shows the range again when the field is left with a date it does not offer', () => {
    render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });
    const input = getDateInput('dateFrom');

    typeDate(input, '2025-03-01');
    fireEvent.blur(input);

    expect(input.value).toBe(RANGE.dateFrom);
    expect(replace).not.toHaveBeenCalled();
  });

  it('shows a new range that comes from outside', () => {
    const { rerender } = render(<DashboardFilters {...RANGE} />, { wrapper: TestMessages });
    const input = getDateInput('dateFrom');

    typeDate(input, '2024-02-01');
    rerender(<DashboardFilters {...RANGE} dateFrom="2023-05-01" />);

    expect(input.value).toBe('2023-05-01');
  });
});

describe('DashboardFilters: before the navigation lands', () => {
  afterEach(resetNavigation);

  it('builds the type on the date that is still loading', async () => {
    renderLoadingPage();

    await changeInOwnTask(getDateInput('dateFrom'), '2025-01-15');
    await changeInOwnTask(screen.getByLabelText('Type'), 'income');

    expect(getReplaceQuery()).toEqual({
      dateFrom: '2025-01-15',
      dateTo: '2025-02-28',
      type: 'income',
    });
  });

  it('builds the second date on the first one and offers dates in order', async () => {
    renderLoadingPage();

    await changeInOwnTask(getDateInput('dateFrom'), '2025-01-15');
    expect(getDateInput('dateTo').min).toBe('2025-01-15');
    await changeInOwnTask(getDateInput('dateTo'), '2025-01-20');

    expect(getReplaceQuery()).toEqual({ dateFrom: '2025-01-15', dateTo: '2025-01-20' });
  });

  it('shows the range that a cleared date leads to', async () => {
    renderLoadingPage();
    await changeInOwnTask(getDateInput('dateFrom'), '2025-01-15');

    await changeInOwnTask(getDateInput('dateFrom'), '');

    expect(getDateInput('dateFrom').value).toBe('2025-02-01');
  });

  it('keeps what is typed when the range of an earlier digit arrives', async () => {
    const { land } = renderLoadingPage();

    await changeInOwnTask(getDateInput('dateFrom'), '2025-01-01');
    await changeInOwnTask(getDateInput('dateFrom'), '2025-12-01');
    await land({ ...RANGE, dateFrom: '2025-01-01' });

    expect(getDateInput('dateFrom').value).toBe('2025-12-01');
  });

  it('shows the real range when the page lands on another one', async () => {
    const { land } = renderLoadingPage();

    await changeInOwnTask(getDateInput('dateFrom'), '2025-01-15');
    expect(getDateInput('dateFrom').value).toBe('2025-01-15');
    await land(RANGE);

    expect(getDateInput('dateFrom').value).toBe(RANGE.dateFrom);
  });
});
