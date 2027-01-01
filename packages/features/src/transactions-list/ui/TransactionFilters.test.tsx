import type { FC, PropsWithChildren } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { startTransition, use, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { LatestQueryProvider } from '@supertool/lib/src/i18n-navigation/LatestQueryProvider';

import type { TransactionsSearchParams } from '../model/parse-transactions-search-params';

import { TransactionFilters } from './TransactionFilters';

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
  searchLabel?: string;
}

const { renderStubSelect } = vi.hoisted(() => ({
  renderStubSelect:
    () =>
    ({ value, onValueChange, optionList, ariaLabel, searchLabel }: StubProps) => (
      <select
        aria-label={ariaLabel ?? searchLabel}
        value={value}
        onChange={(event) => {
          onValueChange(event.target.value);
        }}
      >
        <option value="" />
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

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/transactions',
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => searchParams.value,
}));

const MESSAGES = {
  category: {
    picker: {
      placeholder: 'Select a category',
      allCategories: 'All categories',
      allInCategory: 'All {category}',
    },
  },
  transactionsList: {
    filters: {
      searchLabel: 'Search transactions by note',
      searchPlaceholder: 'Search notes…',
      typeLabel: 'Filter by type',
      typeAll: 'All types',
      typeIncome: 'Income',
      typeExpense: 'Expense',
      categoryAll: 'All categories',
      sortByLabel: 'Sort by',
      sortByDate: 'Date',
      sortByAmount: 'Amount',
      sortOrderLabel: 'Sort order',
      sortOrderDescending: 'Descending',
      sortOrderAscending: 'Ascending',
      clear: 'Clear filters',
    },
  },
};

const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    <LatestQueryProvider>{children}</LatestQueryProvider>
  </NextIntlClientProvider>
);

const TIMESTAMP = '2025-02-03T00:00:00.000Z';

const SEARCH_DEBOUNCE_DELAY_MS = 300;

const CATEGORY_LIST: CategoryResponseDto[] = [
  {
    id: 'food',
    name: 'Food',
    type: 'expense',
    parentId: null,
    monthlyLimit: null,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
  },
  {
    id: 'salary',
    name: 'Salary',
    type: 'income',
    parentId: null,
    monthlyLimit: null,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
  },
];

const buildParams = (
  overrides: Partial<TransactionsSearchParams> = {},
): TransactionsSearchParams => ({
  period: '2025-03',
  isAllMonths: false,
  page: 3,
  sortBy: 'date',
  sortOrder: 'desc',
  ...overrides,
});

const setSearchParams = (params: TransactionsSearchParams): void => {
  const { period, page, isAllMonths, type, categoryId, search, sortBy, sortOrder } = params;

  searchParams.value = new URLSearchParams({
    period,
    page: String(page),
    ...(isAllMonths ? { allMonths: 'true' } : {}),
    ...(type === undefined ? {} : { type }),
    ...(categoryId === undefined ? {} : { categoryId }),
    ...(search === undefined ? {} : { search }),
    sortBy,
    sortOrder,
  });
};

const renderFilters = (params: TransactionsSearchParams) => {
  setSearchParams(params);
  const { rerender } = render(<TransactionFilters categoryList={CATEGORY_LIST} params={params} />, {
    wrapper: TestMessages,
  });

  return {
    arriveWith: (nextParams: TransactionsSearchParams): void => {
      setSearchParams(nextParams);
      rerender(<TransactionFilters categoryList={CATEGORY_LIST} params={nextParams} />);
    },
  };
};

const getReplaceQuery = (): Record<string, string> => {
  const [call] = replace.mock.calls;
  const [href] = call ?? [];

  return href.query;
};

const typeSearch = (value: string): void => {
  fireEvent.change(screen.getByLabelText('Search transactions by note'), { target: { value } });
};

const waitForDebounce = (): void => {
  act(() => {
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_DELAY_MS);
  });
};

const changeSearch = (value: string): void => {
  typeSearch(value);
  waitForDebounce();
};

const clickClear = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
};

const expectSearchField = (value: string): void => {
  expect(screen.getByLabelText('Search transactions by note')).toHaveProperty('value', value);
};

