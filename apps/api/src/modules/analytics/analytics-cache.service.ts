import { Injectable } from '@nestjs/common';

import { ANALYTICS_CACHE_TTL_MS } from '@supertool/config/src/api-limits/analytics';
import type { ObjectValuesUnion } from '@supertool/core/src/primitives/utility-types/object-values-union';

export const ANALYTICS_ENDPOINT = {
  summary: 'summary',
  breakdown: 'breakdown',
  trend: 'trend',
  topCategories: 'top-categories',
  dailySpending: 'daily-spending',
  byCategory: 'by-category',
  byCategoryWithLimits: 'by-category-with-limits',
} as const;

export type AnalyticsEndpoint = ObjectValuesUnion<typeof ANALYTICS_ENDPOINT>;

interface AnalyticsCacheKeyParams {
  endpoint: AnalyticsEndpoint;
  dateFrom: string;
  dateTo: string;
  limit: number | undefined;
  currency: string;
}

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

export const getAnalyticsCacheKey = ({
  endpoint,
  dateFrom,
  dateTo,
  limit,
  currency,
}: AnalyticsCacheKeyParams): string =>
  `analytics:${endpoint}:${dateFrom}:${dateTo}:${limit ?? ''}:${currency}`;

@Injectable()
export class AnalyticsCacheService {
  private readonly store = new Map<string, Map<string, CacheEntry>>();

  async getOrCompute<T>(userId: string, key: string, compute: () => Promise<T>): Promise<T> {
    const liveEntry = this.readLiveEntry(userId, key);

    if (liveEntry !== undefined) {
      // oxlint-disable-next-line typescript/consistent-type-assertions -- an entry is written only by getOrCompute<T> under a key that fixes T
      return structuredClone(liveEntry.value as T);
    }

    const userStore = this.getUserStore(userId);
    const value = await compute();
    userStore.set(key, {
      value: structuredClone(value),
      expiresAt: Date.now() + ANALYTICS_CACHE_TTL_MS,
    });

    return structuredClone(value);
  }

  invalidateUser(userId: string): void {
    this.store.delete(userId);
  }

  private readLiveEntry(userId: string, key: string): CacheEntry | undefined {
    const userStore = this.store.get(userId);
    const entry = userStore?.get(key);

    if (entry === undefined) {
      return undefined;
    }

    if (entry.expiresAt <= Date.now()) {
      userStore?.delete(key);

      return undefined;
    }

    return entry;
  }

  private getUserStore(userId: string): Map<string, CacheEntry> {
    const userStore = this.store.get(userId) ?? new Map<string, CacheEntry>();
    this.store.set(userId, userStore);

    return userStore;
  }
}
