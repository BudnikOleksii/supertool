import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
  SortOrder,
  TransactionResponseDto,
  TransactionSortBy,
  TransactionType,
} from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import type { TransactionListQuery, TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { getMaxSelectableDate } from '@supertool/entities/src/period/model/period';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { redirectToSavedTransaction } from './redirect-to-saved-transaction';

const { redirect, revalidatePath } = vi.hoisted(() => ({
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

const READ_SIZE = 100;
const FIRST_PAGE = 1;
const ROW_TOTAL = 120;
const FIRST_ROW_OF_SECOND_PAGE = 50;
const LAST_ROW_OF_SECOND_PAGE = 99;
const LAST_ROW = 119;
const VIEW = {
  type: 'expense',
  categoryId: 'category-1',
  search: 'coffee',
  sortBy: 'amount',
  sortOrder: 'asc',
} as const;
const VIEW_QUERY = { period: '2025-02', ...VIEW };

const findAll = vi.fn<TransactionsApi['findAll']>();
const TRANSACTIONS_API = createFakeBackendApi({ transactions: { findAll } }).transactions;

const answerWithRows = (total: number): void => {
  const rowList = Array.from(
    { length: total },
    (_row, index) => ({ id: `row-${String(index)}` }) as unknown as TransactionResponseDto,
  );

  findAll.mockImplementation(async ({ page = FIRST_PAGE, limit = READ_SIZE }) => ({
    data: rowList.slice((page - FIRST_PAGE) * limit, page * limit),
    meta: { page, limit, total },
  }));
};

const redirectTo = async (id: string, type: TransactionType = 'expense'): Promise<unknown> => {
  await redirectToSavedTransaction({
    transactionsApi: TRANSACTIONS_API,
    id,
    date: '2025-02-03',
    type,
    view: VIEW,
    listPeriod: { isAllMonths: false, period: '2024-11' },
    locale: 'en',
  });

  return redirect.mock.lastCall;
};

const prepareRedirect = (query: Record<string, string>) => [
  { href: { pathname: '/transactions', query }, locale: 'en' },
];

describe('redirectToSavedTransaction', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each([
    [FIRST_PAGE - FIRST_PAGE, VIEW_QUERY],
    [FIRST_ROW_OF_SECOND_PAGE, { ...VIEW_QUERY, page: '2' }],
    [LAST_ROW_OF_SECOND_PAGE, { ...VIEW_QUERY, page: '2' }],
    [LAST_ROW, { ...VIEW_QUERY, page: '3' }],
  ])('opens the page of the view that holds row %i', async (index, query) => {
    answerWithRows(ROW_TOTAL);

    expect(await redirectTo(`row-${String(index)}`)).toEqual(prepareRedirect(query));
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/transactions');
  });

  it('looks for the row in the month of its date, filtered and sorted like the view', async () => {
    answerWithRows(ROW_TOTAL);

    await redirectTo('row-0');

    expect(findAll).toHaveBeenCalledExactlyOnceWith({
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
      page: 1,
      limit: READ_SIZE,
      ...VIEW,
    });
  });

  it('opens the first page when the filters hide the row', async () => {
    answerWithRows(READ_SIZE);

    expect(await redirectTo('hidden-row')).toEqual(prepareRedirect(VIEW_QUERY));
    expect(findAll).toHaveBeenCalledOnce();
  });

  it('reads no page when the type of the row is not the one of the view', async () => {
    answerWithRows(ROW_TOTAL);

    expect(await redirectTo('row-50', 'income')).toEqual(prepareRedirect(VIEW_QUERY));
    expect(findAll).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/transactions');
  });

  it('opens the first page when the list cannot be read', async () => {
    findAll.mockRejectedValue(new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' }));

    expect(await redirectTo('row-0')).toEqual(prepareRedirect(VIEW_QUERY));
    expect(revalidatePath).toHaveBeenCalledOnce();
  });
});

interface StoredRow {
  id: string;
  date: string;
  amount: string;
  type: TransactionType;
  categoryId: string;
  note: string;
}

const DATE = '2025-02-03';
const NEWER_DATE = '2025-03-10';
const OLDER_DATE = '2025-01-05';
const NEWER_ROW_COUNT = 40;
const ROW_COUNT_OF_DATE = 120;
const OLDER_ROW_COUNT = 30;
const HIDDEN_ROW_COUNT = 7;
const FIRST_AMOUNT = 100;
const ID_DIGITS = 3;
const SAME_ORDER = 0;
const BEFORE = -1;
const AFTER = 1;
const COUNT_LIMIT = 1;
const FAILED_READ_COUNT = 1;
const MATCHING_ROW = { type: 'expense', categoryId: 'category-1', note: 'Morning coffee' } as const;
const ALL_MONTHS_QUERY = { period: '2024-11', allMonths: 'true', ...VIEW };

const buildRowId = (date: string, index: number): string =>
  `${date}-${String(index).padStart(ID_DIGITS, '0')}`;

const ID_ON_SECOND_PAGE = `${DATE}-060`;
const ID_ON_LATER_PAGE = `${DATE}-000`;
const OLDEST_ID = `${OLDER_DATE}-000`;

const buildRowList = (
  date: string,
  count: number,
  override: Partial<StoredRow> = {},
): Omit<StoredRow, 'amount'>[] =>
  Array.from({ length: count }, (_row, index) => ({
    ...MATCHING_ROW,
    date,
    ...override,
    id: `${buildRowId(date, index)}${override.id ?? ''}`,
  }));

const buildHiddenRowList = (date: string): Omit<StoredRow, 'amount'>[] => [
  ...buildRowList(date, HIDDEN_ROW_COUNT, { id: '-type', type: 'income' }),
  ...buildRowList(date, HIDDEN_ROW_COUNT, { id: '-category', categoryId: 'category-2' }),
  ...buildRowList(date, HIDDEN_ROW_COUNT, { id: '-note', note: 'Tea' }),
];

const HISTORY_ROW_LIST: StoredRow[] = [
  ...buildRowList(NEWER_DATE, NEWER_ROW_COUNT),
  ...buildRowList(DATE, ROW_COUNT_OF_DATE),
  ...buildRowList(OLDER_DATE, OLDER_ROW_COUNT),
  ...[NEWER_DATE, DATE, OLDER_DATE].flatMap(buildHiddenRowList),
].map((row, index) => Object.assign(row, { amount: `${String(FIRST_AMOUNT + index)}.00` }));

const checkIsListed = (row: StoredRow, query: TransactionListQuery): boolean =>
  (query.dateFrom === undefined || row.date >= query.dateFrom) &&
  (query.dateTo === undefined || row.date <= query.dateTo) &&
  (query.type === undefined || row.type === query.type) &&
  (query.categoryId === undefined || row.categoryId === query.categoryId) &&
  (query.search === undefined || row.note.includes(query.search));

const compareTexts = (first: string, second: string): number => {
  if (first === second) {
    return SAME_ORDER;
  }

  return first < second ? BEFORE : AFTER;
};

const prepareCompareRows =
  ({ sortBy = 'date', sortOrder = 'desc' }: TransactionListQuery) =>
  (first: StoredRow, second: StoredRow): number => {
    const order = compareTexts(first[sortBy], second[sortBy]);

    return (sortOrder === 'asc' ? order : -order) || compareTexts(second.id, first.id);
  };

const answerLikeApi = (rowList: StoredRow[]): void => {
  findAll.mockImplementation(async (query) => {
    const { page = FIRST_PAGE, limit = READ_SIZE } = query;
    const listedRowList = rowList.filter((row) => checkIsListed(row, query));
    listedRowList.sort(prepareCompareRows(query));

    return {
      data: listedRowList.slice(
        (page - FIRST_PAGE) * limit,
        page * limit,
      ) as unknown as TransactionResponseDto[],
      meta: { page, limit, total: listedRowList.length },
    };
  });
};

const failToAnswer = (checkIsFailing: (query: TransactionListQuery) => boolean): void => {
  answerLikeApi(HISTORY_ROW_LIST);
  const answer = findAll.getMockImplementation();
  findAll.mockImplementation(async (query) => {
    if (answer === undefined || checkIsFailing(query)) {
      throw new AppError({ code: UNKNOWN_ERROR_CODE, message: 'Down' });
    }

    return answer(query);
  });
};

interface SavedRow {
  id: string;
  date?: string;
  type?: TransactionType;
  sortBy?: TransactionSortBy;
  sortOrder?: SortOrder;
  period?: string | undefined;
}

const redirectToAllMonths = async ({
  id,
  date = DATE,
  type = 'expense',
  sortBy = 'date',
  sortOrder = 'desc',
  ...rest
}: SavedRow): Promise<unknown> => {
  await redirectToSavedTransaction({
    transactionsApi: TRANSACTIONS_API,
    id,
    date,
    type,
    view: { ...VIEW, sortBy, sortOrder },
    listPeriod: { isAllMonths: true, period: 'period' in rest ? rest.period : '2024-11' },
    locale: 'en',
  });

  return redirect.mock.lastCall;
};

describe('redirectToSavedTransaction with all months on', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it.each([
    { sortBy: 'date', sortOrder: 'desc', index: 119, query: {} },
    { sortBy: 'date', sortOrder: 'desc', index: 110, query: {} },
    { sortBy: 'date', sortOrder: 'desc', index: 109, query: { page: '2' } },
    { sortBy: 'date', sortOrder: 'desc', index: 60, query: { page: '2' } },
    { sortBy: 'date', sortOrder: 'desc', index: 59, query: { page: '3' } },
    { sortBy: 'date', sortOrder: 'desc', index: 0, query: { page: '4' } },
    { sortBy: 'date', sortOrder: 'asc', index: 100, query: {} },
    { sortBy: 'date', sortOrder: 'asc', index: 99, query: { page: '2' } },
    { sortBy: 'date', sortOrder: 'asc', index: 50, query: { page: '2' } },
    { sortBy: 'date', sortOrder: 'asc', index: 49, query: { page: '3' } },
    { sortBy: 'date', sortOrder: 'asc', index: 0, query: { page: '3' } },
    { sortBy: 'amount', sortOrder: 'asc', index: 9, query: {} },
    { sortBy: 'amount', sortOrder: 'asc', index: 10, query: { page: '2' } },
    { sortBy: 'amount', sortOrder: 'asc', index: 119, query: { page: '4' } },
    { sortBy: 'amount', sortOrder: 'desc', index: 99, query: { page: '2' } },
    { sortBy: 'amount', sortOrder: 'desc', index: 49, query: { page: '3' } },
  ] as const)(
    'opens the page of row $index of the day by $sortBy, $sortOrder',
    async ({ sortBy, sortOrder, index, query }) => {
      answerLikeApi(HISTORY_ROW_LIST);

      expect(await redirectToAllMonths({ id: buildRowId(DATE, index), sortBy, sortOrder })).toEqual(
        prepareRedirect({ ...ALL_MONTHS_QUERY, sortBy, sortOrder, ...query }),
      );
      expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/transactions');
    },
  );

  it.each([
    { sortOrder: 'desc', bound: { dateFrom: '2025-02-04' } },
    { sortOrder: 'asc', bound: { dateTo: '2025-02-02' } },
  ] as const)(
    'reads the day and counts the rows before it, $sortOrder',
    async ({ sortOrder, bound }) => {
      answerLikeApi(HISTORY_ROW_LIST);
      const view = { ...VIEW, sortBy: 'date', sortOrder };

      await redirectToAllMonths({ id: buildRowId(DATE, READ_SIZE), sortOrder });

      expect(findAll.mock.calls).toStrictEqual([
        [{ dateFrom: DATE, dateTo: DATE, page: 1, limit: READ_SIZE, ...view }],
        [{ ...bound, page: 1, limit: COUNT_LIMIT, ...view }],
      ]);
    },
  );

  it.each([
    { date: '2000-01-01', sortOrder: 'desc', query: { page: '4' } },
    { date: '2000-01-01', sortOrder: 'asc', query: {} },
    { date: getMaxSelectableDate(), sortOrder: 'desc', query: {} },
    { date: getMaxSelectableDate(), sortOrder: 'asc', query: { page: '4' } },
  ] as const)('finds a row of $date, $sortOrder', async ({ date, sortOrder, query }) => {
    answerLikeApi([...HISTORY_ROW_LIST, { ...MATCHING_ROW, id: 'edge', date, amount: '1.00' }]);

    expect(await redirectToAllMonths({ id: 'edge', date, sortOrder })).toEqual(
      prepareRedirect({ ...ALL_MONTHS_QUERY, sortBy: 'date', sortOrder, ...query }),
    );
  });

  it('names no month when the address of the form had none', async () => {
    answerLikeApi(HISTORY_ROW_LIST);

    expect(await redirectToAllMonths({ id: ID_ON_SECOND_PAGE, period: undefined })).toEqual(
      prepareRedirect({
        allMonths: 'true',
        page: '2',
        ...VIEW,
        sortBy: 'date',
        sortOrder: 'desc',
      }),
    );
  });
});

describe('redirectToSavedTransaction to the first page of all months', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('reads nothing when the type of the row is not the one of the view', async () => {
    answerLikeApi(HISTORY_ROW_LIST);

    expect(await redirectToAllMonths({ id: ID_ON_SECOND_PAGE, type: 'income' })).toEqual(
      prepareRedirect({ ...ALL_MONTHS_QUERY, sortBy: 'date', sortOrder: 'desc' }),
    );
    expect(findAll).not.toHaveBeenCalled();
  });

  it.each([
    { reason: 'category', sortBy: 'date' },
    { reason: 'category', sortBy: 'amount' },
    { reason: 'note', sortBy: 'date' },
    { reason: 'note', sortBy: 'amount' },
  ] as const)(
    'reads only the day when the $reason hides the row, by $sortBy',
    async ({ reason, sortBy }) => {
      answerLikeApi(HISTORY_ROW_LIST);

      expect(
        await redirectToAllMonths({
          id: `${OLDEST_ID}-${reason}`,
          date: OLDER_DATE,
          sortBy,
        }),
      ).toEqual(prepareRedirect({ ...ALL_MONTHS_QUERY, sortBy, sortOrder: 'desc' }));
      expect(findAll).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ dateFrom: OLDER_DATE, dateTo: OLDER_DATE }),
      );
    },
  );

  it.each<{
    name: string;
    sortBy: TransactionSortBy;
    checkIsFailing: (query: TransactionListQuery) => boolean;
  }>([
    {
      name: 'the day',
      sortBy: 'date',
      checkIsFailing: ({ dateFrom, dateTo }) => dateFrom === DATE && dateTo === DATE,
    },
    { name: 'the count', sortBy: 'date', checkIsFailing: ({ limit }) => limit === COUNT_LIMIT },
    {
      name: 'the list by amount',
      sortBy: 'amount',
      checkIsFailing: ({ dateFrom, page }) => dateFrom === undefined && page !== FIRST_PAGE,
    },
  ])('opens it when $name cannot be read', async ({ sortBy, checkIsFailing }) => {
    failToAnswer(checkIsFailing);

    expect(await redirectToAllMonths({ id: ID_ON_LATER_PAGE, sortBy })).toEqual(
      prepareRedirect({ ...ALL_MONTHS_QUERY, sortBy, sortOrder: 'desc' }),
    );
    expect(findAll.mock.calls.filter(([query]) => checkIsFailing(query))).toHaveLength(
      FAILED_READ_COUNT,
    );
    expect(revalidatePath).toHaveBeenCalledOnce();
  });
});