const LoadingPage: FC<{ params: TransactionsSearchParams }> = ({ params }) => {
  const [loadedParams, setLoadedParams] = useState<
    TransactionsSearchParams | Promise<TransactionsSearchParams>
  >(params);

  replace.mockImplementation(() => {
    startTransition(() => {
      setLoadedParams(new Promise<TransactionsSearchParams>(() => {}));
    });
  });

  return (
    <TransactionFilters
      categoryList={CATEGORY_LIST}
      params={loadedParams instanceof Promise ? use(loadedParams) : loadedParams}
    />
  );
};

const selectTypeInOwnTask = async (value: string): Promise<void> => {
  await act(async () => {
    fireEvent.change(screen.getByLabelText('Filter by type'), { target: { value } });
  });
};

const changeSearchInOwnTask = async (value: string): Promise<void> => {
  typeSearch(value);
  await act(async () => {
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_DELAY_MS);
  });
};

const expectLastQuery = (query: Record<string, string>): void => {
  expect(replace).toHaveBeenLastCalledWith({ pathname: '/transactions', query }, { scroll: false });
};

describe('TransactionFilters', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    searchParams.value = new URLSearchParams();
  });

  it('writes the type param and resets the page', () => {
    renderFilters(buildParams());

    fireEvent.change(screen.getByLabelText('Filter by type'), { target: { value: 'expense' } });

    const query = getReplaceQuery();
    expect(query).toMatchObject({ period: '2025-03', type: 'expense' });
    expect(query).not.toHaveProperty('page');
  });

  it('writes the category param and resets the page', () => {
    renderFilters(buildParams());

    fireEvent.click(screen.getByRole('button', { name: 'All categories' }));
    fireEvent.click(screen.getByRole('option', { name: 'Food' }));

    const query = getReplaceQuery();
    expect(query).toMatchObject({ period: '2025-03', categoryId: 'food' });
    expect(query).not.toHaveProperty('page');
  });

  it('clears a stale categoryId that is not a valid category', () => {
    renderFilters(buildParams({ categoryId: 'deleted-category' }));

    const query = getReplaceQuery();
    expect(query).not.toHaveProperty('categoryId');
    expect(query).toMatchObject({ period: '2025-03' });
  });

  it('clears a categoryId whose type does not match the active type filter', () => {
    renderFilters(buildParams({ type: 'expense', categoryId: 'salary' }));

    const query = getReplaceQuery();
    expect(query).not.toHaveProperty('categoryId');
    expect(query).toMatchObject({ type: 'expense' });
  });

  it('keeps a valid categoryId without auto-clearing', () => {
    renderFilters(buildParams({ type: 'expense', categoryId: 'food' }));

    expect(replace).not.toHaveBeenCalled();
  });

  it('writes the sortBy param and resets the page', () => {
    renderFilters(buildParams());

    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'amount' } });

    const query = getReplaceQuery();
    expect(query).toMatchObject({ period: '2025-03', sortBy: 'amount' });
    expect(query).not.toHaveProperty('page');
  });

  it('clears the filters while preserving the period and sort', () => {
    renderFilters(buildParams({ type: 'expense', categoryId: 'food' }));

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    const query = getReplaceQuery();
    expect(query).toMatchObject({
      period: '2025-03',
      sortBy: 'date',
      sortOrder: 'desc',
    });
    expect(query).not.toHaveProperty('type');
    expect(query).not.toHaveProperty('categoryId');
    expect(query).not.toHaveProperty('page');
  });

  it('does not render the clear control when no filters are active', () => {
    renderFilters(buildParams());

    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  });
});

describe('TransactionFilters while the address keeps a stale category', () => {
  const STALE_CATEGORY = { categoryId: 'deleted-category' };

  afterEach(() => {
    vi.clearAllMocks();
    searchParams.value = new URLSearchParams();
  });

  it('clears it again when another month arrives with it', () => {
    const { arriveWith } = renderFilters(buildParams(STALE_CATEGORY));
    expectLastQuery({ period: '2025-03', sortBy: 'date', sortOrder: 'desc' });

    arriveWith(buildParams({ ...STALE_CATEGORY, period: '2025-04' }));

    expectLastQuery({ period: '2025-04', sortBy: 'date', sortOrder: 'desc' });
  });

  it('clears it only once while the address stays the same', () => {
    const { arriveWith } = renderFilters(buildParams(STALE_CATEGORY));

    arriveWith(buildParams(STALE_CATEGORY));
    arriveWith(buildParams());

    expect(replace).toHaveBeenCalledOnce();
  });
});

