import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
  CategoryBreakdownResponseDto,
  CategoryResponseDto,
  MonthlySummaryResponseDto,
  TransactionListResponseDto,
  TransactionResponseDto,
  TrendResponseDto,
  UserResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import type { ServerPorts } from '@supertool/core/src/ports/registry';
import type { FakeBackendApiOverrides } from '@supertool/port-fakes/src/create-fake-backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { fetchCategoryBreakdown } from './fetch-category-breakdown';
import { fetchCategoryList } from './fetch-category-list';
import { fetchLatestTransactionDate } from './fetch-latest-transaction-date';
import { fetchMonthlySummary } from './fetch-monthly-summary';
import { fetchMonthlyTrend } from './fetch-monthly-trend';
import { fetchProfile } from './fetch-profile';
import { fetchSignedInLocale } from './fetch-profile-locale';
import { fetchTransaction } from './fetch-transaction';
import { fetchTransactions } from './fetch-transactions';

const { getServerPorts, redirect } = vi.hoisted(() => ({
  getServerPorts: vi.fn<() => Promise<ServerPorts>>(),
  redirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect }));

vi.mock('@supertool/app-shell/src/composition/get-server-ports', () => ({ getServerPorts }));

const RANGE = { dateFrom: '2025-02-01', dateTo: '2025-02-28' };
const SUMMARY = { net: '10.00' } as unknown as MonthlySummaryResponseDto;
const BREAKDOWN = { currency: 'UAH' } as unknown as CategoryBreakdownResponseDto;
const TREND = { currency: 'UAH' } as unknown as TrendResponseDto;
const CATEGORY_LIST = [{ id: 'category-1' }] as unknown as CategoryResponseDto[];
const TRANSACTION = {
  id: 'transaction-1',
  date: '2025-02-03',
} as unknown as TransactionResponseDto;
const TRANSACTION_PAGE = { data: [TRANSACTION] } as unknown as TransactionListResponseDto;
const PROFILE = { id: 'user-1', locale: 'uk' } as unknown as UserResponseDto;

const FAILURE = new AppError({ code: UNKNOWN_ERROR_CODE, message: 'The API request failed' });
const SIGNED_OUT = new AppError({ code: ErrorCode.Unauthorized, message: 'No session' });
const NOT_FOUND = new AppError({ code: ErrorCode.NotFound, message: 'Not found' });

const answerWith = (backendApi: FakeBackendApiOverrides): void => {
  getServerPorts.mockResolvedValue(createFakeServerPorts({ backendApi }));
};

interface ReaderCase {
  name: string;
  read: () => Promise<unknown>;
  prepareBackendApi: (method: () => Promise<never>) => FakeBackendApiOverrides;
  success: { backendApi: FakeBackendApiOverrides; result: unknown };
}

const READER_CASE_LIST: ReaderCase[] = [
  {
    name: 'fetchMonthlySummary',
    read: () => fetchMonthlySummary(RANGE),
    prepareBackendApi: (getMonthlySummary) => ({ analytics: { getMonthlySummary } }),
    success: {
      backendApi: { analytics: { getMonthlySummary: async () => SUMMARY } },
      result: { status: 'success', summary: SUMMARY },
    },
  },
  {
    name: 'fetchCategoryBreakdown',
    read: () => fetchCategoryBreakdown(RANGE),
    prepareBackendApi: (getCategoryBreakdown) => ({ analytics: { getCategoryBreakdown } }),
    success: {
      backendApi: { analytics: { getCategoryBreakdown: async () => BREAKDOWN } },
      result: { status: 'success', breakdown: BREAKDOWN },
    },
  },
  {
    name: 'fetchMonthlyTrend',
    read: () => fetchMonthlyTrend(RANGE),
    prepareBackendApi: (getMonthlyTrend) => ({ analytics: { getMonthlyTrend } }),
    success: {
      backendApi: { analytics: { getMonthlyTrend: async () => TREND } },
      result: { status: 'success', trend: TREND },
    },
  },
  {
    name: 'fetchCategoryList',
    read: () => fetchCategoryList(),
    prepareBackendApi: (findAll) => ({ categories: { findAll } }),
    success: {
      backendApi: { categories: { findAll: async () => CATEGORY_LIST } },
      result: { status: 'success', categoryList: CATEGORY_LIST },
    },
  },
  {
    name: 'fetchTransaction',
    read: () => fetchTransaction('transaction-1'),
    prepareBackendApi: (findOne) => ({ transactions: { findOne } }),
    success: {
      backendApi: { transactions: { findOne: async () => TRANSACTION } },
      result: { status: 'success', transaction: TRANSACTION },
    },
  },
  {
    name: 'fetchTransactions',
    read: () => fetchTransactions({ ...RANGE, page: 1, limit: 20 }),
    prepareBackendApi: (findAll) => ({ transactions: { findAll } }),
    success: {
      backendApi: { transactions: { findAll: async () => TRANSACTION_PAGE } },
      result: { status: 'success', transactions: TRANSACTION_PAGE },
    },
  },
];

