import 'server-only';
import type { TransactionType } from '@supertool/core/src/api-contract/types.gen';
import type { TransactionsApi } from '@supertool/core/src/ports/backend-api';
import { resolveDefaultPeriod } from '@supertool/entities/src/period/api/resolve-default-period';
import type { MonthDateRange } from '@supertool/entities/src/period/model/period';
import { getMonthDateRange, parsePeriod } from '@supertool/entities/src/period/model/period';

import type { RawSearchParams } from '../model/parse-dashboard-search-params';

import { parseDashboardSearchParams } from '../model/parse-dashboard-search-params';

export interface DashboardSearchParams extends MonthDateRange {
  type?: TransactionType | undefined;
}

export const resolveDashboardSearchParams = async (
  transactionsApi: TransactionsApi,
  searchParams: RawSearchParams,
  locale: string,
): Promise<DashboardSearchParams> => {
  const { range, type } = parseDashboardSearchParams(searchParams);

  if (range !== undefined) {
    return { ...range, type };
  }

  const defaultPeriod = await resolveDefaultPeriod(transactionsApi, undefined, locale);

  return { ...getMonthDateRange(parsePeriod(defaultPeriod)), type };
};