describe('TransactionFilters search box', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    searchParams.value = new URLSearchParams();
  });

  it('debounces the typed search term into the URL and resets the page', () => {
    vi.useFakeTimers();
    renderFilters(buildParams());
    changeSearch('coffee');

    const query = getReplaceQuery();
    expect(query).toMatchObject({ period: '2025-03', search: 'coffee' });
    expect(query).not.toHaveProperty('page');
  });

  it('removes the search param when the box is cleared', () => {
    vi.useFakeTimers();
    renderFilters(buildParams({ search: 'coffee' }));
    changeSearch('');

    const query = getReplaceQuery();
    expect(query).not.toHaveProperty('search');
    expect(query).toMatchObject({ period: '2025-03' });
  });
});

describe('TransactionFilters search field and its own URL updates', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    searchParams.value = new URLSearchParams();
  });

  it('keeps the text typed after an update was sent, and sends it afterwards', () => {
    const { arriveWith } = renderFilters(buildParams());
    changeSearch('cof');
    typeSearch('coffee');

    arriveWith(buildParams({ search: 'cof' }));

    expectSearchField('coffee');
    waitForDebounce();
    expect(replace).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: expect.objectContaining({ search: 'coffee' }) }),
      { scroll: false },
    );
  });

  it('keeps the text while two sent updates arrive one after the other', () => {
    const { arriveWith } = renderFilters(buildParams());
    changeSearch('cof');
    changeSearch('coffee');

    arriveWith(buildParams({ search: 'cof' }));
    expectSearchField('coffee');

    arriveWith(buildParams({ search: 'coffee' }));
    expectSearchField('coffee');
  });

  it('keeps the text typed back to an older update, whatever arrives after it', () => {
    const { arriveWith } = renderFilters(buildParams());
    changeSearch('cof');
    changeSearch('coffee');
    typeSearch('cof');

    arriveWith(buildParams({ search: 'cof' }));
    arriveWith(buildParams({ search: 'coffee' }));

    expectSearchField('cof');
    waitForDebounce();
    expect(replace).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: expect.objectContaining({ search: 'cof' }) }),
      { scroll: false },
    );
  });

  it('keeps a trailing space when the trimmed value arrives', () => {
    const { arriveWith } = renderFilters(buildParams());
    changeSearch('cof ');

    expect(getReplaceQuery()).toMatchObject({ search: 'cof' });

    arriveWith(buildParams({ search: 'cof' }));

    expectSearchField('cof ');
  });
});

describe('TransactionFilters search field and foreign URL updates', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    searchParams.value = new URLSearchParams();
  });

  it('shows another search from outside, and an empty field when it is gone', () => {
    const { arriveWith } = renderFilters(buildParams({ search: 'tea' }));

    arriveWith(buildParams({ search: 'rent' }));
    expectSearchField('rent');

    arriveWith(buildParams());
    expectSearchField('');
  });

  it('follows back and forward after an own update has arrived', () => {
    const { arriveWith } = renderFilters(buildParams({ search: 'tea' }));
    changeSearch('coffee');
    arriveWith(buildParams({ search: 'coffee' }));

    arriveWith(buildParams({ search: 'tea' }));
    expectSearchField('tea');

    arriveWith(buildParams({ search: 'coffee' }));
    expectSearchField('coffee');
  });

  it('drops the unsent text when another search arrives before the debounce ends', () => {
    const { arriveWith } = renderFilters(buildParams());
    typeSearch('cof');

    arriveWith(buildParams({ search: 'rent' }));
    waitForDebounce();

    expectSearchField('rent');
    expect(replace).not.toHaveBeenCalled();
  });

  it('keeps the spaces around the typed text when the same search arrives from outside', () => {
    const { arriveWith } = renderFilters(buildParams());
    typeSearch('rent ');

    arriveWith(buildParams({ search: 'rent' }));

    expectSearchField('rent ');
  });

  it('shows a link with a text that was sent and then deleted before anything arrived', () => {
    const { arriveWith } = renderFilters(buildParams());
    changeSearch('coffee');
    changeSearch('');

    arriveWith(buildParams({ search: 'coffee' }));

    expectSearchField('coffee');
  });
});

