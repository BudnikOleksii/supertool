import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Env } from '../../app/env.schema';
import type { UsersService } from '../users/users.service';
import type { AnalyticsRepository } from './analytics.repository';

import { AnalyticsCacheService } from './analytics-cache.service';
import { AnalyticsScopeService } from './analytics-scope.service';
import { AnalyticsService } from './analytics.service';

const EXPECTED_TWO_CALLS = 2;

const buildQuery = (): { dateFrom: string; dateTo: string } => ({
  dateFrom: '2025-02-01',
  dateTo: '2025-02-28',
});

const buildAnalyticsService = (
  analyticsRepository: Partial<AnalyticsRepository>,
  usersService: Partial<UsersService>,
  analyticsCache: AnalyticsCacheService = new AnalyticsCacheService(),
): AnalyticsService =>
  new AnalyticsService(
    analyticsRepository as unknown as AnalyticsRepository,
    new AnalyticsScopeService(
      usersService as unknown as UsersService,
      { APP_TIME_ZONE: 'Europe/Kyiv' } as unknown as Env,
    ),
    analyticsCache,
  );

afterEach(() => {
  vi.useRealTimers();
});

describe('AnalyticsService', () => {
  it('scopes the summary to the user default currency and forwards the date window', async () => {
    const expectedSummary = {
      income: '300.00',
      expense: '120.50',
      net: '179.50',
      currency: 'UAH',
    };
    const getMonthlySummary = vi.fn().mockResolvedValue(expectedSummary);
    const findDefaultCurrency = vi.fn().mockResolvedValue('UAH');
    const service = buildAnalyticsService({ getMonthlySummary }, { findDefaultCurrency });

    const actual = await service.getMonthlySummary('user-id', buildQuery());

    expect(findDefaultCurrency).toHaveBeenCalledWith('user-id');
    expect(getMonthlySummary).toHaveBeenCalledWith({
      userId: 'user-id',
      currency: 'UAH',
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
    });
    expect(actual).toEqual(expectedSummary);
  });

  it('returns zero figures without querying when the user has no default currency', async () => {
    const getMonthlySummary = vi.fn();
    const findDefaultCurrency = vi.fn().mockResolvedValue(null);
    const service = buildAnalyticsService({ getMonthlySummary }, { findDefaultCurrency });

    const actual = await service.getMonthlySummary('user-id', buildQuery());

    expect(actual).toEqual({ income: '0.00', expense: '0.00', net: '0.00', currency: '' });
    expect(getMonthlySummary).not.toHaveBeenCalled();
  });

  it('scopes the breakdown to the user default currency and forwards the date window', async () => {
    const expectedBreakdown = {
      breakdown: [{ categoryId: 'cat-1', categoryName: 'Groceries', total: '120.50', share: 100 }],
      totalExpense: '120.50',
      currency: 'UAH',
    };
    const getCategoryBreakdown = vi.fn().mockResolvedValue(expectedBreakdown);
    const findDefaultCurrency = vi.fn().mockResolvedValue('UAH');
    const service = buildAnalyticsService({ getCategoryBreakdown }, { findDefaultCurrency });

    const actual = await service.getCategoryBreakdown('user-id', buildQuery());

    expect(findDefaultCurrency).toHaveBeenCalledWith('user-id');
    expect(getCategoryBreakdown).toHaveBeenCalledWith({
      userId: 'user-id',
      currency: 'UAH',
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
    });
    expect(actual).toEqual(expectedBreakdown);
  });

  it('returns an empty breakdown without querying when the user has no default currency', async () => {
    const getCategoryBreakdown = vi.fn();
    const findDefaultCurrency = vi.fn().mockResolvedValue(null);
    const service = buildAnalyticsService({ getCategoryBreakdown }, { findDefaultCurrency });

    const actual = await service.getCategoryBreakdown('user-id', buildQuery());

    expect(actual).toEqual({ breakdown: [], totalExpense: '0.00', currency: '' });
    expect(getCategoryBreakdown).not.toHaveBeenCalled();
  });

  it('scopes the trend to the user default currency and forwards the date window', async () => {
    const expectedTrend = {
      trend: [
        { month: '2025-01', income: '300.00', expense: '120.50' },
        { month: '2025-02', income: '0.00', expense: '0.00' },
      ],
      currency: 'UAH',
    };
    const getMonthlyTrend = vi.fn().mockResolvedValue(expectedTrend);
    const findDefaultCurrency = vi.fn().mockResolvedValue('UAH');
    const service = buildAnalyticsService({ getMonthlyTrend }, { findDefaultCurrency });

    const actual = await service.getMonthlyTrend('user-id', {
      dateFrom: '2024-03-01',
      dateTo: '2025-02-28',
    });

    expect(findDefaultCurrency).toHaveBeenCalledWith('user-id');
    expect(getMonthlyTrend).toHaveBeenCalledWith({
      userId: 'user-id',
      currency: 'UAH',
      dateFrom: '2024-03-01',
      dateTo: '2025-02-28',
    });
    expect(actual).toEqual(expectedTrend);
  });

  it('returns an empty trend without querying when the user has no default currency', async () => {
    const getMonthlyTrend = vi.fn();
    const findDefaultCurrency = vi.fn().mockResolvedValue(null);
    const service = buildAnalyticsService({ getMonthlyTrend }, { findDefaultCurrency });

    const actual = await service.getMonthlyTrend('user-id', {
      dateFrom: '2024-03-01',
      dateTo: '2025-02-28',
    });

    expect(actual).toEqual({ trend: [], currency: '' });
    expect(getMonthlyTrend).not.toHaveBeenCalled();
  });

  describe('top categories and daily spending', () => {
    it('scopes top categories to the default currency and applies the default limit', async () => {
      const expectedTopCategories = {
        categories: [
          {
            rank: 1,
            categoryId: 'cat-1',
            categoryName: 'Food',
            total: '120.50',
            share: 100,
            transactionCount: 3,
          },
        ],
        totalExpense: '120.50',
        currency: 'UAH',
      };
      const getTopCategories = vi.fn().mockResolvedValue(expectedTopCategories);
      const findDefaultCurrency = vi.fn().mockResolvedValue('UAH');
      const service = buildAnalyticsService({ getTopCategories }, { findDefaultCurrency });

      const actual = await service.getTopCategories('user-id', buildQuery());

      expect(findDefaultCurrency).toHaveBeenCalledWith('user-id');
      expect(getTopCategories).toHaveBeenCalledWith({
        userId: 'user-id',
        currency: 'UAH',
        dateFrom: '2025-02-01',
        dateTo: '2025-02-28',
        limit: 5,
      });
      expect(actual).toEqual(expectedTopCategories);
    });

    it('forwards an explicit top categories limit to the repository', async () => {
      const getTopCategories = vi.fn().mockResolvedValue({
        categories: [],
        totalExpense: '0.00',
        currency: 'UAH',
      });
      const findDefaultCurrency = vi.fn().mockResolvedValue('UAH');
      const service = buildAnalyticsService({ getTopCategories }, { findDefaultCurrency });

      await service.getTopCategories('user-id', { ...buildQuery(), limit: 3 });

      expect(getTopCategories).toHaveBeenCalledWith({
        userId: 'user-id',
        currency: 'UAH',
        dateFrom: '2025-02-01',
        dateTo: '2025-02-28',
        limit: 3,
      });
    });

    it('returns empty top categories without querying when the user has no default currency', async () => {
      const getTopCategories = vi.fn();
      const findDefaultCurrency = vi.fn().mockResolvedValue(null);
      const service = buildAnalyticsService({ getTopCategories }, { findDefaultCurrency });

      const actual = await service.getTopCategories('user-id', buildQuery());

      expect(actual).toEqual({ categories: [], totalExpense: '0.00', currency: '' });
      expect(getTopCategories).not.toHaveBeenCalled();
    });

    it('scopes daily spending to the default currency and forwards the date window', async () => {
      const expectedDailySpending = {
        days: [{ date: '2025-02-01', total: '45.99', transactionCount: 2 }],
        totalExpense: '45.99',
        currency: 'UAH',
      };
      const getDailySpending = vi.fn().mockResolvedValue(expectedDailySpending);
      const findDefaultCurrency = vi.fn().mockResolvedValue('UAH');
      const service = buildAnalyticsService({ getDailySpending }, { findDefaultCurrency });

      const actual = await service.getDailySpending('user-id', buildQuery());

      expect(findDefaultCurrency).toHaveBeenCalledWith('user-id');
      expect(getDailySpending).toHaveBeenCalledWith({
        userId: 'user-id',
        currency: 'UAH',
        dateFrom: '2025-02-01',
        dateTo: '2025-02-28',
      });
      expect(actual).toEqual(expectedDailySpending);
    });

    it('returns empty daily spending without querying when the user has no default currency', async () => {
      const getDailySpending = vi.fn();
      const findDefaultCurrency = vi.fn().mockResolvedValue(null);
      const service = buildAnalyticsService({ getDailySpending }, { findDefaultCurrency });

      const actual = await service.getDailySpending('user-id', buildQuery());

      expect(actual).toEqual({ days: [], totalExpense: '0.00', currency: '' });
      expect(getDailySpending).not.toHaveBeenCalled();
    });
  });

  describe('by category', () => {
    it('scopes the by-category totals to the default currency and forwards the date window', async () => {
      const expectedByCategory = {
        categories: [
          {
            categoryId: 'cat-1',
            categoryName: 'Food',
            parentId: null,
            type: 'expense',
            total: '120.50',
            transactionCount: 3,
            monthlyLimit: null,
          },
        ],
        currency: 'UAH',
      };
      const getByCategoryTotals = vi.fn().mockResolvedValue(expectedByCategory);
      const findDefaultCurrency = vi.fn().mockResolvedValue('UAH');
      const service = buildAnalyticsService({ getByCategoryTotals }, { findDefaultCurrency });

      const actual = await service.getByCategory('user-id', buildQuery());

      expect(findDefaultCurrency).toHaveBeenCalledWith('user-id');
      expect(getByCategoryTotals).toHaveBeenCalledWith({
        userId: 'user-id',
        currency: 'UAH',
        dateFrom: '2025-02-01',
        dateTo: '2025-02-28',
        hasMonthlyLimits: false,
      });
      expect(actual).toEqual(expectedByCategory);
    });

    it('returns empty categories without querying when the user has no default currency', async () => {
      const getByCategoryTotals = vi.fn();
      const findDefaultCurrency = vi.fn().mockResolvedValue(null);
      const service = buildAnalyticsService({ getByCategoryTotals }, { findDefaultCurrency });

      const actual = await service.getByCategory('user-id', buildQuery());

      expect(actual).toEqual({ categories: [], currency: '' });
      expect(getByCategoryTotals).not.toHaveBeenCalled();
    });

    it.each([
      { title: 'the month that has ended', month: '2027-01', lastDay: '31', hasLimits: true },
      { title: 'the month that has begun', month: '2027-02', lastDay: '28', hasLimits: false },
    ])(
      'does not serve totals of $title when their query ran over the turn of the month',
      async ({ month, lastDay, hasLimits }) => {
        vi.useFakeTimers({ now: new Date('2027-01-31T21:59:59Z'), toFake: ['Date'] });
        const emptyTotals = { categories: [], currency: 'UAH' };
        const getByCategoryTotals = vi.fn().mockImplementation(async () => {
          vi.setSystemTime(new Date('2027-01-31T22:00:01Z'));

          return emptyTotals;
        });
        const findDefaultCurrency = vi.fn().mockResolvedValue('UAH');
        const service = buildAnalyticsService({ getByCategoryTotals }, { findDefaultCurrency });
        const query = { dateFrom: `${month}-01`, dateTo: `${month}-${lastDay}` };

        await service.getByCategory('user-id', query);
        await service.getByCategory('user-id', query);

        const expectedCall = { userId: 'user-id', currency: 'UAH', ...query };
        expect(getByCategoryTotals.mock.calls).toEqual([
          [{ ...expectedCall, hasMonthlyLimits: hasLimits }],
          [{ ...expectedCall, hasMonthlyLimits: !hasLimits }],
        ]);
      },
    );
  });

  describe('cache-through behaviour', () => {
    it('serves a repeated summary from cache without recomputing', async () => {
      const expectedSummary = {
        income: '300.00',
        expense: '120.50',
        net: '179.50',
        currency: 'UAH',
      };
      const getMonthlySummary = vi.fn().mockResolvedValue(expectedSummary);
      const findDefaultCurrency = vi.fn().mockResolvedValue('UAH');
      const service = buildAnalyticsService({ getMonthlySummary }, { findDefaultCurrency });

      const first = await service.getMonthlySummary('user-id', buildQuery());
      const second = await service.getMonthlySummary('user-id', buildQuery());

      expect(getMonthlySummary).toHaveBeenCalledTimes(1);
      expect(first).toEqual(expectedSummary);
      expect(second).toEqual(expectedSummary);
    });

    it('recomputes after the acting user cache is invalidated', async () => {
      const expectedSummary = {
        income: '300.00',
        expense: '120.50',
        net: '179.50',
        currency: 'UAH',
      };
      const getMonthlySummary = vi.fn().mockResolvedValue(expectedSummary);
      const findDefaultCurrency = vi.fn().mockResolvedValue('UAH');
      const analyticsCache = new AnalyticsCacheService();
      const service = buildAnalyticsService(
        { getMonthlySummary },
        { findDefaultCurrency },
        analyticsCache,
      );

      await service.getMonthlySummary('user-id', buildQuery());
      analyticsCache.invalidateUser('user-id');
      await service.getMonthlySummary('user-id', buildQuery());

      expect(getMonthlySummary).toHaveBeenCalledTimes(EXPECTED_TWO_CALLS);
    });

    it('never serves one user cached payload to another user', async () => {
      const getMonthlySummary = vi
        .fn()
        .mockResolvedValueOnce({ income: '10.00', expense: '0.00', net: '10.00', currency: 'UAH' })
        .mockResolvedValueOnce({
          income: '20.00',
          expense: '0.00',
          net: '20.00',
          currency: 'UAH',
        });
      const findDefaultCurrency = vi.fn().mockResolvedValue('UAH');
      const service = buildAnalyticsService({ getMonthlySummary }, { findDefaultCurrency });

      const forUserA = await service.getMonthlySummary('user-a', buildQuery());
      const forUserB = await service.getMonthlySummary('user-b', buildQuery());

      expect(getMonthlySummary).toHaveBeenCalledTimes(EXPECTED_TWO_CALLS);
      expect(forUserA.income).toBe('10.00');
      expect(forUserB.income).toBe('20.00');
    });
  });
});
