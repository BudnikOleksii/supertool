import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TopCategoriesResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { fetchTopCategories } from './fetch-top-categories';

vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

vi.mock('@supertool/app-shell/src/composition/get-server-ports', () => ({
  getServerPorts: async () => PORTS,
}));

const getTopCategories = vi.fn<BackendApi['analytics']['getTopCategories']>();
const PORTS = createFakeServerPorts({ backendApi: { analytics: { getTopCategories } } });

const PARAMS = { dateFrom: '2025-02-01', dateTo: '2025-02-28', limit: 5 };

const RESPONSE: TopCategoriesResponseDto = {
  categories: [
    {
      rank: 1,
      categoryId: 'cat-1',
      categoryName: 'Groceries',
      total: '420.00',
      share: 70,
      transactionCount: 12,
    },
  ],
  totalExpense: '600.00',
  currency: 'USD',
};

describe('fetchTopCategories', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('forwards the range and limit query and returns the success payload', async () => {
    getTopCategories.mockResolvedValue(RESPONSE);

    const actual = await fetchTopCategories(PARAMS);

    expect(getTopCategories).toHaveBeenCalledWith({
      dateFrom: '2025-02-01',
      dateTo: '2025-02-28',
      limit: 5,
    });
    expect(actual).toEqual({ status: 'success', topCategories: RESPONSE });
  });

  it('returns an error result when the endpoint errors', async () => {
    getTopCategories.mockRejectedValue(
      new AppError({
        code: UNKNOWN_ERROR_CODE,
        message: 'The API sent an unexpected response',
        statusCode: HTTP_STATUS_CODE.InternalServerError,
      }),
    );

    expect(await fetchTopCategories(PARAMS)).toEqual({ status: 'error' });
  });
});
