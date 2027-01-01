import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ByCategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';
import { createFakeBackendApi } from '@supertool/port-fakes/src/create-fake-backend-api';

import { fetchTransactionsByCategory } from './fetch-transactions-by-category';

vi.mock('server-only', () => ({}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

const getByCategory = vi.fn<AnalyticsApi['getByCategory']>();
const ANALYTICS_API = createFakeBackendApi({ analytics: { getByCategory } }).analytics;

const PARAMS = { dateFrom: '2025-02-01', dateTo: '2025-02-28' };

const RESPONSE: ByCategoryResponseDto = {
  categories: [
    {
      categoryId: 'cat-1',
      categoryName: 'Groceries',
      parentId: null,
      type: 'expense',
      total: '420.00',
      transactionCount: 12,
      monthlyLimit: null,
    },
  ],
  currency: 'USD',
};

describe('fetchTransactionsByCategory', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('forwards the date-range query and returns the success payload', async () => {
    getByCategory.mockResolvedValue(RESPONSE);

    const actual = await fetchTransactionsByCategory(ANALYTICS_API, PARAMS, 'en');

    expect(getByCategory).toHaveBeenCalledWith({ dateFrom: '2025-02-01', dateTo: '2025-02-28' });
    expect(actual).toEqual({ status: 'success', byCategory: RESPONSE });
  });

  it('returns an error result when the endpoint errors', async () => {
    getByCategory.mockRejectedValue(
      new AppError({
        code: UNKNOWN_ERROR_CODE,
        message: 'The API sent an unexpected response',
        statusCode: HTTP_STATUS_CODE.InternalServerError,
      }),
    );

    expect(await fetchTransactionsByCategory(ANALYTICS_API, PARAMS, 'en')).toEqual({
      status: 'error',
    });
  });
});
