import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DailySpendingResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { fetchDailySpending } from './fetch-daily-spending';

vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ redirect: vi.fn() }));

vi.mock('@supertool/app-shell/src/composition/get-server-ports', () => ({
  getServerPorts: async () => PORTS,
}));

const getDailySpending = vi.fn<BackendApi['analytics']['getDailySpending']>();
const PORTS = createFakeServerPorts({ backendApi: { analytics: { getDailySpending } } });

const PARAMS = { dateFrom: '2025-02-01', dateTo: '2025-02-28' };

const RESPONSE: DailySpendingResponseDto = {
  days: [{ date: '2025-02-01', total: '42.00', transactionCount: 3 }],
  totalExpense: '42.00',
  currency: 'USD',
};

describe('fetchDailySpending', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('forwards the range query and returns the success payload', async () => {
    getDailySpending.mockResolvedValue(RESPONSE);

    const actual = await fetchDailySpending(PARAMS);

    expect(getDailySpending).toHaveBeenCalledWith({ dateFrom: '2025-02-01', dateTo: '2025-02-28' });
    expect(actual).toEqual({ status: 'success', dailySpending: RESPONSE });
  });

  it('returns an error result when the endpoint errors', async () => {
    getDailySpending.mockRejectedValue(
      new AppError({
        code: UNKNOWN_ERROR_CODE,
        message: 'The API sent an unexpected response',
        statusCode: HTTP_STATUS_CODE.InternalServerError,
      }),
    );

    expect(await fetchDailySpending(PARAMS)).toEqual({ status: 'error' });
  });
});