const rejectWith = (error: Error) => async (): Promise<never> => {
  throw error;
};

describe('read actions', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it.each(READER_CASE_LIST)('$name returns the data', async ({ read, success }) => {
    answerWith(success.backendApi);

    expect(await read()).toEqual(success.result);
  });

  it.each(READER_CASE_LIST)(
    '$name reports a failed read instead of an empty answer',
    async ({ read, prepareBackendApi }) => {
      answerWith(prepareBackendApi(rejectWith(FAILURE)));

      expect(await read()).toEqual({ status: 'error' });
      expect(redirect).not.toHaveBeenCalled();
    },
  );

  it.each(READER_CASE_LIST)(
    '$name sends a signed-out user to sign-in',
    async ({ read, prepareBackendApi }) => {
      answerWith(prepareBackendApi(rejectWith(SIGNED_OUT)));

      await read();

      expect(redirect).toHaveBeenCalledExactlyOnceWith({ href: '/sign-in', locale: 'en' });
    },
  );
});

describe('fetchTransaction', () => {
  it('tells a missing transaction from a failed read', async () => {
    answerWith({ transactions: { findOne: rejectWith(NOT_FOUND) } });

    expect(await fetchTransaction('transaction-1')).toEqual({ status: 'notFound' });
  });
});

describe('fetchLatestTransactionDate', () => {
  it('asks for the newest transaction by date', async () => {
    const findAll = vi.fn().mockResolvedValue(TRANSACTION_PAGE);
    answerWith({ transactions: { findAll } });

    expect(await fetchLatestTransactionDate()).toBe('2025-02-03');
    expect(findAll).toHaveBeenCalledExactlyOnceWith({
      page: 1,
      limit: 1,
      sortBy: 'date',
      sortOrder: 'desc',
    });
  });

  it('has no date when there is no transaction or when the read failed', async () => {
    answerWith({ transactions: { findAll: async () => ({ ...TRANSACTION_PAGE, data: [] }) } });
    expect(await fetchLatestTransactionDate()).toBeNull();

    answerWith({ transactions: { findAll: rejectWith(FAILURE) } });
    expect(await fetchLatestTransactionDate()).toBeNull();
  });
});

describe('fetchProfile', () => {
  it('returns the profile, and its locale after a sign-in', async () => {
    answerWith({ users: { me: async () => PROFILE } });

    expect(await fetchProfile()).toBe(PROFILE);
    expect(await fetchSignedInLocale()).toBe('uk');
  });

  it.each([
    ['nobody is signed in', SIGNED_OUT],
    ['the API is unreachable', FAILURE],
  ])('returns null when %s', async (_name, error) => {
    answerWith({ users: { me: rejectWith(error) } });

    expect(await fetchProfile()).toBeNull();
    expect(await fetchSignedInLocale()).toBeNull();
  });

  it('lets an error through that is not an AppError', async () => {
    const error = new TypeError('bug');
    answerWith({ users: { me: rejectWith(error) } });

    await expect(fetchProfile()).rejects.toBe(error);
  });
});
