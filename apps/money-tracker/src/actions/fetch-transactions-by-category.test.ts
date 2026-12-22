import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ByCategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { fetchTransactionsByCategory } from './fetch-transactions-by-category';

vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

vi.mock('@supertool/app-shell/src/composition/get-server-ports', () => ({
  getServerPorts: async () => PORTS,
}));

const getByCategory = vi.fn<BackendApi['analytics']['getByCategory']>();
const PORTS = createFakeServerPorts({ backendApi: { analytics: { getByCategory } } });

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

    const actual = await fetchTransactionsByCategory(PARAMS);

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

    expect(await fetchTransactionsByCategory(PARAMS)).toEqual({ status: 'error' });
  });
});