describe('TransactionFilters search field and the clear control', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    searchParams.value = new URLSearchParams();
  });

  it('empties the field when the URL has a search', () => {
    const { arriveWith } = renderFilters(buildParams({ search: 'tea' }));

    clickClear();
    arriveWith(buildParams());

    expectSearchField('');
  });

  it('empties the field when an own update was in flight', () => {
    const { arriveWith } = renderFilters(buildParams({ search: 'tea' }));
    changeSearch('coffee');

    clickClear();
    arriveWith(buildParams());

    expectSearchField('');
  });

  it('empties the field at once and drops the unsent text', () => {
    renderFilters(buildParams({ type: 'expense' }));
    typeSearch('coffee');

    clickClear();
    expectSearchField('');

    waitForDebounce();
    expect(replace).toHaveBeenCalledOnce();
  });
});

describe('TransactionFilters while the last change still loads', () => {
  const LOADED_QUERY = { period: '2025-03', sortBy: 'date', sortOrder: 'desc' };

  beforeEach(() => {
    vi.useFakeTimers();
    setSearchParams(buildParams());
    render(<LoadingPage params={buildParams()} />, { wrapper: TestMessages });
  });

  afterEach(() => {
    replace.mockReset();
    vi.useRealTimers();
    searchParams.value = new URLSearchParams();
  });

  it('keeps the search when a filter changes', async () => {
    await changeSearchInOwnTask('coffee');
    await selectTypeInOwnTask('expense');

    expectLastQuery({ ...LOADED_QUERY, search: 'coffee', type: 'expense' });
    expectSearchField('coffee');
  });

  it('keeps the filter when a search is sent', async () => {
    await selectTypeInOwnTask('expense');
    await changeSearchInOwnTask('coffee');

    expectLastQuery({ ...LOADED_QUERY, search: 'coffee', type: 'expense' });
  });
});

describe('TransactionFilters while all months are shown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    renderFilters(buildParams({ isAllMonths: true, type: 'expense' }));
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    searchParams.value = new URLSearchParams();
  });

  it.each([
    {
      name: 'the search',
      change: () => {
        changeSearch('coffee');
      },
      query: { type: 'expense', search: 'coffee', sortBy: 'date', sortOrder: 'desc' },
    },
    {
      name: 'the type',
      change: () => {
        fireEvent.change(screen.getByLabelText('Filter by type'), { target: { value: 'income' } });
      },
      query: { type: 'income', sortBy: 'date', sortOrder: 'desc' },
    },
    {
      name: 'the category',
      change: () => {
        fireEvent.click(screen.getByRole('button', { name: 'All categories' }));
        fireEvent.click(screen.getByRole('option', { name: 'Food' }));
      },
      query: { type: 'expense', categoryId: 'food', sortBy: 'date', sortOrder: 'desc' },
    },
    {
      name: 'the sort field',
      change: () => {
        fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'amount' } });
      },
      query: { type: 'expense', sortBy: 'amount', sortOrder: 'desc' },
    },
    {
      name: 'the sort order',
      change: () => {
        fireEvent.change(screen.getByLabelText('Sort order'), { target: { value: 'asc' } });
      },
      query: { type: 'expense', sortBy: 'date', sortOrder: 'asc' },
    },
    {
      name: '"Clear filters"',
      change: clickClear,
      query: { sortBy: 'date', sortOrder: 'desc' },
    },
  ])('keeps them and the month with a change of $name', ({ change, query }) => {
    change();

    expect(replace).toHaveBeenCalledExactlyOnceWith(
      { pathname: '/transactions', query: { period: '2025-03', allMonths: 'true', ...query } },
      { scroll: false },
    );
  });
});
