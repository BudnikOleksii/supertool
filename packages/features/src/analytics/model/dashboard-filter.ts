import type { TransactionType } from '@supertool/core/src/api-contract/types.gen';
import type { MonthDateRange } from '@supertool/entities/src/period/model/period';

import type { DashboardQueryChange } from './build-dashboard-query';

import { buildDashboardQuery } from './build-dashboard-query';
import { parseDashboardSearchParams } from './parse-dashboard-search-params';

export interface DashboardFilter extends MonthDateRange {
  query: string;
  type: TransactionType | undefined;
}

export const getNextDashboardFilter = (
  current: DashboardFilter,
  change: DashboardQueryChange,
): DashboardFilter => {
  const query = buildDashboardQuery(current.query, change);
  const { dateFrom, dateTo } = current;
  const { range = { dateFrom, dateTo }, type } = parseDashboardSearchParams(query);

  return { ...range, type, query: new URLSearchParams(query).toString() };
};
